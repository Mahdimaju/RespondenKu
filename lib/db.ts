import { mkdirSync } from "node:fs";
import path from "node:path";
import { randomUUID, scryptSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { calculateSurveyCost } from "./domain";

// shortcut: uses built-in node:sqlite local WAL database for zero-config MVP; swap to PostgreSQL (Supabase/Neon) before multi-instance horizontal scaling.
const globalForDb = globalThis as unknown as {
  __rkDb?: DatabaseSync;
};

function hashSeedPassword(password: string): string {
  const salt = "rkseed2026salt00";
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function getDb(): DatabaseSync {
  if (globalForDb.__rkDb) {
    return globalForDb.__rkDb;
  }

  const dataDir = path.join(process.cwd(), "data");
  mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, "respondenku.db");

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  initSchema(db);
  seedIfEmpty(db);

  globalForDb.__rkDb = db;
  return db;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback error if transaction already aborted.
    }
    throw err;
  }
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      points_balance INTEGER NOT NULL DEFAULT 20,
      trust_score INTEGER NOT NULL DEFAULT 100,
      suspended_until TEXT,
      completed_valid_count INTEGER NOT NULL DEFAULT 0,
      seed_bonus_claimed INTEGER NOT NULL DEFAULT 0,
      role TEXT NOT NULL DEFAULT 'USER',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      birth_year INTEGER NOT NULL,
      gender TEXT NOT NULL,
      city TEXT NOT NULL,
      province TEXT NOT NULL,
      occupation TEXT NOT NULL,
      monthly_spend TEXT NOT NULL,
      tags TEXT NOT NULL,
      locked_until TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS surveys (
      id TEXT PRIMARY KEY,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL,
      external_url TEXT,
      completion_code TEXT,
      question_count_hint INTEGER NOT NULL DEFAULT 1,
      target_respondents INTEGER NOT NULL,
      current_respondents INTEGER NOT NULL DEFAULT 0,
      points_per_response INTEGER NOT NULL,
      escrow_balance INTEGER NOT NULL,
      rarity_multiplier REAL NOT NULL DEFAULT 1.0,
      target_criteria TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS survey_questions (
      id TEXT PRIMARY KEY,
      survey_id TEXT NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
      order_index INTEGER NOT NULL,
      type TEXT NOT NULL,
      text TEXT NOT NULL,
      options TEXT,
      is_reverse_coded INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS survey_responses (
      id TEXT PRIMARY KEY,
      survey_id TEXT NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
      respondent_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ip_hash TEXT NOT NULL DEFAULT '',
      answers TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      passed_attention_check INTEGER NOT NULL,
      is_straight_lining INTEGER NOT NULL,
      validation_status TEXT NOT NULL,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS point_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL,
      type TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      reference_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS survey_sessions (
      id TEXT PRIMARY KEY,
      survey_id TEXT NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
      respondent_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ip_hash TEXT NOT NULL,
      attention_checks TEXT NOT NULL,
      started_at TEXT NOT NULL,
      submitted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS payment_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      package_id TEXT NOT NULL,
      points_amount INTEGER NOT NULL,
      idr_amount INTEGER NOT NULL,
      qr_string TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      paid_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_surveys_status ON surveys(status);
    CREATE INDEX IF NOT EXISTS idx_responses_survey ON survey_responses(survey_id);
    CREATE INDEX IF NOT EXISTS idx_responses_user ON survey_responses(respondent_id);
    CREATE INDEX IF NOT EXISTS idx_tx_user ON point_transactions(user_id);
  `);
}

function seedIfEmpty(db: DatabaseSync) {
  const existing = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get();
  if (existing && Number(existing.cnt) > 0) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const lockedIso = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 30).toISOString();
  const pwHash = hashSeedPassword("demo1234");

  const nadiaId = "usr_demo_nadia";
  const rizkyId = "usr_demo_rizky";
  const alyaId = "usr_demo_alya";
  const bimaId = "usr_demo_bima";

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, name, points_balance, trust_score, completed_valid_count, seed_bonus_claimed, role, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'USER', ?)
  `);

  insertUser.run(nadiaId, "nadia.skripsi@kampus.ac.id", pwHash, "Nadia Putri (Demo Peneliti)", 180, 100, 1, 0, nowIso);
  insertUser.run(rizkyId, "rizky.semester5@kampus.ac.id", pwHash, "Rizky Pratama (Demo Penabung)", 45, 100, 2, 0, nowIso);
  insertUser.run(alyaId, "alya.psikologi@kampus.ac.id", pwHash, "Alya Rahma (Demo Psikologi)", 120, 100, 0, 0, nowIso);
  insertUser.run(bimaId, "bima.ekonomi@kampus.ac.id", pwHash, "Bima Saputra (Demo Responden)", 60, 98, 1, 0, nowIso);

  const insertProfile = db.prepare(`
    INSERT INTO user_profiles (user_id, birth_year, gender, city, province, occupation, monthly_spend, tags, locked_until, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProfile.run(
    nadiaId,
    2004,
    "PEREMPUAN",
    "Depok",
    "Jawa Barat",
    "Mahasiswa S1/D4 Rumpun Sosial & Ekonomi",
    "Rp1.000.000 - Rp2.000.000",
    JSON.stringify({ ewallets: ["GoPay", "ShopeePay"], ecommerce: ["Shopee", "Tokopedia"] }),
    lockedIso,
    nowIso
  );

  insertProfile.run(
    rizkyId,
    2005,
    "LAKI_LAKI",
    "Surabaya",
    "Jawa Timur",
    "Mahasiswa S1/D4 Rumpun Sains & Teknik",
    "Rp1.000.000 - Rp2.000.000",
    JSON.stringify({ ewallets: ["GoPay", "DANA", "ShopeePay"], ecommerce: ["Shopee", "Tokopedia"] }),
    lockedIso,
    nowIso
  );

  insertProfile.run(
    alyaId,
    2004,
    "PEREMPUAN",
    "Sleman",
    "DI Yogyakarta",
    "Mahasiswa S1/D4 Rumpun Humaniora & Pendidikan",
    "Rp1.000.000 - Rp2.000.000",
    JSON.stringify({ ewallets: ["GoPay", "OVO"], ecommerce: ["Shopee"] }),
    lockedIso,
    nowIso
  );

  insertProfile.run(
    bimaId,
    2005,
    "LAKI_LAKI",
    "Bandung",
    "Jawa Barat",
    "Mahasiswa S1/D4 Rumpun Sosial & Ekonomi",
    "Rp2.000.001 - Rp3.500.000",
    JSON.stringify({ ewallets: ["GoPay", "DANA"], ecommerce: ["Shopee", "Tokopedia"] }),
    lockedIso,
    nowIso
  );

  const insertTx = db.prepare(`
    INSERT INTO point_transactions (id, user_id, amount, type, note, reference_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertTx.run(randomUUID(), nadiaId, 20, "BONUS", "Saldo awal registrasi kampus", null, nowIso);
  insertTx.run(randomUUID(), nadiaId, 350, "TOPUP_QRIS", "Top-up Paket Bab 4 Reguler (Contoh Seed)", null, nowIso);
  insertTx.run(randomUUID(), rizkyId, 20, "BONUS", "Saldo awal registrasi kampus", null, nowIso);
  insertTx.run(randomUUID(), rizkyId, 25, "EARN_SURVEY", "Hadiah pengisian kuesioner valid sebelumnya", null, nowIso);

  // Survey 1 (owned by Nadia): 10 Likert items, matches Rizky & Bima (age 18-25, uses Shopee/Tokopedia & GoPay/DANA)
  const s1Criteria = {
    minAge: 18,
    maxAge: 25,
    ewallets: ["GoPay", "DANA"],
    ecommerce: ["Shopee", "Tokopedia"],
  };
  const s1Questions = [
    { text: "Fitur bayar nanti (paylater) memudahkan saya membeli kebutuhan kuliah yang mendesak.", rev: false },
    { text: "Saya memeriksa total cicilan bulanan sebelum menyetujui transaksi paylater.", rev: false },
    { text: "Promo gratis ongkir membuat saya membeli barang yang sebenarnya belum diperlukan.", rev: false },
    { text: "Saya menghindari pembelian impulsif meskipun ada potongan harga kilat.", rev: true },
    { text: "Notifikasi diskon di aplikasi e-commerce sering mendorong saya membuka katalog produk.", rev: false },
    { text: "Saya selalu membandingkan harga di dua platform sebelum menyelesaikan pembayaran.", rev: false },
    { text: "Batas limit paylater yang besar membuat saya merasa memiliki uang tambahan.", rev: false },
    { text: "Saya merasa cemas jika tagihan bulanan melebihi 20 persen uang saku.", rev: false },
    { text: "Saya tidak tertarik membeli barang hanya karena sedang ramai di media sosial.", rev: true },
    { text: "Kemudahan satu klik pada dompet digital mempercepat keputusan belanja saya.", rev: false },
  ];
  const s1Cost = calculateSurveyCost({
    questionCount: s1Questions.length,
    targetRespondents: 20,
    criteria: s1Criteria,
  });
  const s1Id = "srv_demo_paylater";
  // 2 valid responses already recorded from Alya & Bima so CSV/XLSX export can be verified immediately
  const s1RemainingEscrow = s1Cost.pointsPerResponse * (20 - 2);

  db.prepare(`
    INSERT INTO surveys (id, creator_id, title, description, mode, external_url, completion_code,
                         question_count_hint, target_respondents, current_respondents,
                         points_per_response, escrow_balance, rarity_multiplier, target_criteria, status, created_at)
    VALUES (?, ?, ?, ?, 'NATIVE', NULL, NULL, ?, 20, 2, ?, ?, ?, ?, 'ACTIVE', ?)
  `).run(
    s1Id,
    nadiaId,
    "[CONTOH BETA] Pengaruh Fitur Paylater & Promo Kilat terhadap Perilaku Belanja Mahasiswa",
    "Data contoh beta untuk simulasi uji validitas skala Likert 10 butir dan unduh ekspor SPSS/R.",
    s1Questions.length,
    s1Cost.pointsPerResponse,
    s1RemainingEscrow,
    s1Cost.rarityMultiplier,
    JSON.stringify(s1Criteria),
    nowIso
  );

  insertTx.run(
    randomUUID(),
    nadiaId,
    -s1Cost.totalEscrow,
    "ESCROW_LOCK",
    "Penguncian escrow survei Paylater (20 responden)",
    s1Id,
    nowIso
  );

  const insertQ = db.prepare(`
    INSERT INTO survey_questions (id, survey_id, order_index, type, text, options, is_reverse_coded)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const s1QIds: string[] = [];
  s1Questions.forEach((q, idx) => {
    const qId = `q_s1_${idx + 1}`;
    s1QIds.push(qId);
    insertQ.run(qId, s1Id, idx, "LIKERT_5", q.text, null, q.rev ? 1 : 0);
  });

  const insertResp = db.prepare(`
    INSERT INTO survey_responses (id, survey_id, respondent_id, ip_hash, answers, duration_seconds,
                                  passed_attention_check, is_straight_lining, validation_status, points_awarded, created_at)
    VALUES (?, ?, ?, 'seed_ip', ?, ?, 1, 0, 'VALID', ?, ?)
  `);

  const sampleAns1: Record<string, number> = {};
  const sampleAns2: Record<string, number> = {};
  [4, 5, 4, 2, 5, 4, 3, 4, 2, 5].forEach((v, i) => {
    sampleAns1[s1QIds[i]] = v;
  });
  [3, 4, 5, 3, 4, 5, 2, 5, 3, 4].forEach((v, i) => {
    sampleAns2[s1QIds[i]] = v;
  });

  insertResp.run("resp_seed_1", s1Id, alyaId, JSON.stringify(sampleAns1), 46, s1Cost.pointsPerResponse, nowIso);
  insertResp.run("resp_seed_2", s1Id, bimaId, JSON.stringify(sampleAns2), 52, s1Cost.pointsPerResponse, nowIso);

  // Survey 2 (owned by Alya): Short 5-question Native survey so both Nadia and Rizky see it in /feed and can test fast completion
  const s2Criteria = { minAge: 18, maxAge: 26 };
  const s2Questions = [
    { type: "LIKERT_5", text: "Saya lebih fokus belajar ketika notifikasi ponsel dimatikan.", options: null, rev: false },
    { type: "LIKERT_5", text: "Durasi tidur malam saya berkurang selama masa penyusunan tugas akhir.", options: null, rev: false },
    { type: "LIKERT_5", text: "Saya jarang menunda pengerjaan tugas kuliah mingguan.", options: null, rev: true },
    {
      type: "MULTIPLE_CHOICE",
      text: "Kapan waktu paling produktif Anda untuk mengerjakan tugas akademik?",
      options: JSON.stringify(["Pagi (06.00 - 11.00)", "Siang/Sore (11.00 - 18.00)", "Malam (18.00 - 23.00)", "Dini Hari (> 23.00)"]),
      rev: false,
    },
    {
      type: "SHORT_TEXT",
      text: "Tuliskan satu kendala terbesar Anda menjaga fokus saat belajar mandiri:",
      options: null,
      rev: false,
    },
  ];
  const s2Cost = calculateSurveyCost({
    questionCount: s2Questions.length,
    targetRespondents: 15,
    criteria: s2Criteria,
  });
  const s2Id = "srv_demo_fokus";

  db.prepare(`
    INSERT INTO surveys (id, creator_id, title, description, mode, external_url, completion_code,
                         question_count_hint, target_respondents, current_respondents,
                         points_per_response, escrow_balance, rarity_multiplier, target_criteria, status, created_at)
    VALUES (?, ?, ?, ?, 'NATIVE', NULL, NULL, ?, 15, 0, ?, ?, ?, ?, 'ACTIVE', ?)
  `).run(
    s2Id,
    alyaId,
    "[CONTOH BETA] Pola Fokus Belajar & Manajemen Waktu Mahasiswa",
    "Survei singkat 5 butir (Skala Likert + Pilihan Ganda + Isian Singkat) untuk uji coba alur responden.",
    s2Questions.length,
    s2Cost.pointsPerResponse,
    s2Cost.totalEscrow,
    s2Cost.rarityMultiplier,
    JSON.stringify(s2Criteria),
    nowIso
  );

  s2Questions.forEach((q, idx) => {
    insertQ.run(`q_s2_${idx + 1}`, s2Id, idx, q.type, q.text, q.options, q.rev ? 1 : 0);
  });

  // Survey 3 (owned by Alya): Hybrid Google Form mode so users can test external link + completion code validation
  const s3Criteria = { ewallets: ["GoPay", "DANA", "OVO", "ShopeePay"] };
  const s3Cost = calculateSurveyCost({
    questionCount: 4,
    targetRespondents: 15,
    criteria: s3Criteria,
  });
  const s3Id = "srv_demo_gform";

  db.prepare(`
    INSERT INTO surveys (id, creator_id, title, description, mode, external_url, completion_code,
                         question_count_hint, target_respondents, current_respondents,
                         points_per_response, escrow_balance, rarity_multiplier, target_criteria, status, created_at)
    VALUES (?, ?, ?, ?, 'GOOGLE_FORM', ?, ?, 4, 15, 0, ?, ?, ?, ?, 'ACTIVE', ?)
  `).run(
    s3Id,
    alyaId,
    "[CONTOH BETA] Survei Eksternal Kepuasan Transaksi QRIS Kantin Kampus",
    "Contoh mode hibrida tautan eksternal dengan verifikasi Completion Code dan timer minimal.",
    "https://docs.google.com/forms/",
    "RK-BETA26",
    s3Cost.pointsPerResponse,
    s3Cost.totalEscrow,
    s3Cost.rarityMultiplier,
    JSON.stringify(s3Criteria),
    nowIso
  );
}
