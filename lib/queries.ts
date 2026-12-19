import { getDb } from "./db";
import {
  calculateMinDurationSeconds,
  matchesCriteria,
  type QuestionType,
  type SurveyMode,
  type SurveyStatus,
  type TargetCriteria,
  type UserProfile,
} from "./domain";

export interface FeedSurveyCard {
  id: string;
  title: string;
  description: string;
  mode: SurveyMode;
  questionCount: number;
  estimatedMinutes: number;
  pointsReward: number;
  targetRespondents: number;
  currentRespondents: number;
  createdAt: string;
  restrictedByTrustScore: boolean;
}

export interface CreatorSurveySummary {
  id: string;
  title: string;
  description: string;
  mode: SurveyMode;
  externalUrl: string | null;
  completionCode: string | null;
  questionCount: number;
  targetRespondents: number;
  currentRespondents: number;
  pointsPerResponse: number;
  escrowBalance: number;
  rarityMultiplier: number;
  status: SurveyStatus;
  createdAt: string;
  validCount: number;
  rejectedSpeedCount: number;
  rejectedAttentionCount: number;
  rejectedStraightlineCount: number;
}

export interface SurveyDetailForTake {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  mode: SurveyMode;
  externalUrl: string | null;
  questionCount: number;
  minDurationSeconds: number;
  pointsReward: number;
  status: SurveyStatus;
  targetRespondents: number;
  currentRespondents: number;
  targetCriteria: TargetCriteria;
  questions: {
    id: string;
    orderIndex: number;
    type: QuestionType;
    text: string;
    options: string[] | null;
    isReverseCoded: boolean;
  }[];
}

export function getMatchedFeedForUser(input: {
  userId: string;
  trustScore: number;
  profile: UserProfile;
}): FeedSurveyCard[] {
  const db = getDb();

  const answeredRows = db
    .prepare(`SELECT survey_id FROM survey_responses WHERE respondent_id = ?`)
    .all(input.userId);
  const answeredIds = new Set(answeredRows.map((r) => String(r.survey_id)));

  const rows = db
    .prepare(
      `SELECT s.id, s.creator_id, s.title, s.description, s.mode,
              s.question_count_hint, s.target_respondents, s.current_respondents,
              s.points_per_response, s.target_criteria, s.created_at,
              (SELECT COUNT(*) FROM survey_questions sq WHERE sq.survey_id = s.id) AS native_q_count
       FROM surveys s
       WHERE s.status = 'ACTIVE'
         AND s.current_respondents < s.target_respondents
         AND s.creator_id != ?
       ORDER BY s.points_per_response DESC, s.created_at DESC`
    )
    .all(input.userId);

  const matched: FeedSurveyCard[] = [];
  for (const row of rows) {
    const surveyId = String(row.id);
    if (answeredIds.has(surveyId)) continue;

    let criteria: TargetCriteria = {};
    try {
      criteria = JSON.parse(String(row.target_criteria || "{}"));
    } catch {
      criteria = {};
    }

    if (!matchesCriteria(input.profile, criteria)) continue;

    const mode = String(row.mode) as SurveyMode;
    const qCount =
      mode === "NATIVE"
        ? Math.max(1, Number(row.native_q_count))
        : Math.max(1, Number(row.question_count_hint));
    const pointsReward = Number(row.points_per_response);

    matched.push({
      id: surveyId,
      title: String(row.title),
      description: String(row.description || ""),
      mode,
      questionCount: qCount,
      estimatedMinutes: Math.max(1, Math.ceil((qCount * 9) / 60)),
      pointsReward,
      targetRespondents: Number(row.target_respondents),
      currentRespondents: Number(row.current_respondents),
      createdAt: String(row.created_at),
      restrictedByTrustScore: input.trustScore < 60 && pointsReward > 12,
    });
  }

  return matched;
}

