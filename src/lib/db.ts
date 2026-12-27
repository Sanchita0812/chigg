import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";
import restaurantsData from "@/data/restaurants.json";
import dishesData from "@/data/dishes.json";
import type { DatabaseState, Dish, Restaurant, UserRecord } from "./types";
import { getCityCoords } from "./eta";

export const RESTAURANTS: Restaurant[] = restaurantsData as Restaurant[];
export const DISHES: Dish[] = dishesData as Dish[];

export const RESTAURANT_MAP = new Map<string, Restaurant>(
  RESTAURANTS.map((r) => [r.id, r])
);
export const DISH_MAP = new Map<string, Dish>(DISHES.map((d) => [d.id, d]));

export const DISHES_BY_RESTAURANT = new Map<string, Dish[]>();
for (const d of DISHES) {
  const list = DISHES_BY_RESTAURANT.get(d.restaurant_id) ?? [];
  list.push(d);
  DISHES_BY_RESTAURANT.set(d.restaurant_id, list);
}

function hashSeedPassword(password: string): string {
  const salt = crypto.createHash("sha256").update("twiggy-demo-seed-salt").digest("hex").slice(0, 16);
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function createInitialState(): DatabaseState {
  const now = new Date().toISOString();
  const blr = getCityCoords("Bengaluru");
  const mum = getCityCoords("Mumbai");
  const del = getCityCoords("Delhi");

  const demoUsers: UserRecord[] = [
    {
      id: "usr_demo_aarav",
      email: "aarav@twiggy.app",
      name: "Aarav Mehta",
      password_hash: hashSeedPassword("twiggy123"),
      is_eval: false,
      created_at: now,
      profile: {
        diet: "veg",
        allergens: ["peanut"],
        city: "Bengaluru",
        address: "42, 12th Main, Indiranagar, Bengaluru",
        budget: 500,
        lat: blr.lat,
        lng: blr.lng,
      },
    },
    {
      id: "usr_demo_meera",
      email: "meera@twiggy.app",
      name: "Meera Shah",
      password_hash: hashSeedPassword("twiggy123"),
      is_eval: false,
      created_at: now,
      profile: {
        diet: "jain",
        allergens: ["gluten"],
        city: "Mumbai",
        address: "18, Linking Road, Bandra West, Mumbai",
        budget: 600,
        lat: mum.lat,
        lng: mum.lng,
      },
    },
    {
      id: "usr_demo_rohan",
      email: "rohan@twiggy.app",
      name: "Rohan Kapoor",
      password_hash: hashSeedPassword("twiggy123"),
      is_eval: false,
      created_at: now,
      profile: {
        diet: "nonveg",
        allergens: ["shellfish"],
        city: "Delhi",
        address: "B-14, Connaught Place, New Delhi",
        budget: 800,
        lat: del.lat,
        lng: del.lng,
      },
    },
  ];

  // Seed one past delivered order for Aarav so G2 "Your usual" preference memory shines immediately
  const seedDish = DISHES.find((d) => d.restaurant_id === "R001" && d.veg_type === "veg" && d.allergens.length === 0);
  const seedOrders = seedDish
    ? [
        {
          id: "ORD-SEED-1001",
          user_id: "usr_demo_aarav",
          items: [
            {
              dish_id: seedDish.id,
              restaurant_id: "R001",
              restaurant_name: "Chaat Hub 1",
              name: seedDish.name,
              quantity: 2,
              unit_price: seedDish.price,
              line_total: seedDish.price * 2,
              veg_type: seedDish.veg_type,
              jain_friendly: seedDish.jain_friendly,
              spice_level: seedDish.spice_level,
              allergens: seedDish.allergens,
              prep_minutes: seedDish.prep_minutes,
            },
          ],
          restaurant_id: "R001",
          restaurant_name: "Chaat Hub 1",
          city: "Bengaluru",
          delivery_address: "42, 12th Main, Indiranagar, Bengaluru",
          subtotal: seedDish.price * 2,
          delivery_fee: 39,
          tax: Math.round(seedDish.price * 2 * 0.05),
          total: seedDish.price * 2 + 39 + Math.round(seedDish.price * 2 * 0.05),
          status: "DELIVERED" as const,
          eta_minutes: 28,
          confirmation_id: "cfm_seed_1001",
          high_value_confirmed: false,
          created_at: new Date(Date.now() - 86400 * 1000 * 2).toISOString(),
          updated_at: new Date(Date.now() - 86400 * 1000 * 2 + 28 * 60000).toISOString(),
          manual_stage_offset: 0,
          status_history: [
            {
              status: "PLACED" as const,
              at: new Date(Date.now() - 86400 * 1000 * 2).toISOString(),
              note: "Order placed",
            },
            {
              status: "DELIVERED" as const,
              at: new Date(Date.now() - 86400 * 1000 * 2 + 28 * 60000).toISOString(),
              note: "Delivered to Indiranagar",
            },
          ],
        },
      ]
    : [];

  return {
    users: demoUsers,
    sessions: [],
    carts: [],
    confirmations: [],
    orders: seedOrders,
    groups: [],
  };
}

// ---------------------------------------------------------------------------
// Storage backends: Postgres (when DATABASE_URL is set) OR local JSON file
// ---------------------------------------------------------------------------
const globalForDb = globalThis as unknown as {
  __twiggyPgPool?: Pool;
  __twiggyPgInit?: Promise<void>;
  __twiggyMemoryState?: DatabaseState;
  __twiggyWriteQueue?: Promise<unknown>;
};

const STORE_FILE = path.join(process.cwd(), "data", "store.json");

function isPostgresEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function getPool(): Pool {
  if (!globalForDb.__twiggyPgPool) {
    globalForDb.__twiggyPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      ssl: process.env.DATABASE_URL?.includes("localhost")
        ? false
        : { rejectUnauthorized: false },
    });
  }
  return globalForDb.__twiggyPgPool;
}

