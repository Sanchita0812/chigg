import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, toPublicUser } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { getCityCoords } from "@/lib/eta";
import { normalizeAllergenList } from "@/lib/guardrails";
import { DietSchema } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UpdateProfileSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  diet: DietSchema.optional(),
  allergens: z.array(z.string()).optional(),
  city: z.string().min(1).optional(),
  address: z.string().min(3).max(200).optional(),
  budget: z.number().positive().max(50000).optional(),
});

export async function PATCH(req: Request) {
  const user = await requireUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const raw = await req.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile update", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await mutateDb((db) => {
    const target = db.users.find((u) => u.id === user.id);
    if (!target) return null;
    if (parsed.data.name) target.name = parsed.data.name.trim();
    if (parsed.data.diet) target.profile.diet = parsed.data.diet;
    if (parsed.data.allergens) {
      target.profile.allergens = normalizeAllergenList(parsed.data.allergens);
    }
    if (parsed.data.city) {
      target.profile.city = parsed.data.city;
      const coords = getCityCoords(parsed.data.city);
      target.profile.lat = coords.lat;
      target.profile.lng = coords.lng;
    }
    if (parsed.data.address) target.profile.address = parsed.data.address.trim();
    if (typeof parsed.data.budget === "number") {
      target.profile.budget = parsed.data.budget;
    }
    return target;
  });

  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ user: toPublicUser(updated) });
}
