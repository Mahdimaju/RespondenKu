export type Gender = "LAKI_LAKI" | "PEREMPUAN";
export type SurveyMode = "NATIVE" | "GOOGLE_FORM";
export type SurveyStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED";
export type QuestionType =
  | "LIKERT_5"
  | "LIKERT_7"
  | "MULTIPLE_CHOICE"
  | "CHECKBOX"
  | "SHORT_TEXT";

export type ValidationStatus =
  | "VALID"
  | "REJECTED_SPEED"
  | "REJECTED_ATTENTION"
  | "REJECTED_STRAIGHTLINE";

export type PointTxType =
  | "EARN_SURVEY"
  | "ESCROW_LOCK"
  | "ESCROW_REFUND"
  | "TOPUP_QRIS"
  | "BONUS";

export interface ProfileTags {
  ewallets: string[];
  ecommerce: string[];
}

export interface UserProfile {
  userId: string;
  birthYear: number;
  gender: Gender;
  province: string;
  city: string;
  occupation: string;
  monthlySpend: string;
  tags: ProfileTags;
  lockedUntil: string;
}

export interface TargetCriteria {
  minAge?: number | null;
  maxAge?: number | null;
  gender?: Gender | null;
  province?: string | null;
  city?: string | null;
  occupations?: string[];
  monthlySpend?: string[];
  ewallets?: string[];
  ecommerce?: string[];
}

export interface SurveyQuestionInput {
  id?: string;
  orderIndex: number;
  type: QuestionType;
  text: string;
  options?: string[] | null;
  isReverseCoded?: boolean;
}

export interface AttentionCheckItem {
  id: string;
  insertAfterIndex: number;
  scale: 5 | 7;
  text: string;
  expectedValue: number;
}

export interface QrisPackage {
  id: string;
  label: string;
  points: number;
  priceIdr: number;
  note: string;
}

export const PROVINCES_AND_CITIES: Record<string, string[]> = {
  "DKI Jakarta": ["Jakarta Selatan", "Jakarta Pusat", "Jakarta Barat", "Jakarta Timur", "Jakarta Utara"],
  "Jawa Barat": ["Bandung", "Depok", "Bogor", "Bekasi", "Jatinangor"],
  "Jawa Tengah": ["Semarang", "Surakarta", "Purwokerto", "Salatiga"],
  "DI Yogyakarta": ["Sleman", "Kota Yogyakarta", "Bantul"],
  "Jawa Timur": ["Surabaya", "Malang", "Jember", "Sidoarjo"],
  "Banten": ["Tangerang Selatan", "Tangerang", "Serang"],
  "Sumatera Utara": ["Medan", "Deli Serdang"],
  "Sumatera Barat": ["Padang", "Bukittinggi"],
  "Sulawesi Selatan": ["Makassar", "Gowa"],
  "Kalimantan Timur": ["Samarinda", "Balikpapan"],
  "Kalimantan Selatan": ["Banjarmasin", "Banjarbaru"],
  "Bali": ["Denpasar", "Badung"],
};

export const OCCUPATION_OPTIONS = [
  "Mahasiswa S1/D4 Rumpun Sosial & Ekonomi",
  "Mahasiswa S1/D4 Rumpun Sains & Teknik",
  "Mahasiswa S1/D4 Rumpun Kesehatan",
  "Mahasiswa S1/D4 Rumpun Humaniora & Pendidikan",
  "Mahasiswa D3 / Vokasi",
  "Mahasiswa Pascasarjana (S2/S3)",
  "Fresh Graduate / Mencari Kerja",
  "Karyawan / Pekerja Lepas",
] as const;

export const MONTHLY_SPEND_OPTIONS = [
  "< Rp1.000.000",
  "Rp1.000.000 - Rp2.000.000",
  "Rp2.000.001 - Rp3.500.000",
  "> Rp3.500.000",
] as const;

export const EWALLET_OPTIONS = [
  "GoPay",
  "OVO",
  "DANA",
  "ShopeePay",
  "LinkAja",
] as const;

export const ECOMMERCE_OPTIONS = [
  "Shopee",
  "Tokopedia",
  "TikTok Shop",
  "Lazada",
  "Blibli",
] as const;

export const QRIS_PACKAGES: QrisPackage[] = [
  {
    id: "pkg_150",
    label: "Paket Tambal Kuota",
    points: 150,
    priceIdr: 15000,
    note: "Cukup untuk sekitar 10 sampai 15 responden kuesioner singkat.",
  },
  {
    id: "pkg_350",
    label: "Paket Bab 4 Reguler",
    points: 350,
    priceIdr: 30000,
    note: "Cocok untuk mengejar 30+ responden terfilter dalam waktu singkat.",
  },
  {
    id: "pkg_700",
    label: "Paket Kejar Sidang",
    points: 700,
    priceIdr: 50000,
    note: "Untuk target sampel besar dengan beberapa kriteria demografi spesifik.",
  },
];