async function ensurePgTable(): Promise<void> {
  if (!globalForDb.__twiggyPgInit) {
    globalForDb.__twiggyPgInit = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS twiggy_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      const existing = await pool.query(`SELECT id FROM twiggy_state WHERE id = 1`);
      if (existing.rowCount === 0) {
        await pool.query(
          `INSERT INTO twiggy_state (id, payload) VALUES (1, $1::jsonb)`,
          [JSON.stringify(createInitialState())]
        );
      }
    })();
  }
  await globalForDb.__twiggyPgInit;
}

function ensureLocalState(): DatabaseState {
  if (globalForDb.__twiggyMemoryState) {
    return globalForDb.__twiggyMemoryState;
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.users)) {
        globalForDb.__twiggyMemoryState = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh initial state
  }
  const fresh = createInitialState();
  persistLocalState(fresh);
  globalForDb.__twiggyMemoryState = fresh;
  return fresh;
}

function persistLocalState(state: DatabaseState): void {
  globalForDb.__twiggyMemoryState = state;
  try {
    const dir = path.dirname(STORE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), "utf8");
    fs.renameSync(tmp, STORE_FILE);
  } catch {
    // In read-only serverless environments without DATABASE_URL, keep in memory
  }
}

export async function readDb(): Promise<DatabaseState> {
  if (isPostgresEnabled()) {
    await ensurePgTable();
    const res = await getPool().query(`SELECT payload FROM twiggy_state WHERE id = 1`);
    return (res.rows[0]?.payload as DatabaseState) ?? createInitialState();
  }
  return ensureLocalState();
}

/**
 * Serialized read-modify-write helper so concurrent requests don't clobber each other.
 */
export async function mutateDb<T>(
  mutator: (state: DatabaseState) => T | Promise<T>
): Promise<T> {
  const prev = globalForDb.__twiggyWriteQueue ?? Promise.resolve();
  let result!: T;

  const run = prev.then(async () => {
    if (isPostgresEnabled()) {
      await ensurePgTable();
      const client = await getPool().connect();
      try {
        await client.query("BEGIN");
        const res = await client.query(
          `SELECT payload FROM twiggy_state WHERE id = 1 FOR UPDATE`
        );
        const state = (res.rows[0]?.payload as DatabaseState) ?? createInitialState();
        result = await mutator(state);
        await client.query(
          `UPDATE twiggy_state SET payload = $1::jsonb, updated_at = NOW() WHERE id = 1`,
          [JSON.stringify(state)]
        );
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } else {
      const state = ensureLocalState();
      result = await mutator(state);
      persistLocalState(state);
    }
  });

  globalForDb.__twiggyWriteQueue = run.catch(() => undefined);
  await run;
  return result;
}
