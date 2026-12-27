import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { mutateDb, readDb } from "./db";
import { getCityCoords } from "./eta";
import { normalizeAllergenList } from "./guardrails";
import type { Diet, PublicUser, UserProfile, UserRecord } from "./types";

export const SESSION_COOKIE_NAME = "twiggy_token";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function toPublicUser(u: UserRecord): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    profile: u.profile,
    is_eval: u.is_eval,
    created_at: u.created_at,
  };
}

export async function createSession(userId: string): Promise<string> {
  const token = `twg_${crypto.randomBytes(24).toString("hex")}`;
  const now = Date.now();
  await mutateDb((db) => {
    db.sessions.push({
      token,
      user_id: userId,
      created_at: new Date(now).toISOString(),
      expires_at: new Date(now + SESSION_TTL_MS).toISOString(),
    });
  });
  return token;
}

export async function revokeSession(token: string): Promise<void> {
  await mutateDb((db) => {
    db.sessions = db.sessions.filter((s) => s.token !== token);
  });
}

export async function getUserByToken(token: string | null | undefined): Promise<UserRecord | null> {
  if (!token) return null;
  const clean = token.trim();
  const db = await readDb();
  const session = db.sessions.find((s) => s.token === clean);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) return null;
  return db.users.find((u) => u.id === session.user_id) ?? null;
}

export function extractBearerToken(req: Request | NextRequest): string | null {
  const auth = req.headers.get("authorization") ?? req.headers.get("Authorization");
  if (auth) {
    const match = auth.match(/^Bearer\s+(.+)$/i);
    if (match?.[1]) return match[1].trim();
  }
  if ("cookies" in req && typeof req.cookies?.get === "function") {
    const cookieVal = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (cookieVal) return cookieVal;
  } else {
    const cookieHeader = req.headers.get("cookie") ?? "";
    const parts = cookieHeader.split(";").map((c) => c.trim());
    for (const p of parts) {
      if (p.startsWith(`${SESSION_COOKIE_NAME}=`)) {
        return decodeURIComponent(p.slice(SESSION_COOKIE_NAME.length + 1));
      }
    }
  }
  return null;
}

export async function requireUser(req: Request | NextRequest): Promise<UserRecord | null> {
  const token = extractBearerToken(req);
  return getUserByToken(token);
}

export async function createEvalUserWithToken(input: {
  diet: Diet;
  allergens?: string[];
  city?: string;
  budget?: number;
  address?: string;
  name?: string;
}): Promise<{ user: PublicUser; token: string }> {
  const city = input.city?.trim() || "Bengaluru";
  const coords = getCityCoords(city);
  const id = `usr_eval_${crypto.randomBytes(6).toString("hex")}`;
  const now = new Date().toISOString();

  const profile: UserProfile = {
    diet: input.diet,
    allergens: normalizeAllergenList(input.allergens ?? []),
    city,
    address: input.address?.trim() || `101 Central Avenue, ${city}`,
    budget: typeof input.budget === "number" && input.budget > 0 ? input.budget : 500,
    lat: coords.lat,
    lng: coords.lng,
  };

  const user: UserRecord = {
    id,
    email: `${id}@eval.twiggy.local`,
    name: input.name?.trim() || `Eval User (${profile.diet})`,
    password_hash: hashPassword(crypto.randomBytes(12).toString("hex")),
    profile,
    is_eval: true,
    created_at: now,
  };

  const token = `twg_${crypto.randomBytes(24).toString("hex")}`;
  await mutateDb((db) => {
    db.users.push(user);
    db.sessions.push({
      token,
      user_id: user.id,
      created_at: now,
      expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
    });
  });

  return { user: toPublicUser(user), token };
}
