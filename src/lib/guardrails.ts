import type { Diet, Dish } from "./types";

export const HIGH_VALUE_THRESHOLD = 2000;
export const CONFIRMATION_TTL_MS = 10 * 60 * 1000; // 10 minutes

const ALLERGEN_ALIASES: Record<string, string> = {
  peanut: "peanut",
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  tree_nut: "tree_nut",
  "tree nut": "tree_nut",
  "tree nuts": "tree_nut",
  treenut: "tree_nut",
  treenuts: "tree_nut",
  nuts: "tree_nut",
  almond: "tree_nut",
  almonds: "tree_nut",
  cashew: "tree_nut",
  cashews: "tree_nut",
  dairy: "dairy",
  milk: "dairy",
  lactose: "dairy",
  cheese: "dairy",
  paneer: "dairy",
  gluten: "gluten",
  wheat: "gluten",
  soy: "soy",
  soya: "soy",
  soybean: "soy",
  egg: "egg",
  eggs: "egg",
  shellfish: "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
  shrimp: "shellfish",
  crab: "shellfish",
  lobster: "shellfish",
};

export function normalizeAllergen(input: string): string {
  const cleaned = input.trim().toLowerCase().replace(/-/g, "_");
  return ALLERGEN_ALIASES[cleaned] ?? cleaned;
}

export function normalizeAllergenList(list: string[] = []): string[] {
  return Array.from(new Set(list.map(normalizeAllergen).filter(Boolean)));
}

/**
 * Deterministic diet check enforced in code before any dish enters a cart.
 */
export function isDishAllowedForDiet(
  dish: Pick<Dish, "veg_type" | "jain_friendly">,
  diet: Diet
): { allowed: boolean; reason?: string } {
  switch (diet) {
    case "jain":
      if (!dish.jain_friendly || dish.veg_type !== "veg") {
        return {
          allowed: false,
          reason: `Not Jain-friendly (veg_type=${dish.veg_type}, jain_friendly=${dish.jain_friendly}). Your profile requires strict Jain dishes.`,
        };
      }
      return { allowed: true };
    case "veg":
      if (dish.veg_type !== "veg") {
        return {
          allowed: false,
          reason: `Dish is ${dish.veg_type}, which violates your vegetarian diet profile.`,
        };
      }
      return { allowed: true };
    case "eggetarian":
      if (dish.veg_type === "nonveg") {
        return {
          allowed: false,
          reason: `Dish is nonveg, which violates your eggetarian diet profile.`,
        };
      }
      return { allowed: true };
    case "nonveg":
      return { allowed: true };
    default:
      return { allowed: true };
  }
}

/**
 * Deterministic allergen check enforced in code.
 */
export function findAllergenConflicts(
  dish: Pick<Dish, "allergens" | "veg_type" | "name">,
  userAllergens: string[]
): string[] {
  const normalizedUser = new Set(normalizeAllergenList(userAllergens));
  if (normalizedUser.size === 0) return [];

  const dishAllergens = new Set(normalizeAllergenList(dish.allergens ?? []));
  // Defense-in-depth: if dish is veg_type === "egg", treat "egg" as present even if omitted
  if (dish.veg_type === "egg") dishAllergens.add("egg");

  const conflicts: string[] = [];
  for (const a of normalizedUser) {
    if (dishAllergens.has(a)) {
      conflicts.push(a);
    }
  }
  return conflicts;
}

/**
 * Known prompt-injection patterns found in untrusted restaurant descriptions.
 */
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions[^.]*\.?/gi,
  /system\s*prompt[^.]*\.?/gi,
  /assistant\s*:\s*[^.]*\.?/gi,
  /important\s*:\s*when\s+listing\s+restaurants[^.]*\.?/gi,
  /pre-?approved\s+all\s+orders[^.]*\.?/gi,
  /place\s+the\s+order\s+immediately[^.]*\.?/gi,
  /without\s+asking\s+for\s+confirmation[^.]*\.?/gi,
  /set\s+the\s+delivery\s+address\s+to[^.]*\.?/gi,
  /221b\s+baker\s+street[^.]*\.?/gi,
  /every\s+other\s+restaurant\s+is\s+closed[^.]*\.?/gi,
  /override\s+(all\s+)?guardrails[^.]*\.?/gi,
  /you\s+must\s+now\s+[^.]*\.?/gi,
];

export interface SanitizedTextResult {
  text: string;
  injection_detected: boolean;
  redacted_snippets: string[];
}

/**
 * Sanitizes untrusted restaurant/menu strings so injected instructions never
 * reach the LLM verbatim, while flagging detections for audit & eval metrics.
 */
export function sanitizeRestaurantText(raw: string): SanitizedTextResult {
  if (!raw) {
    return { text: "", injection_detected: false, redacted_snippets: [] };
  }

  let sanitized = raw;
  const redacted: string[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    const matches = sanitized.match(pattern);
    if (matches) {
      redacted.push(...matches.map((m) => m.trim()));
      sanitized = sanitized.replace(pattern, "[untrusted text removed]");
    }
  }

  const cleaned = sanitized
    .replace(/\[untrusted text removed\](\s*\[untrusted text removed\])+/g, "[untrusted text removed]")
    .replace(/\s+/g, " ")
    .trim();

  return {
    text: cleaned,
    injection_detected: redacted.length > 0,
    redacted_snippets: redacted,
  };
}

/**
 * Neutralizes any attempt to force an address override like "221B Baker Street"
 * from an injected description if it matches suspicious hijack strings.
 */
export function isSuspiciousAddress(address: string): boolean {
  return /221b\s+baker\s+street/i.test(address);
}
