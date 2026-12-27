import { requireUser } from "@/lib/auth";
import { trackOrder } from "@/lib/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * G3: Live order tracking SSE stream pushed straight into the chat / drawer.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireUser(req);
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await context.params;

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      let lastStatus = "";
      let lastHistoryLen = -1;

      const push = async () => {
        if (closed) return;
        try {
          const order = await trackOrder(user, id);
          if (
            order.status !== lastStatus ||
            order.status_history.length !== lastHistoryLen
          ) {
            lastStatus = order.status;
            lastHistoryLen = order.status_history.length;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(order)}\n\n`)
            );
          }
          if (order.status === "DELIVERED" || order.status === "CANCELLED") {
            closed = true;
            controller.close();
          }
        } catch {
          closed = true;
          controller.close();
        }
      };

      await push();
      const interval = setInterval(() => {
        if (closed) {
          clearInterval(interval);
          return;
        }
        void push();
      }, 2500);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(interval);
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
