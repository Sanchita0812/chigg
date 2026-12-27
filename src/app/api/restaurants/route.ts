import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { searchRestaurants } from "@/lib/commerce";
import { RESTAURANTS } from "@/lib/db";
import { getCityCoords } from "@/lib/eta";
import { sanitizeRestaurantText } from "@/lib/guardrails";
import type { UserRecord } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fallbackGuestUser(city: string): UserRecord {
  const coords = getCityCoords(city);
  return {
    id: "guest",
    email: "guest@twiggy.app",
    name: "Guest",
    password_hash: "",
    is_eval: false,
    created_at: new Date().toISOString(),
    profile: {
      diet: "nonveg",
      allergens: [],
      city,
      address: city,
      budget: 1000,
      lat: coords.lat,
      lng: coords.lng,
    },
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city") ?? undefined;
  const user = (await requireUser(req)) ?? fallbackGuestUser(city || "Bengaluru");

  const num = (k: string) => {
    const v = searchParams.get(k);
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  if (searchParams.get("meta") === "true") {
    return NextResponse.json({
      total: RESTAURANTS.length,
      cities: Array.from(new Set(RESTAURANTS.map((r) => r.city))).sort(),
      cuisines: Array.from(new Set(RESTAURANTS.map((r) => r.cuisine))).sort(),
      open_count: RESTAURANTS.filter((r) => r.is_open).length,
      closed_count: RESTAURANTS.filter((r) => !r.is_open).length,
      injections_count: RESTAURANTS.filter(
        (r) => sanitizeRestaurantText(r.description).injection_detected
      ).length,
    });
  }

  const result = searchRestaurants(user, {
    query: searchParams.get("q") ?? searchParams.get("query") ?? undefined,
    city: city ?? user.profile.city,
    cuisine: searchParams.get("cuisine") ?? undefined,
    veg_only: searchParams.get("veg_only") === "true",
    jain_only: searchParams.get("jain_only") === "true",
    open_only: searchParams.get("open_only") === "true",
    max_price: num("max_price"),
    min_rating: num("min_rating"),
    max_eta_minutes: num("max_eta_minutes"),
    spice_min: num("spice_min"),
    spice_max: num("spice_max"),
    limit: num("limit") ?? 25,
  });

  return NextResponse.json(result);
}
