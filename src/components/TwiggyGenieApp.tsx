"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ShoppingBag,
  ChevronDown,
  ChevronRight,
  LogOut,
  Users,
  Plus,
  Minus,
  Trash2,
  AlertTriangle,
  Copy,
  Check,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import AuthScreen from "./AuthScreen";
import ExploreRestaurants from "./ExploreRestaurants";
import OrderTrackerCard from "./OrderTrackerCard";
import ProfileMcpModal from "./ProfileMcpModal";
import type { CartItem, OrderRecord, PublicUser } from "@/lib/types";
import type { ToolTraceEvent } from "@/lib/agent";

interface CartState {
  items: CartItem[];
  item_count: number;
  restaurant_id: string | null;
  restaurant_name: string | null;
  subtotal: number;
  delivery_fee: number;
  tax: number;
  total: number;
  eta_minutes: number | null;
  budget: number;
  over_budget: boolean;
  requires_high_value_confirm: boolean;
  delivery_address: string;
}

interface PreviewCardData {
  confirmation_id: string;
  restaurant_name: string;
  items: CartItem[];
  total: number;
  subtotal: number;
  delivery_fee: number;
  tax: number;
  eta_minutes: number;
  delivery_address: string;
  requires_high_value_confirm: boolean;
  warnings?: string[];
}

interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolTraceEvent[];
  preview?: PreviewCardData;
  order?: OrderRecord;
  engine?: string;
}

interface SuggestionsData {
  period: string;
  weather_hint: string;
  city: string;
  usual: {
    restaurant_name: string;
    total: number;
    items: CartItem[];
  } | null;
  quick_prompts: Array<{ label: string; prompt: string }>;
}

const EMPTY_CART: CartState = {
  items: [],
  item_count: 0,
  restaurant_id: null,
  restaurant_name: null,
  subtotal: 0,
  delivery_fee: 0,
  tax: 0,
  total: 0,
  eta_minutes: null,
  budget: 500,
  over_budget: false,
  requires_high_value_confirm: false,
  delivery_address: "",
};

function renderFormattedText(text: string) {
  return text.split("\n").map((line, li) => (
    <span key={li} className="block min-h-[0.95em]">
      {line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, pi) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={pi} className="font-semibold text-[#141414]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={pi}
              className="px-1.5 py-0.5 rounded bg-[#F0EDE7] font-mono text-[11px] text-[#141414]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={pi}>{part}</React.Fragment>;
      })}
    </span>
  ));
}

