import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getSmartSuggestions } from "@/lib/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await getSmartSuggestions(user));
}
