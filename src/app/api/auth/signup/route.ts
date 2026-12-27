import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSession,
  hashPassword,
  SESSION_COOKIE_NAME,
  toPublicUser,
} from "@/lib/auth";
import { mutateDb, readDb } from "@/lib/db";
import { getCityCoords } from "@/lib/eta";
import { normalizeAllergenList } from "@/lib/guardrails";
import { DietSchema, type UserRecord } from "@/lib/types";

export const runtime = "nodejs";

const SignupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1).max(80),
  diet: DietSchema.optional().default("veg"),
  allergens: z.array(z.string()).optional().default([]),
  city: z.string().min(1).optional().default("Bengaluru"),
  address: z.string().optional(),
  budget: z.number().positive().optional().default(500),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = SignupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your signup details.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = await readDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const coords = getCityCoords(parsed.data.city);
  const user: UserRecord = {
    id: `usr_${crypto.randomBytes(8).toString("hex")}`,
    email,
    name: parsed.data.name.trim(),
    password_hash: hashPassword(parsed.data.password),
    is_eval: false,
    created_at: new Date().toISOString(),
    profile: {
      diet: parsed.data.diet,
      allergens: normalizeAllergenList(parsed.data.allergens),
      city: parsed.data.city,
      address:
        parsed.data.address?.trim() || `12 Main Road, ${parsed.data.city}`,
      budget: parsed.data.budget,
      lat: coords.lat,
      lng: coords.lng,
    },
  };

  await mutateDb((state) => {
    state.users.push(user);
  });

  const token = await createSession(user.id);
  const res = NextResponse.json(
    { token, user: toPublicUser(user) },
    { status: 201 }
  );
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
