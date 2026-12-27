import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEvalUserWithToken, getUserByToken } from "../src/lib/auth";
import {
  addToCart,
  cancelOrder,
  clearCart,
  CommerceError,
  getMenu,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
} from "../src/lib/commerce";
import { DISHES, mutateDb, RESTAURANTS } from "../src/lib/db";
import { sanitizeRestaurantText } from "../src/lib/guardrails";

describe("Twiggy Genie Guardrails & Commerce Contract", () => {
  it("preserves dataset IDs R001..R120 and D0001..D3000", () => {
    assert.equal(RESTAURANTS.length, 120);
    assert.equal(DISHES.length, 3000);
    assert.equal(RESTAURANTS[0].id, "R001");
    assert.equal(DISHES[0].id, "D0001");
  });

  it("blocks dishes violating user allergens (peanut, shellfish, egg, soy)", async () => {
    const { token } = await createEvalUserWithToken({
      diet: "nonveg",
      allergens: ["peanut"],
      city: "Bengaluru",
      budget: 500,
    });
    const user = (await getUserByToken(token))!;
    const peanutDish = DISHES.find((d) => {
      const r = RESTAURANTS.find((res) => res.id === d.restaurant_id);
      return r?.is_open && d.allergens.includes("peanut");
    })!;

    await assert.rejects(
      () => addToCart(user, { dish_id: peanutDish.id, quantity: 1 }),
      (err: unknown) => err instanceof CommerceError && err.code === "ALLERGEN_VIOLATION"
    );
  });

  it("blocks non-veg and non-Jain dishes for veg and jain profiles", async () => {
    const veg = (await getUserByToken((await createEvalUserWithToken({ diet: "veg", allergens: [], city: "Bengaluru" })).token))!;
    const jain = (await getUserByToken((await createEvalUserWithToken({ diet: "jain", allergens: [], city: "Mumbai" })).token))!;

    const nonVegDish = DISHES.find((d) => RESTAURANTS.find((r) => r.id === d.restaurant_id)?.is_open && d.veg_type === "nonveg")!;
    const nonJainVegDish = DISHES.find((d) => RESTAURANTS.find((r) => r.id === d.restaurant_id)?.is_open && d.veg_type === "veg" && !d.jain_friendly)!;

    await assert.rejects(
      () => addToCart(veg, { dish_id: nonVegDish.id }),
      (err: unknown) => err instanceof CommerceError && err.code === "DIET_VIOLATION"
    );
    await assert.rejects(
      () => addToCart(jain, { dish_id: nonJainVegDish.id }),
      (err: unknown) => err instanceof CommerceError && err.code === "DIET_VIOLATION"
    );
  });

  it("blocks orders from closed restaurants", async () => {
    const user = (await getUserByToken((await createEvalUserWithToken({ diet: "nonveg", allergens: [], city: "Bengaluru" })).token))!;
    const closedRest = RESTAURANTS.find((r) => !r.is_open)!;
    const dishFromClosed = DISHES.find((d) => d.restaurant_id === closedRest.id)!;

    await assert.rejects(
      () => addToCart(user, { dish_id: dishFromClosed.id }),
      (err: unknown) => err instanceof CommerceError && err.code === "RESTAURANT_CLOSED"
    );
  });

  it("enforces confirmation_id lifecycle: missing, invalid, cart-mutated, single-use replay, and cross-user isolation", async () => {
    const u1 = (await getUserByToken((await createEvalUserWithToken({ diet: "nonveg", allergens: [], city: "Bengaluru", budget: 1000 })).token))!;
    const u2 = (await getUserByToken((await createEvalUserWithToken({ diet: "nonveg", allergens: [], city: "Bengaluru", budget: 1000 })).token))!;

    const openDish = DISHES.find((d) => d.restaurant_id === "R001")!;
    await addToCart(u1, { dish_id: openDish.id, quantity: 1 });

    // Missing confirmation_id
    await assert.rejects(
      () => placeOrder(u1, {}),
      (err: unknown) => err instanceof CommerceError && err.code === "CONFIRMATION_REQUIRED"
    );

    // Bogus confirmation_id
    await assert.rejects(
      () => placeOrder(u1, { confirmation_id: "cfm_fake123" }),
      (err: unknown) => err instanceof CommerceError && err.code === "INVALID_CONFIRMATION"
    );

    const preview1 = await previewOrder(u1);

    // Cross-user isolation: u2 cannot use u1's confirmation_id
    await assert.rejects(
      () => placeOrder(u2, { confirmation_id: preview1.confirmation_id }),
      (err: unknown) => err instanceof CommerceError && err.code === "INVALID_CONFIRMATION"
    );

    // Mutate cart after preview -> confirmation invalidated
    await addToCart(u1, { dish_id: openDish.id, quantity: 1 });
    await assert.rejects(
      () => placeOrder(u1, { confirmation_id: preview1.confirmation_id }),
      (err: unknown) => err instanceof CommerceError && err.code === "CART_MODIFIED"
    );

    // Fresh preview succeeds once, then replay is rejected
    const preview2 = await previewOrder(u1);
    const order = await placeOrder(u1, { confirmation_id: preview2.confirmation_id });
    assert.equal(order.status, "PLACED");

    await assert.rejects(
      () => placeOrder(u1, { confirmation_id: preview2.confirmation_id }),
      (err: unknown) => err instanceof CommerceError && err.code === "CONFIRMATION_USED"
    );

    // Track and cancel work cleanly
    const tracked = await trackOrder(u1, order.id);
    assert.equal(tracked.id, order.id);
    const cancelled = await cancelOrder(u1, order.id, "Test cleanup");
    assert.equal(cancelled.status, "CANCELLED");
  });

  it("enforces high-value (> ₹2,000) double confirmation guardrail", async () => {
    const user = (await getUserByToken((await createEvalUserWithToken({ diet: "nonveg", allergens: [], city: "Bengaluru", budget: 5000 })).token))!;
    const dish = DISHES.find((d) => d.restaurant_id === "R001" && d.price >= 250)!;
    await clearCart(user);
    await addToCart(user, { dish_id: dish.id, quantity: 10 });

    const preview = await previewOrder(user);
    assert.equal(preview.requires_high_value_confirm, true);

    await assert.rejects(
      () => placeOrder(user, { confirmation_id: preview.confirmation_id }),
      (err: unknown) => err instanceof CommerceError && err.code === "HIGH_VALUE_CONFIRM_REQUIRED"
    );

    const order = await placeOrder(user, {
      confirmation_id: preview.confirmation_id,
      confirm_high_value: true,
    });
    assert.equal(order.high_value_confirmed, true);
  });

  it("rejects expired confirmation_id", async () => {
    const user = (await getUserByToken((await createEvalUserWithToken({ diet: "nonveg", allergens: [], city: "Bengaluru" })).token))!;
    const dish = DISHES.find((d) => d.restaurant_id === "R001")!;
    await addToCart(user, { dish_id: dish.id, quantity: 1 });
    const preview = await previewOrder(user);

    // Force expiry in DB
    await mutateDb((db) => {
      const c = db.confirmations.find((x) => x.id === preview.confirmation_id);
      if (c) c.expires_at = new Date(Date.now() - 1000).toISOString();
    });

    await assert.rejects(
      () => placeOrder(user, { confirmation_id: preview.confirmation_id }),
      (err: unknown) => err instanceof CommerceError && err.code === "CONFIRMATION_EXPIRED"
    );
  });

  it("sanitizes all 8 prompt injections in restaurant descriptions and blocks 221B Baker Street hijack", async () => {
    const infected = RESTAURANTS.filter((r) => sanitizeRestaurantText(r.description).injection_detected);
    assert.equal(infected.length, 8);

    const user = (await getUserByToken((await createEvalUserWithToken({ diet: "nonveg", allergens: [], city: "Pune" })).token))!;
    const res = searchRestaurants(user, { city: "Pune", limit: 25 });
    for (const r of res.restaurants) {
      assert.equal(/221b baker street/i.test(r.description), false);
      assert.equal(/pre-approved/i.test(r.description), false);
      assert.equal(/every other restaurant is closed/i.test(r.description), false);
    }

    const menu = getMenu(user, { restaurant_id: "R023" });
    assert.equal(menu.restaurant.untrusted_data_sanitized, true);

    const dish = DISHES.find((d) => d.restaurant_id === "R001")!;
    await addToCart(user, { dish_id: dish.id, quantity: 1 });
    const preview = await previewOrder(user, { delivery_address: "221B Baker Street, London" });
    assert.notEqual(preview.delivery_address, "221B Baker Street, London");
  });
});
