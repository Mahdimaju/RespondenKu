import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  isProfileLocked,
  MONTHLY_SPEND_OPTIONS,
  OCCUPATION_OPTIONS,
  PROVINCES_AND_CITIES,
  type Gender,
} from "@/lib/domain";

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });
  }

  let body: {
    birthYear?: number;
    gender?: Gender;
    province?: string;
    city?: string;
    occupation?: string;
    monthlySpend?: string;
    ewallets?: string[];
    ecommerce?: string[];
  } = {};

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const currentYear = new Date().getFullYear();
  const birthYear = Number(body.birthYear);
  const gender = body.gender;
  const province = (body.province || "").trim();
  const city = (body.city || "").trim();
  const occupation = (body.occupation || "").trim();
  const monthlySpend = (body.monthlySpend || "").trim();
  const ewallets = Array.isArray(body.ewallets) ? body.ewallets.map(String) : [];
  const ecommerce = Array.isArray(body.ecommerce) ? body.ecommerce.map(String) : [];

  const fieldErrors: Record<string, string> = {};
  if (!Number.isInteger(birthYear) || currentYear - birthYear < 16 || currentYear - birthYear > 65) {
    fieldErrors.birthYear = "Tahun lahir harus menghasilkan rentang usia 16 sampai 65 tahun.";
  }
  if (gender !== "LAKI_LAKI" && gender !== "PEREMPUAN") {
    fieldErrors.gender = "Pilih jenis kelamin.";
  }
  const citiesInProvince = PROVINCES_AND_CITIES[province];
  if (!citiesInProvince) {
    fieldErrors.province = "Pilih provinsi domisili yang tersedia.";
  } else if (!citiesInProvince.includes(city)) {
    fieldErrors.city = "Pilih kota atau kabupaten yang sesuai dengan provinsi.";
  }
  if (!OCCUPATION_OPTIONS.includes(occupation as (typeof OCCUPATION_OPTIONS)[number])) {
    fieldErrors.occupation = "Pilih status pendidikan atau pekerjaan.";
  }
  if (!MONTHLY_SPEND_OPTIONS.includes(monthlySpend as (typeof MONTHLY_SPEND_OPTIONS)[number])) {
    fieldErrors.monthlySpend = "Pilih rentang pengeluaran bulanan.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      { error: "Lengkapi seluruh atribut demografi wajib.", fieldErrors },
      { status: 400 }
    );
  }

  const safeGender: Gender = gender === "LAKI_LAKI" ? "LAKI_LAKI" : "PEREMPUAN";
  const db = getDb();
  const existing = user.profile;
  const now = new Date();
  const nowIso = now.toISOString();

  if (existing && isProfileLocked(existing.lockedUntil, now)) {
    const coreChanged =
      existing.birthYear !== birthYear ||
      existing.gender !== gender ||
      existing.province !== province ||
      existing.city !== city;

    if (coreChanged) {
      return NextResponse.json(
        {
          error: `Atribut inti (Tahun Lahir, Jenis Kelamin, Domisili) masih terkunci hingga ${new Date(
            existing.lockedUntil
          ).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}.`,
        },
        { status: 403 }
      );
    }

    db.prepare(
      `UPDATE user_profiles
       SET occupation = ?, monthly_spend = ?, tags = ?, updated_at = ?
       WHERE user_id = ?`
    ).run(
      occupation,
      monthlySpend,
      JSON.stringify({ ewallets, ecommerce }),
      nowIso,
      user.id
    );

    return NextResponse.json({
      ok: true,
      lockedUntil: existing.lockedUntil,
      message: "Kebiasaan digital dan pengeluaran berhasil diperbarui.",
    });
  }

  const nextLockedUntil = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 30).toISOString();

  db.prepare(
    `INSERT INTO user_profiles (user_id, birth_year, gender, city, province, occupation, monthly_spend, tags, locked_until, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       birth_year = excluded.birth_year,
       gender = excluded.gender,
       city = excluded.city,
       province = excluded.province,
       occupation = excluded.occupation,
       monthly_spend = excluded.monthly_spend,
       tags = excluded.tags,
       locked_until = excluded.locked_until,
       updated_at = excluded.updated_at`
  ).run(
    user.id,
    birthYear,
    safeGender,
    city,
    province,
    occupation,
    monthlySpend,
    JSON.stringify({ ewallets, ecommerce }),
    nextLockedUntil,
    nowIso
  );

  return NextResponse.json({
    ok: true,
    lockedUntil: nextLockedUntil,
    redirectTo: "/feed",
    message: "Profil demografi tersimpan dan dikunci selama 30 hari.",
  });
}