export const BASE_POINT = 5;
// Beta promo fee is 0% per PRD 4.5 ("atau 0% selama masa promo beta").
export const PLATFORM_FEE_RATE = 0;

export function countActiveCriteria(criteria: TargetCriteria | null | undefined): number {
  if (!criteria) return 0;
  let count = 0;
  if (criteria.minAge != null || criteria.maxAge != null) count += 1;
  if (criteria.gender) count += 1;
  if (criteria.province) count += 1;
  if (criteria.city) count += 1;
  if (criteria.occupations && criteria.occupations.length > 0) count += 1;
  if (criteria.monthlySpend && criteria.monthlySpend.length > 0) count += 1;
  if (criteria.ewallets && criteria.ewallets.length > 0) count += 1;
  if (criteria.ecommerce && criteria.ecommerce.length > 0) count += 1;
  return count;
}

export function getRarityMultiplier(criteria: TargetCriteria | null | undefined): 1 | 1.5 | 2 {
  const count = countActiveCriteria(criteria);
  if (count > 3 || Boolean(criteria?.city)) return 2;
  if (count >= 2) return 1.5;
  return 1;
}

export function calculateMinDurationSeconds(questionCount: number): number {
  return Math.max(5, Math.ceil(questionCount * 2.5));
}

export function calculateSurveyCost(input: {
  questionCount: number;
  targetRespondents: number;
  criteria?: TargetCriteria | null;
}) {
  const qCount = Math.max(1, Math.floor(input.questionCount));
  const respondents = Math.max(1, Math.floor(input.targetRespondents));
  const activeFilters = countActiveCriteria(input.criteria);
  const rarityMultiplier = getRarityMultiplier(input.criteria);
  const rawPerRespondent = (BASE_POINT + qCount * 0.5) * rarityMultiplier;
  const pointsPerResponse = Math.ceil(rawPerRespondent);
  const netRewardPerResponse = Math.max(
    1,
    Math.floor(pointsPerResponse * (1 - PLATFORM_FEE_RATE))
  );
  const totalEscrow = pointsPerResponse * respondents;
  const estimatedMinutes = Math.max(1, Math.ceil((qCount * 9) / 60));
  const minDurationSeconds = calculateMinDurationSeconds(qCount);

  return {
    questionCount: qCount,
    targetRespondents: respondents,
    activeFilters,
    rarityMultiplier,
    pointsPerResponse,
    netRewardPerResponse,
    totalEscrow,
    estimatedMinutes,
    minDurationSeconds,
  };
}

export function matchesCriteria(
  profile: UserProfile,
  criteria: TargetCriteria | null | undefined,
  referenceYear = new Date().getFullYear()
): boolean {
  if (!criteria) return true;
  const age = referenceYear - profile.birthYear;

  if (criteria.minAge != null && age < criteria.minAge) return false;
  if (criteria.maxAge != null && age > criteria.maxAge) return false;
  if (criteria.gender && profile.gender !== criteria.gender) return false;

  if (
    criteria.province &&
    profile.province.trim().toLowerCase() !== criteria.province.trim().toLowerCase()
  ) {
    return false;
  }

  if (
    criteria.city &&
    profile.city.trim().toLowerCase() !== criteria.city.trim().toLowerCase()
  ) {
    return false;
  }

  if (
    criteria.occupations &&
    criteria.occupations.length > 0 &&
    !criteria.occupations.includes(profile.occupation)
  ) {
    return false;
  }

  if (
    criteria.monthlySpend &&
    criteria.monthlySpend.length > 0 &&
    !criteria.monthlySpend.includes(profile.monthlySpend)
  ) {
    return false;
  }

  if (criteria.ewallets && criteria.ewallets.length > 0) {
    const userWallets = new Set(profile.tags.ewallets.map((w) => w.toLowerCase()));
    const hasMatch = criteria.ewallets.some((w) => userWallets.has(w.toLowerCase()));
    if (!hasMatch) return false;
  }

  if (criteria.ecommerce && criteria.ecommerce.length > 0) {
    const userCommerce = new Set(profile.tags.ecommerce.map((e) => e.toLowerCase()));
    const hasMatch = criteria.ecommerce.some((e) => userCommerce.has(e.toLowerCase()));
    if (!hasMatch) return false;
  }

  return true;
}

