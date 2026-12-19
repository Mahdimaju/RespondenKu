import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAttentionChecks,
  calculateSurveyCost,
  computeNextTrustScore,
  isProfileLocked,
  matchesCriteria,
  validateSurveySubmission,
  type UserProfile,
} from "../lib/domain.ts";
import { buildExportDataset, toCsvBuffer, toXlsxBuffer } from "../lib/export.ts";

test("calculateSurveyCost follows PRD 4.5 base + 0.5*items * rarityMultiplier", () => {
  // 20 items, general (0 filters): (5 + 10) * 1.0 = 15 pts * 100 = 1500 escrow
  const general = calculateSurveyCost({
    questionCount: 20,
    targetRespondents: 100,
    criteria: {},
  });
  assert.equal(general.rarityMultiplier, 1);
  assert.equal(general.pointsPerResponse, 15);
  assert.equal(general.totalEscrow, 1500);
  assert.equal(general.minDurationSeconds, 50);

  // 20 items, 2 filters -> 1.5x: ceil(15 * 1.5) = 23
  const targeted = calculateSurveyCost({
    questionCount: 20,
    targetRespondents: 10,
    criteria: { gender: "PEREMPUAN", ewallets: ["GoPay"] },
  });
  assert.equal(targeted.rarityMultiplier, 1.5);
  assert.equal(targeted.pointsPerResponse, 23);

  // Specific city forces 2.0x even with 2 filters: 15 * 2.0 = 30
  const citySpecific = calculateSurveyCost({
    questionCount: 20,
    targetRespondents: 10,
    criteria: { province: "Jawa Timur", city: "Surabaya" },
  });
  assert.equal(citySpecific.rarityMultiplier, 2);
  assert.equal(citySpecific.pointsPerResponse, 30);
});

test("matchesCriteria enforces 100% demographic match without leaking", () => {
  const profile: UserProfile = {
    userId: "u1",
    birthYear: 2004,
    gender: "PEREMPUAN",
    province: "Jawa Barat",
    city: "Depok",
    occupation: "Mahasiswa S1/D4 Rumpun Sosial & Ekonomi",
    monthlySpend: "Rp1.000.000 - Rp2.000.000",
    tags: { ewallets: ["GoPay", "DANA"], ecommerce: ["Shopee"] },
    lockedUntil: "2027-01-15T00:00:00.000Z",
  };

  assert.equal(
    matchesCriteria(profile, { minAge: 20, maxAge: 24, ewallets: ["DANA"] }, 2026),
    true
  );
  assert.equal(
    matchesCriteria(profile, { city: "Surabaya" }, 2026),
    false
  );
  assert.equal(
    matchesCriteria(profile, { ecommerce: ["Tokopedia"] }, 2026),
    false
  );
});

test("validateSurveySubmission enforces speeding, attention check, and straight-lining", () => {
  const questions = Array.from({ length: 10 }, (_, idx) => ({
    id: `q_${idx + 1}`,
    orderIndex: idx,
    type: "LIKERT_5" as const,
  }));
  const checks = buildAttentionChecks(questions, () => 0.1);
  assert.equal(checks.length, 1);

  const validAnswers: Record<string, number> = {
    [checks[0].id]: checks[0].expectedValue,
  };
  questions.forEach((q, idx) => {
    validAnswers[q.id] = (idx % 4) + 2;
  });

  // 1. Speeding (< 10 * 2.5 = 25s)
  const sped = validateSurveySubmission({
    mode: "NATIVE",
    questionCount: 10,
    questions,
    attentionChecks: checks,
    answers: validAnswers,
    durationSeconds: 18,
  });
  assert.equal(sped.status, "REJECTED_SPEED");

  // 2. Failed attention check
  const wrongAttn = validateSurveySubmission({
    mode: "NATIVE",
    questionCount: 10,
    questions,
    attentionChecks: checks,
    answers: { ...validAnswers, [checks[0].id]: 5 },
    durationSeconds: 40,
  });
  assert.equal(wrongAttn.status, "REJECTED_ATTENTION");

  // 3. Straight-lining (all 10 Likert answers = 4, variance = 0)
  const flatAnswers: Record<string, number> = {
    [checks[0].id]: checks[0].expectedValue,
  };
  questions.forEach((q) => {
    flatAnswers[q.id] = 4;
  });
  const straight = validateSurveySubmission({
    mode: "NATIVE",
    questionCount: 10,
    questions,
    attentionChecks: checks,
    answers: flatAnswers,
    durationSeconds: 40,
  });
  assert.equal(straight.status, "REJECTED_STRAIGHTLINE");

  // 4. Valid
  const ok = validateSurveySubmission({
    mode: "NATIVE",
    questionCount: 10,
    questions,
    attentionChecks: checks,
    answers: validAnswers,
    durationSeconds: 40,
  });
  assert.equal(ok.status, "VALID");
});

test("computeNextTrustScore and isProfileLocked follow PRD 4.1 & 4.4", () => {
  assert.deepEqual(computeNextTrustScore(95, "VALID"), {
    nextScore: 96,
    delta: 1,
    suspendDays: 0,
  });
  assert.deepEqual(computeNextTrustScore(35, "REJECTED_SPEED"), {
    nextScore: 25,
    delta: -10,
    suspendDays: 7,
  });
  assert.equal(
    isProfileLocked("2026-12-31T00:00:00.000Z", new Date("2026-12-19T00:00:00.000Z")),
    true
  );
});

test("CSV and XLSX exporters output reverse-coded columns and valid OpenXML ZIP", () => {
  const dataset = buildExportDataset(
    "NATIVE",
    [
      { id: "q1", orderIndex: 0, type: "LIKERT_5", text: "Positif", isReverseCoded: false },
      { id: "q2", orderIndex: 1, type: "LIKERT_5", text: "Negatif", isReverseCoded: true },
    ],
    [
      {
        responseCode: "r1",
        submittedAt: "2026-12-19T12:00:00.000Z",
        durationSeconds: 45,
        birthYear: 2004,
        gender: "PEREMPUAN",
        province: "Jawa Barat",
        city: "Depok",
        occupation: "Mahasiswa",
        monthlySpend: "< Rp1.000.000",
        answers: { q1: 4, q2: 2 },
      },
    ],
    2026
  );

  assert.ok(dataset.headers.includes("Q1"));
  assert.ok(dataset.headers.includes("Q2"));
  assert.ok(dataset.headers.includes("Q2_REV"));
  // Reverse of 2 on 1..5 scale is 6 - 2 = 4
  const q2RevIdx = dataset.headers.indexOf("Q2_REV");
  assert.equal(dataset.rows[0][q2RevIdx], 4);

  const csv = toCsvBuffer(dataset).toString("utf8");
  assert.ok(csv.includes("Q2_REV"));

  const xlsx = toXlsxBuffer(dataset, [
    { id: "q1", orderIndex: 0, type: "LIKERT_5", text: "Positif", isReverseCoded: false },
    { id: "q2", orderIndex: 1, type: "LIKERT_5", text: "Negatif", isReverseCoded: true },
  ]);
  // ZIP magic signature PK\x03\x04
  assert.equal(xlsx[0], 0x50);
  assert.equal(xlsx[1], 0x4b);
  assert.equal(xlsx[2], 0x03);
  assert.equal(xlsx[3], 0x04);
});
