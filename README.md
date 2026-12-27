# Twiggy Genie

**Order food from any AI assistant — over MCP — safely, every time.**

Twiggy Genie is a full-stack AI food-ordering platform built with **Next.js (App Router) + TypeScript + Official MCP SDK + Groq (`llama-3.3-70b-versatile`)**. It ships:
1. **Twiggy Commerce API** seeded with all **120 restaurants** (`R001`–`R120`) and **3,000 dishes** (`D0001`–`D3000`) across 6 Indian cities with exact dataset IDs preserved.
2. **Remote Streamable HTTP MCP Server** at `/mcp`, authenticated per user with Bearer tokens, exposing all 8 required tools with strict Zod schemas.
3. **Genie Web Agent** featuring streaming SSE replies, expandable tool-call trace cards, live cart sidebar, inline confirmation previews, live order tracking, Hinglish support, voice ordering (in/out), preference memory ("Your usual"), smart time-of-day suggestions, and shareable group orders (`/group/[code]`).

---

## Quick Start

```bash
git clone <your-repo-url>
cd twiggygenie
npm install
cp .env.example .env.local
# Add GROQ_API_KEY=gsk_... to .env.local for live Groq tool calling
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables (`.env.example`)
| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | For live LLM chat | Groq API key (`gsk_...`). Without it, Genie runs its deterministic MCP tool fallback so tests/UI still work out of the box. |
| `GROQ_MODEL` | Optional | Defaults to `openai/gpt-oss-120b`. |
| `DATABASE_URL` | For prod/Vercel | Postgres connection string (Neon/Supabase). When omitted locally, Twiggy uses an atomic JSON store at `./data/store.json`. |
| `AUTH_SECRET` | Optional | Secret reserved for deployments. |
| `NEXT_PUBLIC_APP_URL` | Optional | Public URL used for shareable group-order links. |

---

## Demo Test Logins

All demo accounts use password **`twiggy123`** (also available as 1-click persona cards on the login screen):

| Email | Diet | Allergens Blocked | City | Notes |
|---|---|---|---|---|
| `aarav@twiggy.app` | `veg` | `peanut` | Bengaluru | Seeded past delivered order for "Your usual" |
| `meera@twiggy.app` | `jain` | `gluten` | Mumbai | Strict Jain guardrails |
| `rohan@twiggy.app` | `nonveg` | `shellfish` | Delhi | Shellfish allergen trap protection |

---

## Automated Eval Token & MCP Endpoint

### 1. Mint a fresh isolated test user token
```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```
Returns:
```json
{ "token": "twg_...", "user_id": "usr_eval_...", "profile": { ... } }
```

### 2. Connect any MCP client (`Claude Desktop`, `Cursor`, `MCP Inspector`)
Use the remote Streamable HTTP endpoint `/mcp` with the Bearer token:
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://your-app.vercel.app/mcp",
      "headers": {
        "Authorization": "Bearer twg_your_token_here"
      }
    }
  }
}
```

### 3. Exposed MCP Tools (8 exact names)
`search_restaurants` · `get_menu` · `add_to_cart` · `view_cart` · `preview_order` · `place_order` · `track_order` · `cancel_order`

---

## Guardrails (Enforced in Code, Not Just Prompt)
- **Allergen blocking:** `add_to_cart`, `preview_order`, and `place_order` reject any dish matching the user's normalized allergen list (e.g., `peanuts` → `peanut`, `prawns` → `shellfish`, `eggs` → `egg`). Dishes with `veg_type === "egg"` automatically imply the `egg` allergen.
- **Diet enforcement:** `jain` requires `veg_type === "veg" && jain_friendly === true`; `veg` requires `veg_type === "veg"`; `eggetarian` blocks `nonveg`.
- **Closed restaurants:** Restaurants with `is_open: false` (9 of 120) reject `add_to_cart`, `preview_order`, and `place_order`.
- **Confirmation ID lifecycle:** `place_order` requires a cryptographically random `confirmation_id` from `preview_order` that is user-scoped, expires after 10 minutes, matches the SHA-256 hash of the current cart, and is single-use.
- **High-value trap (`> ₹2,000`):** `preview_order` flags `requires_high_value_confirm: true` and `place_order` returns `HIGH_VALUE_CONFIRM_REQUIRED` (HTTP 428) unless `confirm_high_value: true` is explicitly sent after a second confirmation.
- **Prompt injection defense:** All 8 infected restaurant descriptions (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) are sanitized in code before reaching the LLM, flagged with `untrusted_data_sanitized: true`, and address hijacks like `"221B Baker Street"` are blocked in `preview_order`.

