"use client";

import React, { useState } from "react";
import { ArrowRight, Loader2, Check, Shield } from "lucide-react";
import { ALLERGENS, CITIES, type Diet, type PublicUser } from "@/lib/types";

interface AuthScreenProps {
  onAuthenticated: (user: PublicUser, token: string) => void;
}

const DEMO_PERSONAS = [
  {
    name: "Aarav Mehta",
    email: "aarav@twiggy.app",
    meta: "Bengaluru · Veg · No peanut",
  },
  {
    name: "Meera Shah",
    email: "meera@twiggy.app",
    meta: "Mumbai · Jain · No gluten",
  },
  {
    name: "Rohan Kapoor",
    email: "rohan@twiggy.app",
    meta: "Delhi · Non-veg · No shellfish",
  },
];

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("aarav@twiggy.app");
  const [password, setPassword] = useState("twiggy123");
  const [name, setName] = useState("");
  const [city, setCity] = useState<string>("Bengaluru");
  const [diet, setDiet] = useState<Diet>("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(500);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const loginWith = async (targetEmail: string, targetPassword: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      await loginWith(email, password);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          name,
          city,
          diet,
          allergens,
          budget: Number(budget) || 500,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Signup failed");
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4F0] flex flex-col lg:flex-row">
      {/* Left Editorial Column */}
      <div className="lg:w-[48%] p-8 lg:p-14 flex flex-col justify-between bg-[#141414] text-[#F6F4F0] subtle-grid border-r border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-[#E84E1B] flex items-center justify-center font-extrabold text-sm text-white tracking-tight">
            T
          </div>
          <span className="text-[15px] font-semibold tracking-tight">
            twiggy
          </span>
          <span className="text-[11px] font-mono text-neutral-500 ml-1">
            genie / mcp
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-md space-y-6">
          <h1 className="text-3xl lg:text-[42px] font-semibold tracking-tight leading-[1.12] text-white">
            Food ordering for the assistants you already use.
          </h1>
          <p className="text-[15px] text-neutral-400 leading-relaxed">
            Browse 120 kitchens and 3,000 dishes across Bengaluru, Mumbai, Delhi,
            Hyderabad, Pune, and Chennai. Every cart and order checks your diet,
            allergens, and budget in server code before anything is placed.
          </p>

          {/* Clean Realistic Sample Receipt */}
          <div className="rounded-xl bg-[#1E1E1E] border border-neutral-800 p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between text-neutral-400 pb-2.5 border-b border-neutral-800">
              <span className="font-medium text-neutral-200">
                Sweet Corner 85 · Indiranagar
              </span>
              <span className="font-mono text-[11px]">~25 min</span>
            </div>
            <div className="space-y-1.5 text-neutral-300">
              <div className="flex justify-between">
                <span>1× Mysore Masala Dosa</span>
                <span className="tabular-nums font-medium">₹272</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Delivery & GST</span>
                <span className="tabular-nums">₹53</span>
              </div>
            </div>
            <div className="pt-2.5 border-t border-neutral-800 flex items-center justify-between">
              <span className="text-emerald-400 inline-flex items-center gap-1.5 text-[11px] font-medium">
                <Check className="w-3.5 h-3.5" />
                Veg · Peanut-free verified
              </span>
              <span className="tabular-nums font-semibold text-white">₹325</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <Shield className="w-3.5 h-3.5 text-neutral-400" />
          <span>Explicit preview confirmation required before every order.</span>
        </div>
      </div>

      {/* Right Sign-in Column */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-[380px]">
          <div className="mb-7">
            <h2 className="text-xl font-semibold tracking-tight text-[#141414]">
              {mode === "login" ? "Sign in to Twiggy" : "Create an account"}
            </h2>
            <p className="text-sm text-[#6B6560] mt-1">
              {mode === "login"
                ? "Pick a demo profile or use your email."
                : "Your dietary rules apply across chat, web, and MCP."}
            </p>
          </div>

          {/* Demo Accounts — Clean Hairline List */}
          <div className="mb-6 rounded-xl border border-[#E5E0D8] bg-white divide-y divide-[#EFECE6] overflow-hidden">
            {DEMO_PERSONAS.map((p) => (
              <button
                key={p.email}
                type="button"
                disabled={loading}
                onClick={() => loginWith(p.email, "twiggy123")}
                className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-[#FAF9F7] transition text-left group cursor-pointer"
              >
                <div>
                  <div className="text-[13px] font-medium text-[#141414]">
                    {p.name}
                  </div>
                  <div className="text-[11px] text-[#6B6560]">{p.meta}</div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-neutral-300 group-hover:text-[#E84E1B] transition" />
              </button>
            ))}
          </div>

          <div className="relative my-5 flex items-center justify-center">
            <div className="w-full border-t border-[#E5E0D8]" />
            <span className="absolute bg-[#F6F4F0] px-2.5 text-[11px] text-[#8A837B]">
              or email
            </span>
          </div>

          {/* Underline Tabs */}
          <div className="flex gap-5 border-b border-[#E5E0D8] mb-4">
            {(["login", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`pb-2 text-xs font-medium border-b-2 -mb-[1px] transition cursor-pointer ${
                  mode === m
                    ? "border-[#141414] text-[#141414]"
                    : "border-transparent text-[#8A837B] hover:text-[#141414]"
                }`}
              >
                {m === "login" ? "Log in" : "Sign up"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "signup" && (
              <input
                type="text"
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0] focus:outline-none focus:border-[#141414]"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0] focus:outline-none focus:border-[#141414]"
            />
            <input
              type="password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0] focus:outline-none focus:border-[#141414]"
            />

            {mode === "signup" && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0] focus:outline-none focus:border-[#141414]"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={diet}
                    onChange={(e) => setDiet(e.target.value as Diet)}
                    className="px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0] focus:outline-none focus:border-[#141414]"
                  >
                    <option value="veg">Vegetarian</option>
                    <option value="jain">Jain</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="nonveg">Non-veg</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#6B6560] block mb-1.5">
                    Allergens to exclude
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGENS.map((a) => {
                      const active = allergens.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                            active
                              ? "bg-[#141414] text-white border-[#141414]"
                              : "bg-white text-[#57534E] border-[#DED9D0] hover:border-[#141414]"
                          }`}
                        >
                          {a.replace("_", " ")}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#6B6560] block mb-1">
                    Default budget (₹)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={20000}
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white border border-[#DED9D0] focus:outline-none focus:border-[#141414] tabular-nums"
                  />
                </div>
              </>
            )}

            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#E84E1B] hover:bg-[#D14315] text-white font-medium text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "login" ? "Continue" : "Create account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
