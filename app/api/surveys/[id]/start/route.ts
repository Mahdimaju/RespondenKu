import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentUser, hashIpAddress } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { buildAttentionChecks, matchesCriteria, type AttentionCheckItem } from "@/lib/domain";
import { getSurveyForTake } from "@/lib/queries";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });
  }
  if (!user.profile) {
    return NextResponse.json(
      { error: "Lengkapi profil demografi sebelum mengisi kuesioner." },
      { status: 428 }
    );
  }

  if (user.suspendedUntil && Date.parse(user.suspendedUntil) > Date.now()) {
    return NextResponse.json(
      {
        error: `Akun Anda sedang dalam masa jeda (cooldown) hingga ${new Date(
          user.suspendedUntil
        ).toLocaleDateString("id-ID")} karena Trust Score di bawah 30.`,
      },
      { status: 403 }
    );
  }

  const { id: surveyId } = await context.params;
  const survey = getSurveyForTake(surveyId);

  if (!survey) {
    return NextResponse.json({ error: "Kuesioner tidak ditemukan." }, { status: 404 });
  }
  if (survey.creatorId === user.id) {
    return NextResponse.json(
      { error: "Anda tidak dapat mengisi kuesioner milik Anda sendiri." },
      { status: 403 }
    );
  }
  if (survey.status !== "ACTIVE" || survey.currentRespondents >= survey.targetRespondents) {
    return NextResponse.json(
      { error: "Kuota kuesioner ini sudah terpenuhi atau survei telah ditutup." },
      { status: 409 }
    );
  }
  if (user.trustScore < 60 && survey.pointsReward > 12) {
    return NextResponse.json(
      {
        error:
          "Trust Score Anda di bawah 60. Selesaikan survei berpoin rendah (maksimal 12 poin) secara teliti untuk memulihkan reputasi.",
      },
      { status: 403 }
    );
  }
  if (!matchesCriteria(user.profile, survey.targetCriteria)) {
    return NextResponse.json(
      { error: "Kuesioner ini tidak cocok dengan profil demografi akun Anda." },
      { status: 403 }
    );
  }

  const db = getDb();
  const alreadyAnswered = db
    .prepare(`SELECT id FROM survey_responses WHERE survey_id = ? AND respondent_id = ?`)
    .get(surveyId, user.id);
  if (alreadyAnswered) {
    return NextResponse.json(
      { error: "Anda sudah pernah mengirimkan respons untuk kuesioner ini." },
      { status: 409 }
    );
  }

  const forwarded = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const clientIp = forwarded.split(",")[0].trim() || "127.0.0.1";
  const ipHash = hashIpAddress(clientIp);
  const since24h = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();

  // Anti-Sybil: block if >= 2 distinct other accounts already submitted this survey from the same IP in 24h.
  const sybilRow = db
    .prepare(
      `SELECT COUNT(DISTINCT respondent_id) AS distinct_users
       FROM survey_responses
       WHERE survey_id = ?
         AND ip_hash = ?
         AND ip_hash != 'seed_ip'
         AND respondent_id != ?
         AND created_at >= ?`
    )
    .get(surveyId, ipHash, user.id, since24h);

  if (Number(sybilRow?.distinct_users || 0) >= 2) {
    return NextResponse.json(
      {
        error:
          "Batas keamanan Anti-Sybil tercapai: maksimal 2 akun berbeda dari jaringan IP yang sama dapat mengisi survei ini dalam 24 jam.",
      },
      { status: 429 }
    );
  }

  // Reuse recent unsubmitted session (< 45 min) so accidental page refresh keeps server timestamp intact.
  const recentCutoff = new Date(Date.now() - 1000 * 60 * 45).toISOString();
  const existingSession = db
    .prepare(
      `SELECT id, attention_checks, started_at
       FROM survey_sessions
       WHERE survey_id = ? AND respondent_id = ? AND submitted_at IS NULL AND started_at >= ?
       ORDER BY started_at DESC LIMIT 1`
    )
    .get(surveyId, user.id, recentCutoff);

  let sessionId: string;
  let startedAt: string;
  let checks: AttentionCheckItem[];

  if (existingSession) {
    sessionId = String(existingSession.id);
    startedAt = String(existingSession.started_at);
    try {
      checks = JSON.parse(String(existingSession.attention_checks || "[]"));
    } catch {
      checks = [];
    }
  } else {
    sessionId = `sess_${randomUUID().slice(0, 14)}`;
    startedAt = new Date().toISOString();
    checks = survey.mode === "NATIVE" ? buildAttentionChecks(survey.questions) : [];

    db.prepare(
      `INSERT INTO survey_sessions (id, survey_id, respondent_id, ip_hash, attention_checks, started_at, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`
    ).run(sessionId, surveyId, user.id, ipHash, JSON.stringify(checks), startedAt);
  }

  // Strip expectedValue before returning to client so DevTools inspection cannot leak the answer key.
  const publicChecks = checks.map((c) => ({
    id: c.id,
    insertAfterIndex: c.insertAfterIndex,
    scale: c.scale,
    text: c.text,
  }));

  return NextResponse.json({
    sessionId,
    startedAt,
    minDurationSeconds: survey.minDurationSeconds,
    attentionChecks: publicChecks,
  });
}
