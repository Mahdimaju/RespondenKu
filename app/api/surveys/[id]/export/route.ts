import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { QuestionType, SurveyMode } from "@/lib/domain";
import {
  buildExportDataset,
  toCsvBuffer,
  toXlsxBuffer,
  type ExportQuestionColumn,
  type ExportResponseRow,
} from "@/lib/export";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  const { id: surveyId } = await context.params;
  const format = request.nextUrl.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

  const db = getDb();
  const survey = db
    .prepare(`SELECT id, creator_id, title, mode FROM surveys WHERE id = ?`)
    .get(surveyId);

  if (!survey) {
    return NextResponse.json({ error: "Survei tidak ditemukan." }, { status: 404 });
  }
  if (String(survey.creator_id) !== user.id) {
    return NextResponse.json({ error: "Akses ekspor ditolak." }, { status: 403 });
  }

  const qRows = db
    .prepare(
      `SELECT id, order_index, type, text, is_reverse_coded
       FROM survey_questions
       WHERE survey_id = ?
       ORDER BY order_index ASC`
    )
    .all(surveyId);

  const questions: ExportQuestionColumn[] = qRows.map((q) => ({
    id: String(q.id),
    orderIndex: Number(q.order_index),
    type: String(q.type) as QuestionType,
    text: String(q.text),
    isReverseCoded: Number(q.is_reverse_coded) === 1,
  }));

  // Intentionally omits users.name and users.email per PRD 5 Privacy Requirement.
  const respRows = db
    .prepare(
      `SELECT sr.id, sr.answers, sr.duration_seconds, sr.created_at,
              up.birth_year, up.gender, up.province, up.city, up.occupation, up.monthly_spend
       FROM survey_responses sr
       LEFT JOIN user_profiles up ON up.user_id = sr.respondent_id
       WHERE sr.survey_id = ? AND sr.validation_status = 'VALID'
       ORDER BY sr.created_at ASC`
    )
    .all(surveyId);

  const exportRows: ExportResponseRow[] = respRows.map((r) => {
    let parsedAnswers: Record<string, unknown> = {};
    try {
      parsedAnswers = JSON.parse(String(r.answers || "{}"));
    } catch {
      parsedAnswers = {};
    }
    return {
      responseCode: String(r.id),
      submittedAt: String(r.created_at),
      durationSeconds: Number(r.duration_seconds),
      birthYear: r.birth_year != null ? Number(r.birth_year) : null,
      gender: r.gender ? String(r.gender) : null,
      province: r.province ? String(r.province) : null,
      city: r.city ? String(r.city) : null,
      occupation: r.occupation ? String(r.occupation) : null,
      monthlySpend: r.monthly_spend ? String(r.monthly_spend) : null,
      answers: parsedAnswers,
    };
  });

  const mode = String(survey.mode) as SurveyMode;
  const dataset = buildExportDataset(mode, questions, exportRows);
  const safeSlug = String(survey.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 36) || surveyId;

  if (format === "xlsx") {
    const xlsxBuf = toXlsxBuffer(dataset, questions);
    return new Response(new Uint8Array(xlsxBuf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="respondenku-${safeSlug}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const csvBuf = toCsvBuffer(dataset);
  return new Response(new Uint8Array(csvBuf), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="respondenku-${safeSlug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
