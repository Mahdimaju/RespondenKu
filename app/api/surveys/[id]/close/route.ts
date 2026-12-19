import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withTransaction } from "@/lib/db";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  const { id: surveyId } = await context.params;
  const nowIso = new Date().toISOString();

  try {
    const outcome = withTransaction((db) => {
      const survey = db
        .prepare(
          `SELECT id, creator_id, title, escrow_balance, status, current_respondents, target_respondents
           FROM surveys WHERE id = ?`
        )
        .get(surveyId);

      if (!survey) {
        throw new Error("NOT_FOUND");
      }
      if (String(survey.creator_id) !== user.id) {
        throw new Error("FORBIDDEN");
      }
      if (String(survey.status) === "COMPLETED") {
        throw new Error("ALREADY_CLOSED");
      }

      const refundPoints = Math.max(0, Number(survey.escrow_balance || 0));

      db.prepare(
        `UPDATE surveys SET status = 'COMPLETED', escrow_balance = 0 WHERE id = ?`
      ).run(surveyId);

      if (refundPoints > 0) {
        db.prepare(`UPDATE users SET points_balance = points_balance + ? WHERE id = ?`).run(
          refundPoints,
          user.id
        );
        db.prepare(
          `INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
           VALUES (?, ?, ?, 'ESCROW_REFUND', ?, ?, ?)`
        ).run(
          randomUUID(),
          user.id,
          refundPoints,
          `Pengembalian sisa escrow penutupan awal: ${String(survey.title).slice(0, 48)}`,
          surveyId,
          nowIso
        );
      }

      return { refundPoints };
    });

    return NextResponse.json({
      ok: true,
      refundPoints: outcome.refundPoints,
      message: `Survei ditutup dan sisa ${outcome.refundPoints} poin escrow dikembalikan ke saldo Anda.`,
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Survei tidak ditemukan." }, { status: 404 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json({ error: "Anda bukan pemilik survei ini." }, { status: 403 });
      }
      if (err.message === "ALREADY_CLOSED") {
        return NextResponse.json({ error: "Survei ini sudah ditutup sebelumnya." }, { status: 409 });
      }
    }
    return NextResponse.json({ error: "Gagal menutup survei." }, { status: 500 });
  }
}
