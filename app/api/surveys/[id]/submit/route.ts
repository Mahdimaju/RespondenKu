import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, withTransaction } from "@/lib/db";
import {
  computeNextTrustScore,
  PLATFORM_FEE_RATE,
  validateSurveySubmission,
  type AttentionCheckItem,
} from "@/lib/domain";
import { getSurveyForTake } from "@/lib/queries";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });
  }

  const { id: surveyId } = await context.params;
  const survey = getSurveyForTake(surveyId);
  if (!survey) {
    return NextResponse.json({ error: "Kuesioner tidak ditemukan." }, { status: 404 });
  }

  let body: {
    sessionId?: string;
    answers?: Record<string, string | number | string[]>;
    completionCode?: string;
  } = {};

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload jawaban tidak valid." }, { status: 400 });
  }

  const sessionId = (body.sessionId || "").trim();
  if (!sessionId) {
    return NextResponse.json({ error: "Sesi pengisian tidak ditemukan." }, { status: 400 });
  }

  const db = getDb();
  const sessionRow = db
    .prepare(
      `SELECT id, survey_id, respondent_id, ip_hash, attention_checks, started_at, submitted_at
       FROM survey_sessions
       WHERE id = ? AND survey_id = ? AND respondent_id = ?`
    )
    .get(sessionId, surveyId, user.id);

  if (!sessionRow) {
    return NextResponse.json({ error: "Sesi pengisian tidak valid." }, { status: 400 });
  }
  if (sessionRow.submitted_at) {
    return NextResponse.json(
      { error: "Sesi ini sudah pernah dikirim sebelumnya." },
      { status: 409 }
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const durationSeconds = Math.max(
    1,
    Math.floor((now.getTime() - Date.parse(String(sessionRow.started_at))) / 1000)
  );

  // In Google Form mode, check speeding FIRST (per design.md 6), then verify Completion Code.
  if (survey.mode === "GOOGLE_FORM") {
    const codeRow = db
      .prepare(`SELECT completion_code FROM surveys WHERE id = ?`)
      .get(surveyId);
    const expectedCode = String(codeRow?.completion_code || "").trim().toUpperCase();
    const submittedCode = (body.completionCode || "").trim().toUpperCase();

    if (!submittedCode) {
      return NextResponse.json(
        {
          error: "Masukkan Completion Code dari halaman penutup Google Form.",
          fieldErrors: { completionCode: "Completion Code wajib diisi." },
        },
        { status: 400 }
      );
    }

    if (durationSeconds >= survey.minDurationSeconds && submittedCode !== expectedCode) {
      return NextResponse.json(
        {
          error: "Completion Code tidak sesuai. Periksa kembali kode pada pesan penutup Google Form.",
          fieldErrors: { completionCode: "Kode tidak cocok dengan survei ini." },
        },
        { status: 400 }
      );
    }
  }

  let attentionChecks: AttentionCheckItem[] = [];
  try {
    attentionChecks = JSON.parse(String(sessionRow.attention_checks || "[]"));
  } catch {
    attentionChecks = [];
  }

  const answers = body.answers && typeof body.answers === "object" ? body.answers : {};

  if (survey.mode === "NATIVE") {
    for (const q of survey.questions) {
      const val = answers[q.id];
      const isEmpty =
        val == null ||
        (typeof val === "string" && val.trim() === "") ||
        (Array.isArray(val) && val.length === 0);
      if (isEmpty) {
        return NextResponse.json(
          { error: `Pertanyaan nomor ${q.orderIndex + 1} belum dijawab.` },
          { status: 400 }
        );
      }
    }
  }

  const validation = validateSurveySubmission({
    mode: survey.mode,
    questionCount: survey.questionCount,
    questions: survey.questions.map((q) => ({ id: q.id, type: q.type })),
    attentionChecks,
    answers,
    durationSeconds,
  });

  // Also fail attention check if Google Form user both sped and entered wrong code (already caught as REJECTED_SPEED).
  const result = withTransaction((txDb) => {
    const dup = txDb
      .prepare(`SELECT id FROM survey_responses WHERE survey_id = ? AND respondent_id = ?`)
      .get(surveyId, user.id);
    if (dup) {
      throw new Error("ALREADY_SUBMITTED");
    }

    txDb
      .prepare(`UPDATE survey_sessions SET submitted_at = ? WHERE id = ?`)
      .run(nowIso, sessionId);

    const freshUser = txDb
      .prepare(
        `SELECT points_balance, trust_score, completed_valid_count, seed_bonus_claimed
         FROM users WHERE id = ?`
      )
      .get(user.id);

    const currentTrust = Number(freshUser?.trust_score ?? 100);
    const trustCalc = computeNextTrustScore(currentTrust, validation.status);
    const suspendedUntil =
      trustCalc.suspendDays > 0
        ? new Date(now.getTime() + 1000 * 60 * 60 * 24 * trustCalc.suspendDays).toISOString()
        : null;

    if (validation.status !== "VALID") {
      txDb
        .prepare(
          `INSERT INTO survey_responses (
             id, survey_id, respondent_id, ip_hash, answers, duration_seconds,
             passed_attention_check, is_straight_lining, validation_status, points_awarded, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
        )
        .run(
          `resp_${randomUUID().slice(0, 12)}`,
          surveyId,
          user.id,
          String(sessionRow.ip_hash),
          JSON.stringify(answers),
          durationSeconds,
          validation.passedAttentionCheck ? 1 : 0,
          validation.isStraightLining ? 1 : 0,
          validation.status,
          nowIso
        );

      txDb
        .prepare(
          `UPDATE users SET trust_score = ?, suspended_until = COALESCE(?, suspended_until) WHERE id = ?`
        )
        .run(trustCalc.nextScore, suspendedUntil, user.id);

      return {
        status: validation.status,
        reason: validation.reason,
        durationSeconds,
        minSeconds: validation.minSeconds,
        pointsAwarded: 0,
        seedBonusAwarded: 0,
        trustScore: trustCalc.nextScore,
        trustDelta: trustCalc.delta,
        quotaJustFilled: false,
      };
    }

    // Atomic quota check on the survey row inside BEGIN IMMEDIATE transaction.
    const liveSurvey = txDb
      .prepare(
        `SELECT current_respondents, target_respondents, points_per_response, escrow_balance, status, title
         FROM surveys WHERE id = ?`
      )
      .get(surveyId);

    const curResp = Number(liveSurvey?.current_respondents || 0);
    const maxResp = Number(liveSurvey?.target_respondents || 0);
    const liveStatus = String(liveSurvey?.status || "COMPLETED");

    if (liveStatus !== "ACTIVE" || curResp >= maxResp) {
      // Edge case (design.md 6): last slot filled simultaneously -> give 2-point platform buffer without deducting researcher escrow.
      const compensation = 2;
      txDb
        .prepare(`UPDATE users SET points_balance = points_balance + ? WHERE id = ?`)
        .run(compensation, user.id);
      txDb
        .prepare(
          `INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
           VALUES (?, ?, ?, 'BONUS', ?, ?, ?)`
        )
        .run(
          randomUUID(),
          user.id,
          compensation,
          "Kompensasi buffer platform (kuota survei baru saja penuh di detik yang sama)",
          surveyId,
          nowIso
        );

      return {
        status: "VALID" as const,
        reason:
          "Kuota responden survei ini baru saja penuh beberapa detik lalu. Anda tetap menerima kompensasi 2 poin dari buffer platform.",
        durationSeconds,
        minSeconds: validation.minSeconds,
        pointsAwarded: compensation,
        seedBonusAwarded: 0,
        trustScore: currentTrust,
        trustDelta: 0,
        quotaJustFilled: true,
      };
    }

    const grossPoints = Number(liveSurvey?.points_per_response || survey.pointsReward);
    const netReward = Math.max(1, Math.floor(grossPoints * (1 - PLATFORM_FEE_RATE)));
    const nextRespondents = curResp + 1;
    const nextStatus = nextRespondents >= maxResp ? "COMPLETED" : "ACTIVE";
    const nextEscrow = Math.max(0, Number(liveSurvey?.escrow_balance || 0) - grossPoints);

    txDb
      .prepare(
        `INSERT INTO survey_responses (
           id, survey_id, respondent_id, ip_hash, answers, duration_seconds,
           passed_attention_check, is_straight_lining, validation_status, points_awarded, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 'VALID', ?, ?)`
      )
      .run(
        `resp_${randomUUID().slice(0, 12)}`,
        surveyId,
        user.id,
        String(sessionRow.ip_hash),
        JSON.stringify(answers),
        durationSeconds,
        netReward,
        nowIso
      );

    txDb
      .prepare(
        `UPDATE surveys
         SET current_respondents = ?, escrow_balance = ?, status = ?
         WHERE id = ?`
      )
      .run(nextRespondents, nextEscrow, nextStatus, surveyId);

    const nextValidCount = Number(freshUser?.completed_valid_count || 0) + 1;
    const alreadyClaimedSeed = Number(freshUser?.seed_bonus_claimed || 0) === 1;
    const awardSeedBonus = !alreadyClaimedSeed && nextValidCount >= 3 ? 50 : 0;

    txDb
      .prepare(
        `UPDATE users
         SET points_balance = points_balance + ?,
             trust_score = ?,
             completed_valid_count = ?,
             seed_bonus_claimed = CASE WHEN ? > 0 THEN 1 ELSE seed_bonus_claimed END
         WHERE id = ?`
      )
      .run(
        netReward + awardSeedBonus,
        trustCalc.nextScore,
        nextValidCount,
        awardSeedBonus,
        user.id
      );

    txDb
      .prepare(
        `INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
         VALUES (?, ?, ?, 'EARN_SURVEY', ?, ?, ?)`
      )
      .run(
        randomUUID(),
        user.id,
        netReward,
        `Hadiah respons valid: ${String(liveSurvey?.title || "").slice(0, 50)}`,
        surveyId,
        nowIso
      );

    if (awardSeedBonus > 0) {
      txDb
        .prepare(
          `INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
           VALUES (?, ?, ?, 'BONUS', 'Bonus Seed Beta 50 poin setelah 3 kuesioner valid', ?, ?)`
        )
        .run(randomUUID(), user.id, awardSeedBonus, surveyId, nowIso);
    }

    return {
      status: "VALID" as const,
      reason: validation.reason,
      durationSeconds,
      minSeconds: validation.minSeconds,
      pointsAwarded: netReward,
      seedBonusAwarded: awardSeedBonus,
      trustScore: trustCalc.nextScore,
      trustDelta: trustCalc.delta,
      quotaJustFilled: false,
    };
  });

  return NextResponse.json({ ok: true, result });
}
