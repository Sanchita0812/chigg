import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { CommerceError, trackOrder } from "@/lib/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  try {
    return NextResponse.json(await trackOrder(user, id));
  } catch (err) {
    if (err instanceof CommerceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to track order" }, { status: 500 });
  }
}
