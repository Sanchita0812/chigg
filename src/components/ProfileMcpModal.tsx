"use client";

import React, { useState } from "react";
import { X, ShieldCheck, Terminal, Copy, Check, KeyRound } from "lucide-react";
import { ALLERGENS, CITIES, type Diet, type PublicUser } from "@/lib/types";

interface ProfileMcpModalProps {
  user: PublicUser;
  token: string;
  onClose: () => void;
  onUserUpdated: (user: PublicUser) => void;
}

export default function ProfileMcpModal({
  user,
  token,
  onClose,
  onUserUpdated,
}: ProfileMcpModalProps) {
  const [tab, setTab] = useState<"profile" | "mcp">("profile");
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(user.profile.city);
  const [address, setAddress] = useState(user.profile.address);
  const [diet, setDiet] = useState<Diet>(user.profile.diet);
  const [allergens, setAllergens] = useState<string[]>(user.profile.allergens);
  const [budget, setBudget] = useState(user.profile.budget);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [evalToken, setEvalToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const mcpUrl = `${origin}/mcp`;

  const copy = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const saveProfile = async () => {
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          city,
          address,
          diet,
          allergens,
          budget: Number(budget) || 500,
        }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onUserUpdated(data.user);
        setSavedMsg("Profile guardrails updated!");
      }
    } finally {
      setSaving(false);
    }
  };

  const mintEvalToken = async () => {
    const res = await fetch("/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diet, allergens, city, budget: Number(budget) || 500 }),
    });
    const data = await res.json();
    if (res.ok && data.token) setEvalToken(data.token);
  };

  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        "twiggy-genie": {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${evalToken || token}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-[#EAE4DC] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("profile")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                tab === "profile"
                  ? "bg-[#1C1917] text-white"
                  : "text-stone-500 hover:bg-stone-100"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Profile & Guardrails
            </button>
            <button
              type="button"
              onClick={() => setTab("mcp")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                tab === "mcp"
                  ? "bg-[#1C1917] text-white"
                  : "text-stone-500 hover:bg-stone-100"
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              MCP Console
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {tab === "profile" ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-stone-500 block mb-1">
                    Name
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#EAE4DC]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-stone-500 block mb-1">
                    City
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#EAE4DC]"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-stone-500 block mb-1">
                  Delivery Address
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#EAE4DC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-stone-500 block mb-1">
                    Strict Diet Rule
                  </label>
                  <select
                    value={diet}
                    onChange={(e) => setDiet(e.target.value as Diet)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#EAE4DC]"
                  >
                    <option value="veg">Vegetarian</option>
                    <option value="jain">Jain (Strict)</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="nonveg">Non-veg</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-stone-500 block mb-1">
                    Default Budget (₹)
                  </label>
                  <input
                    type="number"
                    min={100}
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#EAE4DC]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-stone-500 block mb-2">
                  Blocked Allergens (enforced server-side)
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALLERGENS.map((a) => {
                    const active = allergens.includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => toggleAllergen(a)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-stone-50 text-stone-600 border-[#EAE4DC]"
                        }`}
                      >
                        {a.replace("_", " ")}
                      </button>
                    );
                  })}
                </div>
              </div>

              {savedMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                  {savedMsg}
                </div>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={saveProfile}
                className="w-full py-2.5 rounded-xl bg-[#FC5C2E] hover:bg-[#E84D20] text-white text-sm font-semibold cursor-pointer"
              >
                {saving ? "Saving..." : "Save Guardrail Settings"}
              </button>
            </>
          ) : (
            <>
              <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DC]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Remote Streamable HTTP Endpoint
                </div>
                <div className="flex items-center justify-between mt-1 gap-2">
                  <code className="font-mono text-xs font-semibold text-[#1C1917] break-all">
                    {mcpUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => copy(mcpUrl, "url")}
                    className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 cursor-pointer shrink-0"
                  >
                    {copiedKey === "url" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#1C1917]">
                    Mint fresh isolated eval token
                  </div>
                  <div className="text-[11px] text-stone-500">
                    Calls <code>POST /api/eval/token</code> with your current profile.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={mintEvalToken}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1C1917] text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Generate
                </button>
              </div>

              {evalToken && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                  <code className="font-mono text-[11px] text-emerald-800 break-all">
                    {evalToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => copy(evalToken, "tok")}
                    className="text-emerald-700 hover:bg-emerald-100 p-1.5 rounded-lg cursor-pointer shrink-0"
                  >
                    {copiedKey === "tok" ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Claude Desktop / Cursor / MCP Inspector config
                  </span>
                  <button
                    type="button"
                    onClick={() => copy(claudeConfig, "cfg")}
                    className="text-[11px] font-semibold text-[#FC5C2E] cursor-pointer"
                  >
                    {copiedKey === "cfg" ? "Copied!" : "Copy JSON"}
                  </button>
                </div>
                <pre className="p-3.5 rounded-2xl bg-[#1C1917] text-stone-100 font-mono text-[11px] overflow-x-auto leading-relaxed">
                  {claudeConfig}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
