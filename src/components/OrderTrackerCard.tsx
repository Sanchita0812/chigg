"use client";

import React, { useEffect, useState } from "react";
import { XCircle, FastForward, Check } from "lucide-react";
import { ORDER_LIFECYCLE, type OrderRecord } from "@/lib/types";

interface OrderTrackerCardProps {
  initialOrder: OrderRecord;
  token: string;
  onOrderUpdated?: (order: OrderRecord) => void;
  compact?: boolean;
}

const STAGE_LABEL: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "On the way",
  DELIVERED: "Delivered",
};

export default function OrderTrackerCard({
  initialOrder,
  token,
  onOrderUpdated,
  compact,
}: OrderTrackerCardProps) {
  const [order, setOrder] = useState<OrderRecord>(initialOrder);
  const [busy, setBusy] = useState(false);

  // G3: Live order tracking via Server-Sent Events (SSE)
  useEffect(() => {
    if (order.status === "DELIVERED" || order.status === "CANCELLED") return;
    const ctrl = new AbortController();
    let active = true;

    const connect = async () => {
      try {
        const res = await fetch(`/api/orders/${order.id}/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (active) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() ?? "";
          for (const chunk of chunks) {
            const line = chunk.trim();
            if (!line.startsWith("data:")) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const updated = JSON.parse(jsonStr) as OrderRecord;
              setOrder(updated);
              onOrderUpdated?.(updated);
            } catch {
              // ignore malformed event
            }
          }
        }
      } catch {
        // aborted on unmount
      }
    };

    void connect();
    return () => {
      active = false;
      ctrl.abort();
    };
  }, [order.id, order.status, token, onOrderUpdated]);

  const advance = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/advance`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const updated = (await res.json()) as OrderRecord;
        setOrder(updated);
        onOrderUpdated?.(updated);
      }
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: "Cancelled by user from tracker" }),
      });
      if (res.ok) {
        const updated = (await res.json()) as OrderRecord;
        setOrder(updated);
        onOrderUpdated?.(updated);
      }
    } finally {
      setBusy(false);
    }
  };

  const isCancelled = order.status === "CANCELLED";
  const currentIdx = ORDER_LIFECYCLE.indexOf(order.status);
  const canCancel =
    !isCancelled &&
    order.status !== "OUT_FOR_DELIVERY" &&
    order.status !== "DELIVERED";

  return (
    <div
      className={`rounded-xl border bg-white ${
        isCancelled ? "border-red-200" : "border-[#E5E0D8]"
      } ${compact ? "p-3.5" : "p-5"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-[#8A837B]">
              {order.id}
            </span>
            <span className="text-[#DED9D0]">·</span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                isCancelled
                  ? "text-red-600"
                  : order.status === "DELIVERED"
                  ? "text-emerald-700"
                  : "text-[#E84E1B]"
              }`}
            >
              {!isCancelled && order.status !== "DELIVERED" && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#E84E1B] animate-pulse-soft" />
              )}
              {STAGE_LABEL[order.status] ?? order.status}
            </span>
          </div>
          <h4 className="font-semibold text-sm text-[#141414] mt-1">
            {order.restaurant_name}
          </h4>
          <p className="text-xs text-[#6B6560] mt-0.5">
            {order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="text-sm font-semibold text-[#141414] tabular-nums">
            ₹{order.total}
          </div>
          {!isCancelled && order.status !== "DELIVERED" && (
            <div className="text-[11px] text-[#6B6560] tabular-nums">
              {order.eta_minutes} min ETA
            </div>
          )}
        </div>
      </div>

      {isCancelled ? (
        <div className="mt-3 flex items-center gap-2 p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Order cancelled.
        </div>
      ) : (
        <div className="mt-4">
          <div className="grid grid-cols-5 gap-1.5">
            {ORDER_LIFECYCLE.map((stage, i) => {
              const done = i <= currentIdx;
              return (
                <div key={stage} className="space-y-1.5">
                  <div
                    className={`h-1 rounded-full transition-all duration-500 ${
                      done ? "bg-[#E84E1B]" : "bg-[#EAE6DF]"
                    }`}
                  />
                  <div
                    className={`text-[10px] flex items-center gap-1 ${
                      done ? "text-[#141414] font-medium" : "text-[#9A938B]"
                    }`}
                  >
                    {i < currentIdx && <Check className="w-2.5 h-2.5 text-[#E84E1B]" />}
                    {STAGE_LABEL[stage]}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!isCancelled && order.status !== "DELIVERED" && (
        <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[#EFECE6]">
          <button
            type="button"
            disabled={busy}
            onClick={advance}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6B6560] hover:text-[#141414] transition cursor-pointer"
          >
            <FastForward className="w-3 h-3" />
            Advance status
          </button>
          {canCancel && (
            <button
              type="button"
              disabled={busy}
              onClick={cancel}
              className="text-[11px] font-medium text-red-600 hover:underline cursor-pointer"
            >
              Cancel order
            </button>
          )}
        </div>
      )}
    </div>
  );
}
