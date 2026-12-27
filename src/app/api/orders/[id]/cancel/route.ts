import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { cancelOrder, CommerceError } from "@/lib/commerce";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  try {
    const order = await cancelOrder(user, id, body?.reason);
    return NextResponse.json(order);
  } catch (err) {
    if (err instanceof CommerceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to cancel order" }, { status: 500 });
  }
}
