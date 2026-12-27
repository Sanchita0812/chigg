"use client";

import React, { useEffect, useState } from "react";
import { Search, Star, ArrowLeft, Plus } from "lucide-react";
import { CITIES, type PublicUser } from "@/lib/types";

interface ExploreRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  untrusted_data_sanitized?: boolean;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  eta_minutes: number;
  starting_price: number | null;
  safe_dishes_count: number;
}

interface MenuDish {
  id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  eta_minutes: number;
  rating: number;
  safe_for_user: boolean;
  blocked_reasons: string[];
}

interface ExploreRestaurantsProps {
  user: PublicUser;
  token: string;
  onCartUpdated: (cart: unknown) => void;
}

const CUISINES = [
  "All",
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Desserts",
  "Seafood",
];

function VegMark({ type }: { type: "veg" | "egg" | "nonveg" }) {
  const border =
    type === "veg"
      ? "border-emerald-700"
      : type === "egg"
      ? "border-amber-600"
      : "border-red-700";
  const dot =
    type === "veg"
      ? "bg-emerald-700"
      : type === "egg"
      ? "bg-amber-600"
      : "bg-red-700";
  return (
    <span
      className={`w-3 h-3 rounded-[2px] border inline-flex items-center justify-center shrink-0 ${border}`}
      title={type}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
    </span>
  );
}

export default function ExploreRestaurants({
  user,
  token,
  onCartUpdated,
}: ExploreRestaurantsProps) {
  const [city, setCity] = useState(user.profile.city);
  const [cuisine, setCuisine] = useState("All");
  const [query, setQuery] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [restaurants, setRestaurants] = useState<ExploreRestaurant[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuData, setMenuData] = useState<{
    restaurant: ExploreRestaurant;
    dishes: MenuDish[];
  } | null>(null);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({ city, limit: "25" });
    if (cuisine !== "All") params.set("cuisine", cuisine);
    if (query.trim()) params.set("q", query.trim());
    if (openOnly) params.set("open_only", "true");

    fetch(`/api/restaurants?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setRestaurants(d.restaurants ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city, cuisine, query, openOnly, token]);

  const openMenu = async (id: string) => {
    setSelectedId(id);
    setMenuError(null);
    setMenuData(null);
    const res = await fetch(`/api/restaurants/${id}/menu`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setMenuError(data.error || "Failed to load menu");
    } else {
      setMenuData(data);
    }
  };

  const addDish = async (dish: MenuDish) => {
    setToast(null);
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dish_id: dish.id, quantity: 1 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ msg: data.error || "Blocked by guardrail", error: true });
      return;
    }
    onCartUpdated(data);
    setToast({ msg: `Added ${dish.name}` });
    setTimeout(() => setToast(null), 2200);
  };

  if (selectedId) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6560] hover:text-[#141414] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All restaurants
        </button>

        {toast && (
          <div
            className={`px-3.5 py-2.5 rounded-lg text-xs font-medium border ${
              toast.error
                ? "bg-red-50 border-red-200 text-red-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {toast.msg}
          </div>
        )}

        {menuError ? (
          <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm">
            {menuError}
          </div>
        ) : !menuData ? (
          <div className="text-sm text-[#8A837B] py-12 text-center">
            Loading menu...
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E5E0D8] overflow-hidden">
            <div className="p-5 border-b border-[#EFECE6]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-semibold text-[#141414]">
                      {menuData.restaurant.name}
                    </h2>
                    <span className="font-mono text-[11px] text-[#8A837B]">
                      {menuData.restaurant.id}
                    </span>
                    {!menuData.restaurant.is_open && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                        Closed
                      </span>
                    )}
                    {menuData.restaurant.untrusted_data_sanitized && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                        Description sanitized
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6B6560] mt-1">
                    {menuData.restaurant.cuisine} · {menuData.restaurant.city} ·{" "}
                    {menuData.restaurant.open_hours}
                  </p>
                  <p className="text-xs text-[#6B6560] mt-2 max-w-2xl">
                    {menuData.restaurant.description}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#141414] text-white text-xs font-medium tabular-nums">
                  <Star className="w-3 h-3 fill-white" />
                  {menuData.restaurant.rating}
                </div>
              </div>
            </div>

            <div className="divide-y divide-[#EFECE6]">
              {menuData.dishes.map((dish) => (
                <div
                  key={dish.id}
                  className={`px-5 py-3.5 flex items-start justify-between gap-4 ${
                    dish.safe_for_user ? "bg-white" : "bg-[#FAF9F7]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <VegMark type={dish.veg_type} />
                      <span className="text-sm font-medium text-[#141414]">
                        {dish.name}
                      </span>
                      {dish.jain_friendly && (
                        <span className="text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                          Jain
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-[#6B6560] tabular-nums">
                      <span className="font-semibold text-[#141414]">
                        ₹{dish.price}
                      </span>
                      <span>·</span>
                      <span>{dish.eta_minutes} min</span>
                      {dish.spice_level > 0 && (
                        <>
                          <span>·</span>
                          <span>Spice {dish.spice_level}/5</span>
                        </>
                      )}
                      {dish.allergens.length > 0 && (
                        <>
                          <span>·</span>
                          <span>Contains {dish.allergens.join(", ")}</span>
                        </>
                      )}
                    </div>
                    {!dish.safe_for_user && (
                      <p className="mt-1 text-[11px] text-red-600">
                        {dish.blocked_reasons.join(" · ")}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => addDish(dish)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 border transition cursor-pointer ${
                      dish.safe_for_user && menuData.restaurant.is_open
                        ? "border-[#DED9D0] bg-white text-[#E84E1B] hover:border-[#E84E1B] hover:bg-[#FFF5F2]"
                        : "border-[#E5E0D8] bg-[#F3F0EC] text-[#8A837B] hover:text-red-600"
                    }`}
                  >
                    <Plus className="w-3 h-3" />
                    {dish.safe_for_user ? "Add" : "Test block"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#8A837B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants or dishes..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0] focus:outline-none focus:border-[#141414]"
          />
        </div>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0]"
        >
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={cuisine}
          onChange={(e) => setCuisine(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0]"
        >
          {CUISINES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setOpenOnly((v) => !v)}
          className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer transition ${
            openOnly
              ? "bg-[#141414] text-white border-[#141414]"
              : "bg-white text-[#57534E] border-[#DED9D0]"
          }`}
        >
          Open now
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#8A837B]">
          Loading restaurants in {city}...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {restaurants.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => openMenu(r.id)}
              className="text-left p-4 rounded-xl bg-white border border-[#E5E0D8] hover:border-[#141414]/40 transition cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-sm text-[#141414]">
                      {r.name}
                    </span>
                    {!r.is_open && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-red-50 text-red-700">
                        Closed
                      </span>
                    )}
                    {r.untrusted_data_sanitized && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-800">
                        Sanitized
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6B6560] mt-0.5">
                    {r.cuisine} · {r.id}
                  </p>
                </div>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-medium tabular-nums shrink-0">
                  <Star className="w-2.5 h-2.5 fill-white" />
                  {r.rating}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#6B6560] pt-2.5 border-t border-[#F0EDE7] tabular-nums">
                <span>{r.eta_minutes} min</span>
                <span>{r.safe_dishes_count} safe dishes</span>
                {r.starting_price && (
                  <span className="font-medium text-[#141414]">
                    From ₹{r.starting_price}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
