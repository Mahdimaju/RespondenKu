import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentUser, signWebhookPayload } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { QRIS_PACKAGES } from "@/lib/domain";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  let body: { packageId?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const pkg = QRIS_PACKAGES.find((p) => p.id === body.packageId);
  if (!pkg) {
    return NextResponse.json({ error: "Paket poin QRIS tidak ditemukan." }, { status: 400 });
  }

  const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 6).toUpperCase()}`;
  const nowIso = new Date().toISOString();
  const qrString = `00020101021226590014ID.RESPONDENKU.WWW011893600914${orderId}52045812530336054${String(
    pkg.priceIdr
  ).length.toString().padStart(2, "0")}${pkg.priceIdr}5802ID5911RESPONDENKU6007JAKARTA6304A1B2`;

  const db = getDb();
  db.prepare(
    `INSERT INTO payment_orders (id, user_id, package_id, points_amount, idr_amount, qr_string, status, paid_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'PENDING', NULL, ?)`
  ).run(orderId, user.id, pkg.id, pkg.points, pkg.priceIdr, qrString, nowIso);

  const sandboxSignature = signWebhookPayload(orderId, "PAID", pkg.priceIdr);

  return NextResponse.json(
    {
      ok: true,
      order: {
        orderId,
        packageLabel: pkg.label,
        pointsAmount: pkg.points,
        idrAmount: pkg.priceIdr,
        qrString,
        status: "PENDING",
        createdAt: nowIso,
        sandboxSignature,
      },
    },
    { status: 201 }
  );
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  const orderId = (request.nextUrl.searchParams.get("orderId") || "").trim();
  if (!orderId) {
    return NextResponse.json({ error: "Parameter orderId wajib diisi." }, { status: 400 });
  }

  const db = getDb();
  const order = db
    .prepare(
      `SELECT id, points_amount, idr_amount, status, paid_at
       FROM payment_orders WHERE id = ? AND user_id = ?`
    )
    .get(orderId, user.id);

  if (!order) {
    return NextResponse.json({ error: "Tagihan tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    orderId: String(order.id),
    status: String(order.status),
    paidAt: order.paid_at ? String(order.paid_at) : null,
    pointsBalance: user.pointsBalance,
  });
}