export function buildAttentionChecks(
  questions: Pick<SurveyQuestionInput, "orderIndex" | "type">[],
  randomFn: () => number = Math.random
): AttentionCheckItem[] {
  if (questions.length === 0) return [];

  const defaultScale: 5 | 7 = questions.some((q) => q.type === "LIKERT_7") ? 7 : 5;
  const count = questions.length >= 12 ? 2 : 1;
  const checks: AttentionCheckItem[] = [];

  const positions =
    count === 1
      ? [Math.max(0, Math.floor(questions.length * 0.5) - 1)]
      : [
          Math.max(0, Math.floor(questions.length * 0.35) - 1),
          Math.max(1, Math.floor(questions.length * 0.75) - 1),
        ];

  const candidateValues: number[] = defaultScale === 7 ? [2, 6, 3] : [2, 4];

  positions.forEach((pos, idx) => {
    const pickIdx = Math.floor(randomFn() * candidateValues.length) % candidateValues.length;
    const expectedValue = candidateValues[(pickIdx + idx) % candidateValues.length];
    const labelMap5: Record<number, string> = {
      1: "angka 1 (Sangat Tidak Setuju)",
      2: "angka 2 (Tidak Setuju)",
      3: "angka 3 (Netral)",
      4: "angka 4 (Setuju)",
      5: "angka 5 (Sangat Setuju)",
    };
    const labelText =
      defaultScale === 5 ? labelMap5[expectedValue] : `angka ${expectedValue}`;

    checks.push({
      id: `attn_${idx + 1}`,
      insertAfterIndex: pos,
      scale: defaultScale,
      text: `Untuk memastikan Anda membaca dengan teliti, silakan pilih ${labelText} pada baris ini.`,
      expectedValue,
    });
  });

  return checks;
}

export function validateSurveySubmission(input: {
  mode: SurveyMode;
  questionCount: number;
  questions: { id: string; type: QuestionType }[];
  attentionChecks: AttentionCheckItem[];
  answers: Record<string, string | number | string[]>;
  durationSeconds: number;
}) {
  const minSeconds = calculateMinDurationSeconds(input.questionCount);

  if (input.durationSeconds < minSeconds) {
    return {
      status: "REJECTED_SPEED" as ValidationStatus,
      passedAttentionCheck: false,
      isStraightLining: false,
      minSeconds,
      reason: `Durasi pengisian (${input.durationSeconds} detik) di bawah batas baca wajar minimal (${minSeconds} detik).`,
    };
  }

  if (input.mode === "NATIVE") {
    for (const check of input.attentionChecks) {
      const raw = input.answers[check.id];
      if (Number(raw) !== check.expectedValue) {
        return {
          status: "REJECTED_ATTENTION" as ValidationStatus,
          passedAttentionCheck: false,
          isStraightLining: false,
          minSeconds,
          reason:
            "Jawaban pada baris pengecekan ketelitian (attention check) tidak sesuai instruksi.",
        };
      }
    }

    const likertAnswers: number[] = [];
    for (const q of input.questions) {
      if (q.type === "LIKERT_5" || q.type === "LIKERT_7") {
        const val = Number(input.answers[q.id]);
        if (!Number.isFinite(val)) {
          return {
            status: "REJECTED_ATTENTION" as ValidationStatus,
            passedAttentionCheck: false,
            isStraightLining: false,
            minSeconds,
            reason: "Terdapat pertanyaan skala Likert yang belum dijawab lengkap.",
          };
        }
        likertAnswers.push(val);
      }
    }

    if (likertAnswers.length >= 10) {
      const distinct = new Set(likertAnswers);
      if (distinct.size === 1) {
        return {
          status: "REJECTED_STRAIGHTLINE" as ValidationStatus,
          passedAttentionCheck: true,
          isStraightLining: true,
          minSeconds,
          reason:
            "Terdeteksi pola straight-lining (seluruh jawaban skala Likert bernilai sama tanpa variasi).",
        };
      }
    }
  }

  return {
    status: "VALID" as ValidationStatus,
    passedAttentionCheck: true,
    isStraightLining: false,
    minSeconds,
    reason: "Respons lolos ketiga gerbang pemeriksaan kualitas.",
  };
}

export function computeNextTrustScore(
  currentScore: number,
  status: ValidationStatus
): { nextScore: number; delta: number; suspendDays: number } {
  let delta = 0;
  if (status === "VALID") {
    delta = currentScore < 100 ? 1 : 0;
  } else if (status === "REJECTED_SPEED" || status === "REJECTED_ATTENTION") {
    delta = -10;
  } else if (status === "REJECTED_STRAIGHTLINE") {
    delta = -5;
  }
  const nextScore = Math.max(0, Math.min(100, currentScore + delta));
  const suspendDays = nextScore < 30 ? 7 : 0;
  return { nextScore, delta, suspendDays };
}

export function isProfileLocked(lockedUntil: string | null | undefined, now = new Date()): boolean {
  if (!lockedUntil) return false;
  const ts = Date.parse(lockedUntil);
  if (Number.isNaN(ts)) return false;
  return ts > now.getTime();
}

export function generateCompletionCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "RK-";
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
