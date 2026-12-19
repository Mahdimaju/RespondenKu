import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import {
  calculateSurveyCost,
  generateCompletionCode,
  type QuestionType,
  type SurveyMode,
  type SurveyQuestionInput,
  type TargetCriteria,
} from "@/lib/domain";
import { getCreatorSurveys } from "@/lib/queries";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  return NextResponse.json({ items: getCreatorSurveys(user.id) });
}

const VALID_Q_TYPES = new Set<QuestionType>([
  "LIKERT_5",
  "LIKERT_7",
  "MULTIPLE_CHOICE",
  "CHECKBOX",
  "SHORT_TEXT",
]);

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });
  }

  let body: {
    title?: string;
    description?: string;
    mode?: SurveyMode;
    externalUrl?: string;
    completionCode?: string;
    questionCountHint?: number;
    targetRespondents?: number;
    criteria?: TargetCriteria;
    questions?: SurveyQuestionInput[];
  } = {};

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const title = (body.title || "").trim();
  const description = (body.description || "").trim();
  const mode: SurveyMode = body.mode === "GOOGLE_FORM" ? "GOOGLE_FORM" : "NATIVE";
  const targetRespondents = Math.floor(Number(body.targetRespondents || 0));
  const criteria: TargetCriteria = body.criteria || {};

  const fieldErrors: Record<string, string> = {};
  if (title.length < 8) {
    fieldErrors.title = "Judul penelitian minimal 8 karakter agar responden memahami topik.";
  }
  if (!Number.isInteger(targetRespondents) || targetRespondents < 5 || targetRespondents > 1000) {
    fieldErrors.targetRespondents = "Target responden harus antara 5 sampai 1.000 orang.";
  }

  const cleanQuestions: SurveyQuestionInput[] = [];
  let externalUrl: string | null = null;
  let completionCode: string | null = null;
  let questionCount = 1;

  if (mode === "NATIVE") {
    const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
    if (rawQuestions.length < 3) {
      fieldErrors.questions = "Tambahkan minimal 3 pertanyaan pada Mode Native.";
    } else {
      rawQuestions.forEach((q, idx) => {
        const qText = (q.text || "").trim();
        const qType: QuestionType = VALID_Q_TYPES.has(q.type) ? q.type : "LIKERT_5";
        if (qText.length < 4) {
          fieldErrors.questions = `Pertanyaan nomor ${idx + 1} terlalu pendek (minimal 4 karakter).`;
        }
        const cleanedOptions =
          qType === "MULTIPLE_CHOICE" || qType === "CHECKBOX"
            ? (Array.isArray(q.options) ? q.options : [])
                .map((o) => String(o).trim())
                .filter(Boolean)
            : null;
        if (
          (qType === "MULTIPLE_CHOICE" || qType === "CHECKBOX") &&
          (!cleanedOptions || cleanedOptions.length < 2)
        ) {
          fieldErrors.questions = `Pertanyaan pilihan nomor ${idx + 1} wajib memiliki minimal 2 opsi jawaban.`;
        }
        cleanQuestions.push({
          orderIndex: idx,
          type: qType,
          text: qText,
          options: cleanedOptions,
          isReverseCoded: Boolean(q.isReverseCoded),
        });
      });
    }
    questionCount = Math.max(1, cleanQuestions.length);
  } else {
    const rawUrl = (body.externalUrl || "").trim();
    if (!/^https?:\/\/.+/i.test(rawUrl)) {
      fieldErrors.externalUrl = "Masukkan tautan Google Form lengkap yang diawali https://.";
    } else {
      externalUrl = rawUrl;
    }
    completionCode = ((body.completionCode || "").trim().toUpperCase() || generateCompletionCode());
    const hint = Math.floor(Number(body.questionCountHint || 10));
    if (!Number.isInteger(hint) || hint < 1 || hint > 200) {
      fieldErrors.questionCountHint = "Estimasi jumlah butir pertanyaan harus antara 1 sampai 200.";
    }
    questionCount = Math.max(1, hint);
  }

  if (
    criteria.minAge != null &&
    criteria.maxAge != null &&
    Number(criteria.minAge) > Number(criteria.maxAge)
  ) {
    fieldErrors.criteria = "Batas usia minimum tidak boleh melebihi batas usia maksimum.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      { error: "Periksa kembali kelengkapan formulir kuesioner.", fieldErrors },
      { status: 400 }
    );
  }

  const cost = calculateSurveyCost({
    questionCount,
    targetRespondents,
    criteria,
  });

  const surveyId = `srv_${randomUUID().slice(0, 12)}`;
  const nowIso = new Date().toISOString();

  try {
    withTransaction((db) => {
      const freshUser = db
        .prepare(`SELECT points_balance FROM users WHERE id = ?`)
        .get(user.id);
      const currentBalance = Number(freshUser?.points_balance || 0);

      if (currentBalance < cost.totalEscrow) {
        const shortfall = cost.totalEscrow - currentBalance;
        throw new Error(`INSUFFICIENT_POINTS:${shortfall}:${currentBalance}`);
      }

      db.prepare(`UPDATE users SET points_balance = points_balance - ? WHERE id = ?`).run(
        cost.totalEscrow,
        user.id
      );

      db.prepare(
        `INSERT INTO surveys (
           id, creator_id, title, description, mode, external_url, completion_code,
           question_count_hint, target_respondents, current_respondents,
           points_per_response, escrow_balance, rarity_multiplier, target_criteria, status, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'ACTIVE', ?)`
      ).run(
        surveyId,
        user.id,
        title,
        description,
        mode,
        externalUrl,
        completionCode,
        questionCount,
        targetRespondents,
        cost.pointsPerResponse,
        cost.totalEscrow,
        cost.rarityMultiplier,
        JSON.stringify(criteria),
        nowIso
      );

      if (mode === "NATIVE") {
        const insertQ = db.prepare(
          `INSERT INTO survey_questions (id, survey_id, order_index, type, text, options, is_reverse_coded)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        cleanQuestions.forEach((q, idx) => {
          insertQ.run(
            `q_${randomUUID().slice(0, 10)}`,
            surveyId,
            idx,
            q.type,
            q.text,
            q.options ? JSON.stringify(q.options) : null,
            q.isReverseCoded ? 1 : 0
          );
        });
      }

      db.prepare(
        `INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
         VALUES (?, ?, ?, 'ESCROW_LOCK', ?, ?, ?)`
      ).run(
        randomUUID(),
        user.id,
        -cost.totalEscrow,
        `Kunci saldo escrow survei: ${title.slice(0, 50)} (${targetRespondents} responden)`,
        surveyId,
        nowIso
      );
    });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("INSUFFICIENT_POINTS:")) {
      const [, shortfallStr, balanceStr] = err.message.split(":");
      return NextResponse.json(
        {
          error: `Saldo poin kurang ${shortfallStr} poin untuk mengunci escrow survei ini.`,
          insufficientPoints: true,
          shortfall: Number(shortfallStr),
          currentBalance: Number(balanceStr),
          requiredEscrow: cost.totalEscrow,
        },
        { status: 402 }
      );
    }
    return NextResponse.json({ error: "Gagal mempublikasikan survei." }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      surveyId,
      cost,
      completionCode,
      redirectTo: "/dashboard",
    },
    { status: 201 }
  );
}
