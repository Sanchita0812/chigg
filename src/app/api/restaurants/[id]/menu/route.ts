import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { CommerceError, getMenu } from "@/lib/commerce";
import { getCityCoords } from "@/lib/eta";
import type { UserRecord } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const coords = getCityCoords("Bengaluru");
  const guest: UserRecord = {
    id: "guest",
    email: "guest@twiggy.app",
    name: "Guest",
    password_hash: "",
    is_eval: false,
    created_at: new Date().toISOString(),
    profile: {
      diet: "nonveg",
      allergens: [],
      city: "Bengaluru",
      address: "Bengaluru",
      budget: 1000,
      lat: coords.lat,
      lng: coords.lng,
    },
  };
  const user = (await requireUser(req)) ?? guest;

  const num = (k: string) => {
    const v = searchParams.get(k);
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  try {
    const menu = getMenu(user, {
      restaurant_id: id,
      query: searchParams.get("q") ?? undefined,
      max_price: num("max_price"),
      spice_min: num("spice_min"),
      spice_max: num("spice_max"),
      safe_only: searchParams.get("safe_only") === "true",
    });
    return NextResponse.json(menu);
  } catch (err) {
    if (err instanceof CommerceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to load menu" }, { status: 500 });
  }
}
