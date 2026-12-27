import { NextResponse } from "next/server";
import { z } from "zod";
import { addGroupOrderItem, CommerceError } from "@/lib/commerce";

export const runtime = "nodejs";

const AddGroupItemSchema = z.object({
  added_by: z.string().min(1).max(40),
  dish_id: z.string().min(1),
  quantity: z.number().int().min(1).max(20).optional().default(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const raw = await req.json().catch(() => null);
  const parsed = AddGroupItemSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid item payload" }, { status: 400 });
  }
  try {
    const group = await addGroupOrderItem(code, parsed.data);
    return NextResponse.json(group, { status: 201 });
  } catch (err) {
    if (err instanceof CommerceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to add group item" }, { status: 500 });
  }
}