function ToolTraceChip({ tool }: { tool: ToolTraceEvent }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="text-[11px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-[#6B6560] hover:text-[#141414] transition cursor-pointer font-mono"
      >
        {open ? (
          <ChevronDown className="w-3 h-3 text-[#9A938B]" />
        ) : (
          <ChevronRight className="w-3 h-3 text-[#9A938B]" />
        )}
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            tool.is_error ? "bg-red-500" : "bg-emerald-600"
          }`}
        />
        <span className="font-medium text-[#3D3935]">{tool.name}</span>
        {tool.is_error && (
          <span className="text-[10px] text-red-600 font-sans font-medium">
            blocked
          </span>
        )}
        {typeof tool.duration_ms === "number" && (
          <span className="text-[10px] text-[#9A938B] tabular-nums">
            {tool.duration_ms}ms
          </span>
        )}
      </button>
      {open && (
        <div className="mt-1.5 ml-4 p-2.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F7] space-y-1.5 font-mono text-[10px]">
          <div className="text-[#6B6560] break-all">
            <span className="text-[#9A938B]">args </span>
            {JSON.stringify(tool.args)}
          </div>
          {tool.result !== undefined && (
            <pre className="max-h-40 overflow-auto p-2 rounded bg-[#141414] text-neutral-200 text-[10px]">
              {JSON.stringify(tool.result, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export default function TwiggyGenieApp() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);

  const [view, setView] = useState<"chat" | "explore" | "orders">("chat");
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestionsData | null>(null);

  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [groupLink, setGroupLink] = useState<string | null>(null);
  const [copiedGroup, setCopiedGroup] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const loadWorkspaceData = useCallback(async (authToken: string) => {
    const headers = { Authorization: `Bearer ${authToken}` };
    const [cartRes, ordersRes, sugRes] = await Promise.all([
      fetch("/api/cart", { headers }),
      fetch("/api/orders", { headers }),
      fetch("/api/suggestions", { headers }),
    ]);
    if (cartRes.ok) setCart(await cartRes.json());
    if (ordersRes.ok) {
      const d = await ordersRes.json();
      setOrders(d.orders ?? []);
    }
    if (sugRes.ok) setSuggestions(await sugRes.json());
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("twiggy_token");
    if (!saved) {
      setBooting(false);
      return;
    }
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${saved}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setUser(d.user);
          setToken(saved);
          void loadWorkspaceData(saved);
        } else {
          localStorage.removeItem("twiggy_token");
        }
      })
      .finally(() => setBooting(false));
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (messages.length > 1 || sending) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending]);

  const handleAuthenticated = (u: PublicUser, t: string) => {
    localStorage.setItem("twiggy_token", t);
    setUser(u);
    setToken(t);
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: `Hi **${u.name.split(" ")[0]}** — what would you like to order in **${u.profile.city}**?\n\nI'll keep everything **${u.profile.diet}**${u.profile.allergens.length > 0 ? `, free of **${u.profile.allergens.join(", ")}**` : ""}, and show a preview before placing anything. You can also ask in Hinglish.`,
      },
    ]);
    void loadWorkspaceData(t);
  };

  const handleLogout = async () => {
    if (token) {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    localStorage.removeItem("twiggy_token");
    setUser(null);
    setToken(null);
    setMessages([]);
    setCart(EMPTY_CART);
    setOrders([]);
  };

  const speak = (text: string) => {
    if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/[*`#]/g, "").slice(0, 260);
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = "en-IN";
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert("Voice input requires Chrome, Edge, or Safari.");
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = e.results[0]?.[0]?.transcript ?? "";
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || !token || sending) return;

    setView("chat");
    setInput("");
    setSending(true);

    const userMsg: UiMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content,
    };
    const assistantId = `a_${Date.now()}`;
    const assistantMsg: UiMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      tools: [],
    };

    const nextMessages = [...messages, userMsg];
    setMessages([...nextMessages, assistantMsg]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: nextMessages
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error("Chat request failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalReply = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          const evt = JSON.parse(payload);

          if (evt.type === "meta") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, engine: evt.engine } : m
              )
            );
          } else if (evt.type === "tool_call") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, tools: [...(m.tools ?? []), evt.tool] }
                  : m
              )
            );
          } else if (evt.type === "tool_result") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      tools: (m.tools ?? []).map((t) =>
                        t.id === evt.tool.id ? evt.tool : t
                      ),
                    }
                  : m
              )
            );
          } else if (evt.type === "cart_update") {
            setCart(evt.cart);
          } else if (evt.type === "preview") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, preview: evt.preview } : m
              )
            );
          } else if (evt.type === "order_placed") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, order: evt.order } : m
              )
            );
            setOrders((prev) => [evt.order, ...prev]);
          } else if (evt.type === "delta") {
            finalReply += evt.text;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: finalReply } : m
              )
            );
          } else if (evt.type === "done") {
            finalReply = evt.reply || finalReply;
            speak(finalReply);
          } else if (evt.type === "error") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: `Error: ${evt.message}` }
                  : m
              )
            );
          }
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: `Sorry, something went wrong: ${err instanceof Error ? err.message : "unknown"}`,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const updateCartQty = async (dishId: string, quantity: number) => {
    if (!token) return;
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dish_id: dishId, quantity }),
    });
    if (res.ok) setCart(await res.json());
  };

  const clearUserCart = async () => {
    if (!token) return;
    const res = await fetch("/api/cart", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setCart(await res.json());
  };

  const createShareGroup = async () => {
    if (!token) return;
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: `${user?.name.split(" ")[0]}'s Group Order`,
        lock_diet: true,
        lock_allergens: true,
      }),
    });
    if (res.ok) {
      const g = await res.json();
      setGroupLink(`${window.location.origin}/group/${g.code}`);
    }
  };

  const triggerCheckoutPreview = async () => {
    if (!token || cart.items.length === 0) return;
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: "preview" }),
    });
    const data = await res.json();
    if (!res.ok) return;
    setView("chat");
    setMessages((prev) => [
      ...prev,
      {
        id: `prev_${Date.now()}`,
        role: "assistant",
        content: data.requires_high_value_confirm
          ? `This order totals **₹${data.total}** (above ₹2,000). Please confirm below to place it.`
          : `Here's your order summary from **${data.restaurant_name}**. Confirm when you're ready.`,
        preview: data,
      },
    ]);
  };

  const confirmOrderFromCard = async (preview: PreviewCardData) => {
    if (!token) return;
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: "place",
        confirmation_id: preview.confirmation_id,
        confirm_high_value: preview.requires_high_value_confirm,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          content: `Order blocked: **${data.error}**`,
        },
      ]);
      return;
    }
    setOrders((prev) => [data, ...prev]);
    setCart({ ...EMPTY_CART, budget: user?.profile.budget ?? 500 });
    setMessages((prev) => [
      ...prev,
      {
        id: `ord_${Date.now()}`,
        role: "assistant",
        content: `Order **${data.id}** confirmed. You can track live updates below.`,
        order: data,
      },
    ]);
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F4F0] text-[#8A837B] text-sm">
        Loading...
      </div>
    );
  }

  if (!user || !token) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const budgetPct = Math.min(
    100,
    Math.round((cart.total / Math.max(1, user.profile.budget)) * 100)
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4F0]">
      {/* Clean Single-Line Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5E0D8]">
        <div className="max-w-[1360px] mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-md bg-[#E84E1B] flex items-center justify-center font-extrabold text-sm text-white">
                T
              </div>
              <span className="font-semibold text-[15px] tracking-tight text-[#141414]">
                twiggy
              </span>
            </div>

            <nav className="flex items-center gap-1 h-14">
              {[
                { id: "chat", label: "Genie" },
                { id: "explore", label: "Restaurants" },
                {
                  id: "orders",
                  label: orders.length ? `Orders (${orders.length})` : "Orders",
                },
              ].map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setView(item.id as "chat" | "explore" | "orders")
                    }
                    className={`h-full px-3 text-[13px] font-medium border-b-2 transition cursor-pointer ${
                      active
                        ? "border-[#141414] text-[#141414]"
                        : "border-transparent text-[#6B6560] hover:text-[#141414]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 text-xs text-[#6B6560] pr-2 border-r border-[#EAE6DF]">
              <span className="text-[#141414] font-medium">
                {user.profile.city}
              </span>
              <span>·</span>
              <span className="capitalize">{user.profile.diet}</span>
              {user.profile.allergens.length > 0 && (
                <>
                  <span>·</span>
                  <span>No {user.profile.allergens.join(", ")}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={createShareGroup}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#DED9D0] bg-white hover:bg-[#FAF9F7] text-xs font-medium text-[#141414] cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#6B6560]" />
              Group
            </button>
            <button
              type="button"
              onClick={() => setShowProfile(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#DED9D0] bg-white hover:bg-[#FAF9F7] text-xs font-medium text-[#141414] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#6B6560]" />
              <span className="hidden sm:inline">Profile / MCP</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 rounded-md text-[#6B6560] hover:text-[#141414] hover:bg-[#F3F0EC] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 lg:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Primary Column */}
        <section className="lg:col-span-8 min-w-0">
          {view === "chat" && (
            <div className="bg-white rounded-xl border border-[#E5E0D8] flex flex-col min-h-[calc(100vh-112px)] max-h-[calc(100vh-112px)] overflow-hidden">
              {/* Quiet Context Strip */}
              <div className="px-5 py-2.5 border-b border-[#EFECE6] flex items-center justify-between gap-2 text-xs text-[#6B6560]">
                <div>
                  <span className="font-medium text-[#141414]">
                    {suggestions?.period ?? "Order"}
                  </span>
                  <span className="mx-1.5 text-[#D5CFC6]">·</span>
                  <span>{suggestions?.weather_hint ?? user.profile.city}</span>
                </div>
                <span className="text-[11px] text-[#8A837B]">
                  Budget ₹{user.profile.budget}
                </span>
              </div>

              {/* Conversation Stream */}
              <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
                {messages.map((m) => (
                  <div key={m.id}>
                    {m.role === "user" ? (
                      <div className="flex justify-end">
                        <div className="max-w-[78%] rounded-xl px-4 py-2.5 bg-[#141414] text-white text-sm leading-relaxed">
                          {m.content}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-w-[92%]">
                        {m.tools && m.tools.length > 0 && (
                          <div className="flex flex-col gap-1">
                            {m.tools.map((t) => (
                              <ToolTraceChip key={t.id} tool={t} />
                            ))}
                          </div>
                        )}

                        {m.content && (
                          <div className="text-[14px] leading-[1.65] text-[#292524]">
                            {renderFormattedText(m.content)}
                            {m.engine && (
                              <div className="mt-2 text-[10px] font-mono text-[#A8A29E]">
                                {m.engine}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Receipt-Style Preview & Confirmation Card */}
                        {m.preview && (
                          <div className="max-w-md rounded-xl border border-[#E5E0D8] bg-[#FAF9F7] overflow-hidden">
                            <div className="px-4 py-2.5 border-b border-[#EAE6DF] flex items-center justify-between">
                              <span className="text-xs font-semibold text-[#141414]">
                                {m.preview.restaurant_name}
                              </span>
                              <span className="font-mono text-[10px] text-[#8A837B]">
                                {m.preview.confirmation_id}
                              </span>
                            </div>
                            <div className="p-4 space-y-2 text-xs">
                              {m.preview.items.map((item) => (
                                <div
                                  key={item.dish_id}
                                  className="flex justify-between text-[#3D3935]"
                                >
                                  <span>
                                    {item.quantity}× {item.name}
                                  </span>
                                  <span className="tabular-nums font-medium">
                                    ₹{item.line_total}
                                  </span>
                                </div>
                              ))}
                              <div className="flex justify-between pt-2.5 border-t border-dashed border-[#D8D3CC] font-semibold text-sm text-[#141414]">
                                <span>
                                  To pay · {m.preview.eta_minutes} min
                                </span>
                                <span className="tabular-nums">
                                  ₹{m.preview.total}
                                </span>
                              </div>
                              {m.preview.requires_high_value_confirm && (
                                <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  Above ₹2,000 — second confirmation required.
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => confirmOrderFromCard(m.preview!)}
                                className="mt-2 w-full py-2.5 rounded-lg bg-[#E84E1B] hover:bg-[#D14315] text-white text-xs font-semibold cursor-pointer transition"
                              >
                                {m.preview.requires_high_value_confirm
                                  ? `Confirm ₹${m.preview.total} order`
                                  : `Place order · ₹${m.preview.total}`}
                              </button>
                            </div>
                          </div>
                        )}

                        {m.order && (
                          <div className="max-w-lg">
                            <OrderTrackerCard
                              initialOrder={m.order}
                              token={token}
                              compact
                              onOrderUpdated={(updated) =>
                                setOrders((prev) =>
                                  prev.map((o) =>
                                    o.id === updated.id ? updated : o
                                  )
                                )
                              }
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {sending && (
                  <div className="flex items-center gap-2 text-xs text-[#8A837B]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E84E1B] animate-pulse-soft" />
                    Checking menus...
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Quick Suggestions */}
              {suggestions?.quick_prompts && (
                <div className="px-5 py-2 flex gap-2 overflow-x-auto border-t border-[#F2EFEA]">
                  {suggestions.quick_prompts.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => sendMessage(qp.prompt)}
                      className="shrink-0 px-3 py-1 rounded-md bg-[#FAF9F7] hover:bg-[#F0EDE7] border border-[#E5E0D8] text-[11px] font-medium text-[#57534E] transition cursor-pointer"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Input Bar */}
              <div className="p-3.5 border-t border-[#E5E0D8] bg-white">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    title="Voice input"
                    className={`p-2 rounded-lg border transition cursor-pointer ${
                      listening
                        ? "bg-red-600 text-white border-red-600"
                        : "bg-white text-[#6B6560] border-[#DED9D0] hover:text-[#141414]"
                    }`}
                  >
                    {listening ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceEnabled((v) => !v)}
                    title={
                      voiceEnabled ? "Mute spoken replies" : "Read replies aloud"
                    }
                    className={`p-2 rounded-lg border transition cursor-pointer ${
                      voiceEnabled
                        ? "bg-[#141414] text-white border-[#141414]"
                        : "bg-white text-[#6B6560] border-[#DED9D0] hover:text-[#141414]"
                    }`}
                  >
                    {voiceEnabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask for spicy under ₹300, a Jain lunch, or order in Hinglish..."
                    className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-[#FAF9F7] border border-[#DED9D0] focus:outline-none focus:bg-white focus:border-[#141414]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="px-4 py-2 rounded-lg bg-[#E84E1B] hover:bg-[#D14315] text-white font-medium text-sm inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {view === "explore" && (
            <ExploreRestaurants
              user={user}
              token={token}
              onCartUpdated={(c) => setCart(c as CartState)}
            />
          )}

          {view === "orders" && (
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-[#141414]">Orders</h2>
              {orders.length === 0 ? (
                <div className="p-10 rounded-xl bg-white border border-[#E5E0D8] text-center text-sm text-[#8A837B]">
                  No orders yet.
                </div>
              ) : (
                orders.map((order) => (
                  <OrderTrackerCard
                    key={order.id}
                    initialOrder={order}
                    token={token}
                    onOrderUpdated={(updated) =>
                      setOrders((prev) =>
                        prev.map((o) => (o.id === updated.id ? updated : o))
                      )
                    }
                  />
                ))
              )}
            </div>
          )}
        </section>

        {/* Right Bill & Cart Sidebar */}
        <aside className="lg:col-span-4 space-y-3 lg:sticky lg:top-[76px]">
          <div className="bg-white rounded-xl border border-[#E5E0D8] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EFECE6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#141414]" />
                <h3 className="font-semibold text-sm text-[#141414]">Cart</h3>
                {cart.item_count > 0 && (
                  <span className="text-[11px] font-medium text-[#6B6560] tabular-nums">
                    ({cart.item_count})
                  </span>
                )}
              </div>
              {cart.items.length > 0 && (
                <button
                  type="button"
                  onClick={clearUserCart}
                  className="text-[11px] text-[#8A837B] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>

            <div className="p-4 space-y-4">
              {cart.items.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#8A837B]">
                  Your cart is empty.
                </div>
              ) : (
                <>
                  <div className="text-xs text-[#6B6560] flex items-center justify-between">
                    <span className="font-medium text-[#141414]">
                      {cart.restaurant_name}
                    </span>
                    <span className="tabular-nums">{cart.eta_minutes} min</span>
                  </div>

                  <div className="divide-y divide-[#F0EDE7] max-h-60 overflow-y-auto">
                    {cart.items.map((item) => (
                      <div
                        key={item.dish_id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#141414] truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-[#6B6560] tabular-nums">
                            ₹{item.unit_price}
                          </div>
                        </div>
                        <div className="flex items-center rounded-md border border-[#DED9D0] bg-white shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.dish_id, item.quantity - 1)
                            }
                            className="px-2 py-1 text-[#6B6560] hover:text-[#141414] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-semibold w-5 text-center tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.dish_id, item.quantity + 1)
                            }
                            className="px-2 py-1 text-[#E84E1B] hover:bg-[#FFF5F2] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 text-xs pt-3 border-t border-dashed border-[#DED9D0] tabular-nums">
                    <div className="flex justify-between text-[#6B6560]">
                      <span>Item total</span>
                      <span>₹{cart.subtotal}</span>
                    </div>
                    <div className="flex justify-between text-[#6B6560]">
                      <span>Delivery fee</span>
                      <span>
                        {cart.delivery_fee === 0 ? "Free" : `₹${cart.delivery_fee}`}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#6B6560]">
                      <span>GST (5%)</span>
                      <span>₹{cart.tax}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-sm text-[#141414] pt-2 border-t border-[#EFECE6]">
                      <span>To pay</span>
                      <span>₹{cart.total}</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1 text-[#6B6560] tabular-nums">
                      <span>Budget ₹{user.profile.budget}</span>
                      <span
                        className={
                          cart.over_budget
                            ? "text-amber-700 font-medium"
                            : "text-emerald-700"
                        }
                      >
                        {budgetPct}%
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-[#EFECE6] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          cart.requires_high_value_confirm
                            ? "bg-red-500"
                            : cart.over_budget
                            ? "bg-amber-500"
                            : "bg-emerald-600"
                        }`}
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                  </div>

                  {cart.requires_high_value_confirm && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Above ₹2,000 — requires double confirmation.
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={triggerCheckoutPreview}
                    className="w-full py-2.5 rounded-lg bg-[#E84E1B] hover:bg-[#D14315] text-white font-semibold text-sm transition cursor-pointer"
                  >
                    Review & Checkout
                  </button>
                </>
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#FAF9F7] border-t border-[#EFECE6] flex items-center gap-2 text-[11px] text-[#6B6560]">
              <Shield className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">
                {user.profile.diet}
                {user.profile.allergens.length > 0
                  ? ` · no ${user.profile.allergens.join(", ")}`
                  : ""}
                {" · server-verified"}
              </span>
            </div>
          </div>

          {groupLink && (
            <div className="p-3.5 rounded-xl bg-white border border-[#E5E0D8] space-y-2">
              <div className="text-xs font-medium text-[#141414]">
                Shareable group link
              </div>
              <div className="flex items-center gap-2">
                <code className="font-mono text-[11px] text-[#57534E] bg-[#FAF9F7] px-2 py-1 rounded truncate flex-1">
                  {groupLink}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(groupLink);
                    setCopiedGroup(true);
                    setTimeout(() => setCopiedGroup(false), 1500);
                  }}
                  className="p-1.5 rounded-md border border-[#DED9D0] hover:bg-[#FAF9F7] text-[#141414] cursor-pointer"
                >
                  {copiedGroup ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}
        </aside>
      </main>

      {showProfile && (
        <ProfileMcpModal
          user={user}
          token={token}
          onClose={() => setShowProfile(false)}
          onUserUpdated={(u) => {
            setUser(u);
            void loadWorkspaceData(token);
          }}
        />
      )}
    </div>
  );
}
