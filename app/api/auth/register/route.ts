import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createSessionForUser, hashPassword, setSessionCookie } from "@/lib/auth";
import { withTransaction } from "@/lib/db";

export async function POST(request: Request) {
  let body: { name?: string; email?: string; password?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const name = (body.name || "").trim();
  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";

  const fieldErrors: Record<string, string> = {};
  if (name.length < 2) {
    fieldErrors.name = "Masukkan nama lengkap minimal 2 karakter.";
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = "Masukkan alamat email kampus atau aktif yang valid.";
  }
  if (password.length < 6) {
    fieldErrors.password = "Kata sandi minimal 6 karakter.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      { error: "Masih ada kolom pendaftaran yang perlu diperbaiki.", fieldErrors },
      { status: 400 }
    );
  }

  const userId = `usr_${randomUUID().slice(0, 12)}`;
  const passwordHash = hashPassword(password);
  const nowIso = new Date().toISOString();

  try {
    withTransaction((db) => {
      const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
      if (existing) {
        throw new Error("EMAIL_EXISTS");
      }

      db.prepare(
        `INSERT INTO users (id, email, password_hash, name, points_balance, trust_score, role, created_at)
         VALUES (?, ?, ?, ?, 20, 100, 'USER', ?)`
      ).run(userId, email, passwordHash, name, nowIso);

      db.prepare(
        `INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
         VALUES (?, ?, 20, 'BONUS', 'Saldo awal registrasi akun baru', NULL, ?)`
      ).run(randomUUID(), userId, nowIso);
    });
  } catch (err) {
    if (err instanceof Error && err.message === "EMAIL_EXISTS") {
      return NextResponse.json(
        {
          error: "Email tersebut sudah terdaftar.",
          fieldErrors: { email: "Gunakan email lain atau masuk ke akun yang sudah ada." },
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Gagal mendaftarkan akun." }, { status: 500 });
  }

  const { token, expiresAt } = createSessionForUser(userId);
  await setSessionCookie(token, expiresAt);

  return NextResponse.json({ ok: true, redirectTo: "/onboarding" }, { status: 201 });
}
