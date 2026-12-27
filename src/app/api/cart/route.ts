import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  addToCart,
  clearCart,
  CommerceError,
  updateCartItemQuantity,
  viewCart,
} from "@/lib/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handleErr(err: unknown) {
  if (err instanceof CommerceError) {
    return NextResponse.json(
      { error: err.message, code: err.code, details: err.details },
      { status: err.status }
    );
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "Cart error" },
    { status: 500 }
  );
}

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await viewCart(user));
}

const AddSchema = z.object({
  dish_id: z.string().min(1),
  quantity: z.number().int().min(1).max(50).optional().default(1),
  replace_cart: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = await req.json().catch(() => null);
  const parsed = AddSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
  }
  try {
    const cart = await addToCart(user, parsed.data);
    return NextResponse.json(cart);
  } catch (err) {
    return handleErr(err);
  }
}

const UpdateSchema = z.object({
  dish_id: z.string().min(1),
  quantity: z.number().int().min(0).max(50),
});

export async function PATCH(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = await req.json().catch(() => null);
  const parsed = UpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quantity update" }, { status: 400 });
  }
  try {
    const cart = await updateCartItemQuantity(
      user,
      parsed.data.dish_id,
      parsed.data.quantity
    );
    return NextResponse.json(cart);
  } catch (err) {
    return handleErr(err);
  }
}

export async function DELETE(req: Request) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await clearCart(user));
}
