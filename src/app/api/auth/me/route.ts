import { NextResponse } from "next/server";
import { extractBearerToken, requireUser, toPublicUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const token = extractBearerToken(req);
  return NextResponse.json({
    user: toPublicUser(user),
    has_token: Boolean(token),
    token_preview: token ? `${token.slice(0, 8)}…${token.slice(-4)}` : null,
  });
}
