import { NextResponse } from "next/server";
import { extractBearerToken, revokeSession, SESSION_COOKIE_NAME } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const token = extractBearerToken(req);
  if (token) {
    await revokeSession(token);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
