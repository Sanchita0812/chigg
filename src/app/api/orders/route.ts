import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  CommerceError,
  listOrders,
  placeOrder,
  previewOrder,
} from "@/lib/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const orders = await listOrders(user);
  return NextResponse.json({ orders });
}

const OrderActionSchema = z.object({
  action: z.enum(["preview", "place"]).default("preview"),
  confirmation_id: z.string().optional(),
  confirm_high_value: z.boolean().optional(),
  delivery_address: z.string().optional(),
  notes: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = await req.json().catch(() => ({}));
  const parsed = OrderActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order request" }, { status: 400 });
  }

  try {
    if (parsed.data.action === "preview") {
      const preview = await previewOrder(user, {
        delivery_address: parsed.data.delivery_address,
      });
      return NextResponse.json(preview);
    }
    const order = await placeOrder(user, {
      confirmation_id: parsed.data.confirmation_id,
      confirm_high_value: parsed.data.confirm_high_value,
      notes: parsed.data.notes,
    });
    return NextResponse.json(order, { status: 201 });
  } catch (err) {
    if (err instanceof CommerceError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Order error" }, { status: 500 });
  }
}