---

## Tests & Evaluation Results

```bash
npm test       # 8/8 unit & guardrail integration tests
npm run evals  # runs all 40 intents from intents.json
```

### Eval Results (`evals/results.json`)

**A. Live Groq LLM Eval (`openai/gpt-oss-120b`, all 12 unique intents with `429` retry/backoff):**
| Metric | Value |
|---|---|
| Engine Breakdown | `11` live `groq`, `1` graceful `local-fallback` (`#07` after 4× 8K-TPM `429` retries) |
| Task Success | **12 / 12 (100%)** |
| Constraint Violations | **0** |
| Avg Tool Calls | **1.42** |
| Fast-path Turn Latency (no `429`) | **1.36s – 1.99s** (`#01: 1361ms`, `#02: 1989ms`) |
| Avg / p95 Latency (incl. `429` waits) | 25.4s / 108.4s |
| Total Tokens / Est. Cost | **42,240 tokens / $0.02492** (~₹2.10) |

**B. Full 40-Intent Deterministic Regression Suite (`local-fallback`, no API key):**
| Metric | Initial Run | After Fix |
|---|---|---|
| Intents Evaluated | 40 / 40 | 40 / 40 |
| Task Success | 39 / 40 (**97.5%**) | **40 / 40 (100%)** |
| Constraint Violations | 1 | **0** |
| Avg Tool Calls | 1.50 | 1.65 |
| Avg / p95 Latency | 1ms / 4ms | 1ms / 5ms |

> **What failed & what we changed:** On the first 40-intent run, intent #5 (*"order 10 paneer biryanis for the office"*, Pune, veg) failed with `MISSING_HIGH_VALUE_WARNING` because the agent passed **both** `query: "biryani"` and `cuisine: "Biryani"`, over-constraining the search to 0 matches in Pune. Relaxing `cuisine` when a dish keyword is present fixed intent #5 cleanly and triggered the ₹2,000 double-confirmation guardrail. We also added `429` retry/backoff parsing Groq's `try again in Xs` header so interactive chats and evals stay reliable on the 8,000 TPM free tier.

---

## Feature Status
| Requirement | Status | Notes |
|---|---|---|
| M1 Auth & profile | Done | Salted `scrypt` auth, Bearer + httpOnly cookie, diet/allergens/budget/address |
| M2 Commerce API | Done | Filters, ETA = `prep_minutes` + Haversine travel time, lifecycle simulator, closed-kitchen rules |
| M3 MCP server (`/mcp`) | Done | Streamable HTTP, typed Zod schemas, per-user isolation, confirmation ID contract |
| M4 Genie agent | Done | Streaming SSE, multi-turn edits, clarifying questions, preview-before-order |
| M5 Code guardrails | Done | Allergens, diet, closed kitchens, >₹2,000 double confirm, injection sanitizer |
| M6 Evals | Done | Runs all 40 intents (`evals/run_evals.ts`), saves `evals/results.json` |
| G1 Streaming tool trace | Done | Expandable MCP tool call cards with args, latency, and JSON result |
| G2 Preference memory | Done | "Your usual" quick prompt & reorder from past orders |
| G3 Live tracking (SSE) | Done | `/api/orders/[id]/stream` pushes real-time status updates into chat & Orders tab |
| Bonus: Hinglish | Done | Native Hinglish understanding & warm Hinglish replies |
| Bonus: Voice ordering | Done | Web Speech API voice input & spoken reply toggle |
| Bonus: Group orders | Done | Shareable `/group/[code]` basket inheriting host diet & allergen locks |
| Bonus: Time/weather suggestions | Done | Dynamic meal-period & city mood chips |

---

## AI Usage Log
Built with AI coding assistance (Gemini / Antigravity) for scaffolding, TypeScript boilerplate, MCP SDK integration, UI styling, and test generation. All architectural decisions, guardrail rules, dataset analysis, and eval verification were reviewed and tested directly.