export function getCreatorSurveys(creatorId: string): CreatorSurveySummary[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.id, s.title, s.description, s.mode, s.external_url, s.completion_code,
              s.question_count_hint, s.target_respondents, s.current_respondents,
              s.points_per_response, s.escrow_balance, s.rarity_multiplier, s.status, s.created_at,
              (SELECT COUNT(*) FROM survey_questions sq WHERE sq.survey_id = s.id) AS native_q_count,
              (SELECT COUNT(*) FROM survey_responses sr WHERE sr.survey_id = s.id AND sr.validation_status = 'VALID') AS valid_cnt,
              (SELECT COUNT(*) FROM survey_responses sr WHERE sr.survey_id = s.id AND sr.validation_status = 'REJECTED_SPEED') AS speed_cnt,
              (SELECT COUNT(*) FROM survey_responses sr WHERE sr.survey_id = s.id AND sr.validation_status = 'REJECTED_ATTENTION') AS attn_cnt,
              (SELECT COUNT(*) FROM survey_responses sr WHERE sr.survey_id = s.id AND sr.validation_status = 'REJECTED_STRAIGHTLINE') AS straight_cnt
       FROM surveys s
       WHERE s.creator_id = ?
       ORDER BY s.created_at DESC`
    )
    .all(creatorId);

  return rows.map((row) => {
    const mode = String(row.mode) as SurveyMode;
    const questionCount =
      mode === "NATIVE"
        ? Math.max(1, Number(row.native_q_count))
        : Math.max(1, Number(row.question_count_hint));

    return {
      id: String(row.id),
      title: String(row.title),
      description: String(row.description || ""),
      mode,
      externalUrl: row.external_url ? String(row.external_url) : null,
      completionCode: row.completion_code ? String(row.completion_code) : null,
      questionCount,
      targetRespondents: Number(row.target_respondents),
      currentRespondents: Number(row.current_respondents),
      pointsPerResponse: Number(row.points_per_response),
      escrowBalance: Number(row.escrow_balance),
      rarityMultiplier: Number(row.rarity_multiplier),
      status: String(row.status) as SurveyStatus,
      createdAt: String(row.created_at),
      validCount: Number(row.valid_cnt),
      rejectedSpeedCount: Number(row.speed_cnt),
      rejectedAttentionCount: Number(row.attn_cnt),
      rejectedStraightlineCount: Number(row.straight_cnt),
    };
  });
}

export function getSurveyForTake(surveyId: string): SurveyDetailForTake | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, creator_id, title, description, mode, external_url,
              question_count_hint, target_respondents, current_respondents,
              points_per_response, target_criteria, status
       FROM surveys WHERE id = ?`
    )
    .get(surveyId);

  if (!row) return null;

  const qRows = db
    .prepare(
      `SELECT id, order_index, type, text, options, is_reverse_coded
       FROM survey_questions
       WHERE survey_id = ?
       ORDER BY order_index ASC`
    )
    .all(surveyId);

  const questions = qRows.map((q) => {
    let opts: string[] | null = null;
    if (q.options) {
      try {
        const parsed = JSON.parse(String(q.options));
        opts = Array.isArray(parsed) ? parsed.map(String) : null;
      } catch {
        opts = null;
      }
    }
    return {
      id: String(q.id),
      orderIndex: Number(q.order_index),
      type: String(q.type) as QuestionType,
      text: String(q.text),
      options: opts,
      isReverseCoded: Number(q.is_reverse_coded) === 1,
    };
  });

  const mode = String(row.mode) as SurveyMode;
  const questionCount =
    mode === "NATIVE"
      ? Math.max(1, questions.length)
      : Math.max(1, Number(row.question_count_hint));

  let criteria: TargetCriteria = {};
  try {
    criteria = JSON.parse(String(row.target_criteria || "{}"));
  } catch {
    criteria = {};
  }

  return {
    id: String(row.id),
    creatorId: String(row.creator_id),
    title: String(row.title),
    description: String(row.description || ""),
    mode,
    externalUrl: row.external_url ? String(row.external_url) : null,
    questionCount,
    minDurationSeconds: calculateMinDurationSeconds(questionCount),
    pointsReward: Number(row.points_per_response),
    status: String(row.status) as SurveyStatus,
    targetRespondents: Number(row.target_respondents),
    currentRespondents: Number(row.current_respondents),
    targetCriteria: criteria,
    questions,
  };
}

export function getWalletOverview(userId: string) {
  const db = getDb();
  const escrowRow = db
    .prepare(
      `SELECT COALESCE(SUM(escrow_balance), 0) AS locked_total
       FROM surveys
       WHERE creator_id = ? AND status = 'ACTIVE'`
    )
    .get(userId);

  const txRows = db
    .prepare(
      `SELECT id, amount, type, note, reference_id, created_at
       FROM point_transactions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 50`
    )
    .all(userId);

  return {
    lockedEscrowTotal: Number(escrowRow?.locked_total || 0),
    transactions: txRows.map((t) => ({
      id: String(t.id),
      amount: Number(t.amount),
      type: String(t.type),
      note: String(t.note || ""),
      referenceId: t.reference_id ? String(t.reference_id) : null,
      createdAt: String(t.created_at),
    })),
  };
}
