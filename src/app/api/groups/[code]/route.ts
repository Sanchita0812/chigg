import { NextResponse } from "next/server";
import { getGroupOrder } from "@/lib/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const group = await getGroupOrder(code);
  if (!group) {
    return NextResponse.json({ error: "Group order not found" }, { status: 404 });
  }
  return NextResponse.json(group);
}
