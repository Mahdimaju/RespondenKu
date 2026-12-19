import { createHmac, randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import type { UserProfile } from "./domain";

const SESSION_COOKIE = "rk_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function getSecret(): string {
  return process.env.RESPONDENKU_SECRET || "respondenku-local-dev-secret-2026";
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return timingSafeEqual(derived, keyBuf);
}

export function hashIpAddress(ip: string): string {
  return createHash("sha256").update(`${ip}:${getSecret()}`).digest("hex").slice(0, 32);
}

export function signWebhookPayload(orderId: string, status: string, amountIdr: number): string {
  return createHmac("sha256", getSecret())
    .update(`${orderId}:${status}:${amountIdr}`)
    .digest("hex");
}

export function verifyWebhookSignature(
  orderId: string,
  status: string,
  amountIdr: number,
  signature: string
): boolean {
  const expected = signWebhookPayload(orderId, status, amountIdr);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature || "", "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  pointsBalance: number;
  trustScore: number;
  suspendedUntil: string | null;
  completedValidCount: number;
  seedBonusClaimed: boolean;
  role: "USER" | "ADMIN";
  createdAt: string;
  profile: UserProfile | null;
}

export function createSessionForUser(userId: string): { token: string; expiresAt: Date } {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  db.prepare(
    `INSERT INTO auth_sessions (token, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(token, userId, expiresAt.toISOString(), new Date().toISOString());
  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = getDb();
    db.prepare(`DELETE FROM auth_sessions WHERE token = ?`).run(token);
  }
  store.delete(SESSION_COOKIE);
}

export function getUserById(userId: string): SessionUser | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, email, name, points_balance, trust_score, suspended_until,
              completed_valid_count, seed_bonus_claimed, role, created_at
       FROM users WHERE id = ?`
    )
    .get(userId);
  if (!row) return null;

  const profRow = db
    .prepare(
      `SELECT user_id, birth_year, gender, city, province, occupation, monthly_spend, tags, locked_until
       FROM user_profiles WHERE user_id = ?`
    )
    .get(userId);

  let profile: UserProfile | null = null;
  if (profRow) {
    let parsedTags = { ewallets: [] as string[], ecommerce: [] as string[] };
    try {
      parsedTags = JSON.parse(String(profRow.tags || "{}"));
    } catch {
      parsedTags = { ewallets: [], ecommerce: [] };
    }
    profile = {
      userId: String(profRow.user_id),
      birthYear: Number(profRow.birth_year),
      gender: String(profRow.gender) as UserProfile["gender"],
      city: String(profRow.city),
      province: String(profRow.province),
      occupation: String(profRow.occupation),
      monthlySpend: String(profRow.monthly_spend),
      tags: {
        ewallets: Array.isArray(parsedTags.ewallets) ? parsedTags.ewallets : [],
        ecommerce: Array.isArray(parsedTags.ecommerce) ? parsedTags.ecommerce : [],
      },
      lockedUntil: String(profRow.locked_until),
    };
  }

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    pointsBalance: Number(row.points_balance),
    trustScore: Number(row.trust_score),
    suspendedUntil: row.suspended_until ? String(row.suspended_until) : null,
    completedValidCount: Number(row.completed_valid_count),
    seedBonusClaimed: Number(row.seed_bonus_claimed) === 1,
    role: String(row.role) === "ADMIN" ? "ADMIN" : "USER",
    createdAt: String(row.created_at),
    profile,
  };
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = getDb();
  const sess = db
    .prepare(`SELECT user_id, expires_at FROM auth_sessions WHERE token = ?`)
    .get(token);
  if (!sess) return null;

  if (Date.parse(String(sess.expires_at)) <= Date.now()) {
    db.prepare(`DELETE FROM auth_sessions WHERE token = ?`).run(token);
    return null;
  }

  return getUserById(String(sess.user_id));
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
