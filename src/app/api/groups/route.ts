import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createGroupOrder } from "@/lib/commerce";

export const runtime = "nodejs";

const CreateGroupSchema = z.object({
  title: z.string().max(80).optional(),
  lock_diet: z.boolean().optional().default(true),
  lock_allergens: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = await req.json().catch(() => ({}));
  const parsed = CreateGroupSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid group payload" }, { status: 400 });
  }
  const group = await createGroupOrder(user, parsed.data);
  return NextResponse.json(group, { status: 201 });
}
