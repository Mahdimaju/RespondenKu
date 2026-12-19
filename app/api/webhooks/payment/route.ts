import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/auth";
import { withTransaction } from "@/lib/db";

export async function POST(request: Request) {
  let body: {
    orderId?: string;
    status?: string;
    grossAmount?: number;
    signatureKey?: string;
  } = {};

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload webhook tidak valid." }, { status: 400 });
  }

  const orderId = (body.orderId || "").trim();
  const status = (body.status || "").trim().toUpperCase();
  const grossAmount = Number(body.grossAmount || 0);
  const signatureKey = (body.signatureKey || "").trim();

  if (!orderId || !status || !Number.isFinite(grossAmount)) {
    return NextResponse.json({ error: "Field webhook kurang lengkap." }, { status: 400 });
  }

  if (!verifyWebhookSignature(orderId, status, grossAmount, signatureKey)) {
    return NextResponse.json({ error: "Signature webhook tidak sah." }, { status: 401 });
  }

  if (status !== "PAID" && status !== "SETTLEMENT") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const nowIso = new Date().toISOString();

  try {
    const outcome = withTransaction((db) => {
      const order = db
        .prepare(
          `SELECT id, user_id, points_amount, idr_amount, status
           FROM payment_orders WHERE id = ?`
        )
        .get(orderId);

      if (!order) {
        throw new Error("ORDER_NOT_FOUND");
      }

      // Idempotency guard (design.md 6): duplicate webhook delivery must never credit points twice.
      if (String(order.status) === "PAID") {
        return { alreadyPaid: true, creditedPoints: 0 };
      }

      if (Number(order.idr_amount) !== grossAmount) {
        throw new Error("AMOUNT_MISMATCH");
      }

      const points = Number(order.points_amount);
      const userId = String(order.user_id);

      db.prepare(
        `UPDATE payment_orders SET status = 'PAID', paid_at = ? WHERE id = ?`
      ).run(nowIso, orderId);

      db.prepare(
        `UPDATE users SET points_balance = points_balance + ? WHERE id = ?`
      ).run(points, userId);

      db.prepare(
        `INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
         VALUES (?, ?, ?, 'TOPUP_QRIS', ?, ?, ?)`
      ).run(
        randomUUID(),
        userId,
        points,
        `Top-up QRIS berhasil (${orderId})`,
        orderId,
        nowIso
      );

      return { alreadyPaid: false, creditedPoints: points };
    });

    return NextResponse.json({ ok: true, ...outcome });
  } catch (err) {
    if (err instanceof Error && err.message === "ORDER_NOT_FOUND") {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }
    if (err instanceof Error && err.message === "AMOUNT_MISMATCH") {
      return NextResponse.json({ error: "Nominal pembayaran tidak cocok." }, { status: 400 });
    }
    return NextResponse.json({ error: "Gagal memproses webhook pembayaran." }, { status: 500 });
  }
}
