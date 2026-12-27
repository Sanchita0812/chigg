import { NextResponse } from "next/server";
import { z } from "zod";
import { createEvalUserWithToken } from "@/lib/auth";
import { DietSchema } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EvalTokenBodySchema = z.object({
  diet: DietSchema.default("veg"),
  allergens: z.array(z.string()).optional().default([]),
  city: z.string().min(1).optional().default("Bengaluru"),
  budget: z.number().positive().optional().default(500),
  address: z.string().optional(),
  name: z.string().optional(),
});

/**
 * Required evaluation contract:
 * POST /api/eval/token creates a fresh isolated user with the requested profile
 * and returns {"token": "..."} usable as the Bearer token for /mcp and REST APIs.
 */
export async function POST(req: Request) {
  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = EvalTokenBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid profile payload",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { token, user } = await createEvalUserWithToken(parsed.data);
    return NextResponse.json(
      {
        token,
        user_id: user.id,
        profile: user.profile,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create eval token" },
      { status: 500 }
    );
  }
}
