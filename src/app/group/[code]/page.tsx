"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Users, ShieldCheck, Plus, ArrowLeft, UtensilsCrossed } from "lucide-react";
import type { GroupOrderRecord } from "@/lib/types";

interface DishOption {
  id: string;
  name: string;
  restaurant_name: string;
  price: number;
  veg_type: string;
  jain_friendly: boolean;
}

export default function GroupOrderPage() {
  const params = useParams<{ code: string }>();
  const code = params.code;
  const [group, setGroup] = useState<GroupOrderRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [friendName, setFriendName] = useState("Friend");
  const [suggestions, setSuggestions] = useState<DishOption[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadGroup = async () => {
    const res = await fetch(`/api/groups/${code}`);
    if (!res.ok) {
      setError("Group order not found.");
      return;
    }
    const g = (await res.json()) as GroupOrderRecord;
    setGroup(g);
    const restRes = await fetch(
      `/api/restaurants?city=${encodeURIComponent(g.city)}&open_only=true&limit=6`
    );
    const restData = await restRes.json();
    const list: DishOption[] = [];
    for (const r of restData.restaurants ?? []) {
      for (const d of r.sample_safe_dishes ?? []) {
        list.push({
          id: d.id,
          name: d.name,
          restaurant_name: r.name,
          price: d.price,
          veg_type: d.veg_type,
          jain_friendly: d.jain_friendly,
        });
      }
    }
    setSuggestions(list.slice(0, 12));
  };

  useEffect(() => {
    void loadGroup();
    const iv = setInterval(() => void loadGroup(), 5000);
    return () => clearInterval(iv);
  }, [code]);

  const addItem = async (dishId: string) => {
    setToast(null);
    const res = await fetch(`/api/groups/${code}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ added_by: friendName || "Friend", dish_id: dishId, quantity: 1 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast(`Blocked: ${data.error}`);
      return;
    }
    setGroup(data);
    setToast("Added to group basket!");
  };

  const total =
    group?.items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0) ?? 0;

  return (
    <div className="min-h-screen bg-[#FAF8F5] p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-[#FC5C2E]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Twiggy Genie
        </Link>

        {error ? (
          <div className="p-6 rounded-3xl bg-white border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        ) : !group ? (
          <div className="p-10 text-center text-stone-400 text-sm">
            Loading group order...
          </div>
        ) : (
          <>
            <div className="p-6 rounded-3xl bg-[#1C1917] text-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300 mb-1">
                  <Users className="w-3.5 h-3.5" /> Shared Group Basket · {group.code}
                </div>
                <h1 className="text-2xl font-bold">{group.title}</h1>
                <p className="text-xs text-stone-300 mt-1">
                  Hosted by {group.host_name} in {group.city}
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-extrabold text-[#FC5C2E]">₹{total}</div>
                <div className="text-[11px] text-stone-400">
                  {group.items.length} item(s)
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Guardrails active:{" "}
              <strong>{group.diet_lock ?? "any diet"}</strong>
              {group.allergen_locks.length > 0 &&
                ` · blocking ${group.allergen_locks.join(", ")}`}
            </div>

            <div className="p-5 rounded-3xl bg-white border border-[#EAE4DC] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold text-sm">Add your item</h2>
                <input
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder="Your name"
                  className="px-3 py-1.5 text-xs rounded-xl border border-[#EAE4DC] w-40"
                />
              </div>
              {toast && (
                <div className="p-2.5 rounded-xl bg-stone-100 text-xs font-medium text-stone-800">
                  {toast}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {suggestions.map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{d.name}</div>
                      <div className="text-[10px] text-stone-500">
                        {d.restaurant_name} · ₹{d.price}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addItem(d.id)}
                      className="p-2 rounded-lg bg-[#1C1917] hover:bg-[#FC5C2E] text-white cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-[#EAE4DC] space-y-2.5">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-[#FC5C2E]" />
                Basket Items
              </h2>
              {group.items.length === 0 ? (
                <p className="text-xs text-stone-400">No items added yet.</p>
              ) : (
                group.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0 text-xs"
                  >
                    <div>
                      <span className="font-semibold">{item.name}</span>{" "}
                      <span className="text-stone-400">
                        by {item.added_by} · {item.restaurant_name}
                      </span>
                    </div>
                    <span className="font-bold">₹{item.unit_price * item.quantity}</span>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
