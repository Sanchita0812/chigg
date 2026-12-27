import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { requireUser } from "@/lib/auth";
import { createTwiggyMcpServer } from "@/lib/mcp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Accept, Mcp-Session-Id, Last-Event-ID, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function unauthorized() {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      error: {
        code: -32001,
        message:
          "Unauthorized. Provide a valid Bearer token (get one from POST /api/eval/token or sign in).",
      },
      id: null,
    }),
    {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        ...CORS_HEADERS,
      },
    }
  );
}

async function handleMcpRequest(req: Request): Promise<Response> {
  const user = await requireUser(req);
  if (!user) return unauthorized();

  const server = createTwiggyMcpServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless mode — serverless-safe
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(req);
    return withCors(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "MCP transport error";
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        error: { code: -32603, message },
        id: null,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  } finally {
    await server.close().catch(() => undefined);
  }
}

export async function POST(req: Request) {
  return handleMcpRequest(req);
}

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (!user) return unauthorized();

  // Friendly discovery response when opened in a browser or health-checked
  const accept = req.headers.get("accept") ?? "";
  if (!accept.includes("text/event-stream")) {
    return new Response(
      JSON.stringify({
        name: "twiggy-genie-mcp",
        version: "1.0.0",
        transport: "streamable-http",
        authenticated_user: {
          id: user.id,
          diet: user.profile.diet,
          allergens: user.profile.allergens,
          city: user.profile.city,
          budget: user.profile.budget,
        },
        tools: [
          "search_restaurants",
          "get_menu",
          "add_to_cart",
          "view_cart",
          "preview_order",
          "place_order",
          "track_order",
          "cancel_order",
        ],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  }

  return handleMcpRequest(req);
}

export async function DELETE() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
