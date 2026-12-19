import { NextResponse } from "next/server";
import { createSessionForUser, setSessionCookie, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(request: Request) {
  let body: { email?: string; password?: string; demoAccount?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const db = getDb();

  if (body.demoAccount) {
    const allowedDemos = [
      "nadia.skripsi@kampus.ac.id",
      "rizky.semester5@kampus.ac.id",
      "alya.psikologi@kampus.ac.id",
    ];
    if (!allowedDemos.includes(body.demoAccount)) {
      return NextResponse.json({ error: "Akun demo tidak ditemukan." }, { status: 400 });
    }
    const demoUser = db
      .prepare(`SELECT id FROM users WHERE email = ?`)
      .get(body.demoAccount);
    if (!demoUser) {
      return NextResponse.json({ error: "Akun demo belum tersedia." }, { status: 404 });
    }
    const { token, expiresAt } = createSessionForUser(String(demoUser.id));
    await setSessionCookie(token, expiresAt);
    return NextResponse.json({ ok: true, redirectTo: "/feed" });
  }

  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";

  const fieldErrors: Record<string, string> = {};
  if (!email || !email.includes("@")) {
    fieldErrors.email = "Masukkan alamat email kampus atau email aktif yang valid.";
  }
  if (!password || password.length < 6) {
    fieldErrors.password = "Kata sandi minimal 6 karakter.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      { error: "Periksa kembali data login Anda.", fieldErrors },
      { status: 400 }
    );
  }

  const user = db
    .prepare(`SELECT id, password_hash FROM users WHERE email = ?`)
    .get(email);

  if (!user || !verifyPassword(password, String(user.password_hash))) {
    return NextResponse.json(
      {
        error: "Email atau kata sandi tidak cocok.",
        fieldErrors: { email: "Periksa kembali email atau kata sandi Anda." },
      },
      { status: 401 }
    );
  }

  const hasProfile = db
    .prepare(`SELECT user_id FROM user_profiles WHERE user_id = ?`)
    .get(String(user.id));

  const { token, expiresAt } = createSessionForUser(String(user.id));
  await setSessionCookie(token, expiresAt);

  return NextResponse.json({
    ok: true,
    redirectTo: hasProfile ? "/feed" : "/onboarding",
  });
}
