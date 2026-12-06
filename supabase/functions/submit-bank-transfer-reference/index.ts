type JsonObject = Record<string, unknown>;

const allowedOrigins = new Set(
  (Deno.env.get("ALLOWED_ORIGINS") ?? "https://houssammrah2-cell.github.io")
    .split(",").map((value) => value.trim()).filter(Boolean),
);

function headers(origin: string): Headers {
  const value = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  if (allowedOrigins.has(origin)) {
    value.set("Access-Control-Allow-Origin", origin);
    value.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
    value.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    value.set("Access-Control-Max-Age", "600");
  }
  return value;
}

function reply(origin: string, status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), { status, headers: headers(origin) });
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function defaultApiKey(name: string): string | undefined {
  try {
    const value: unknown = JSON.parse(Deno.env.get(name) ?? "{}");
    if (isObject(value) && typeof value.default === "string") return value.default;
  } catch {}
  return undefined;
}

function serviceHeaders(serviceKey: string, extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: serviceKey,
    ...(serviceKey.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + serviceKey }),
    "Content-Type": "application/json",
    ...extra,
  };
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  if (!allowedOrigins.has(origin)) return new Response("Origin not allowed.", { status: 403 });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
  if (request.method !== "POST") return reply(origin, 405, { error: { code: "METHOD_NOT_ALLOWED" } });

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 4000) return reply(origin, 413, { error: { code: "REQUEST_TOO_LARGE" } });
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    defaultApiKey("SUPABASE_PUBLISHABLE_KEYS") ?? Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SECRET_KEY") ??
    defaultApiKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publishableKey || !serviceKey) {
    return reply(origin, 503, { error: { code: "SERVICE_NOT_CONFIGURED" } });
  }

  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return reply(origin, 401, { error: { code: "SIGN_IN_REQUIRED" } });

  try {
    const base = supabaseUrl.replace(/\/+$/, "");
    const identity = await fetch(base + "/auth/v1/user", {
      headers: { apikey: publishableKey, Authorization: authorization },
    });
    if (!identity.ok) return reply(origin, 401, { error: { code: "INVALID_SESSION" } });
    const user = await identity.json();
    if (!isObject(user) || typeof user.id !== "string") {
      return reply(origin, 401, { error: { code: "INVALID_SESSION" } });
    }

    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4000) {
      return reply(origin, 413, { error: { code: "REQUEST_TOO_LARGE" } });
    }
    let value: unknown;
    try { value = JSON.parse(raw); } catch {
      return reply(origin, 400, { error: { code: "INVALID_JSON" } });
    }
    if (!isObject(value) || typeof value.orderId !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(value.orderId) ||
        typeof value.transferReference !== "string") {
      return reply(origin, 400, { error: { code: "INVALID_INPUT" } });
    }
    const transferReference = value.transferReference.trim();
    if (!/^[\p{L}\p{N} ._/#-]{4,80}$/u.test(transferReference)) {
      return reply(origin, 400, { error: { code: "INVALID_TRANSFER_REFERENCE" } });
    }

    const updated = await fetch(
      base + "/rest/v1/payment_orders?id=eq." + encodeURIComponent(value.orderId) +
        "&user_id=eq." + encodeURIComponent(user.id) + "&status=in.(awaiting_transfer,submitted)",
      {
        method: "PATCH",
        headers: serviceHeaders(serviceKey, { Prefer: "return=representation" }),
        body: JSON.stringify({
          status: "submitted",
          transfer_reference: transferReference,
          updated_at: new Date().toISOString(),
        }),
      },
    );
    if (!updated.ok) return reply(origin, 503, { error: { code: "ORDER_SERVICE_UNAVAILABLE" } });
    const rows = await updated.json();
    if (!Array.isArray(rows) || !rows[0]) {
      return reply(origin, 409, { error: { code: "ORDER_NOT_OPEN" } });
    }
    return reply(origin, 200, {
      order: {
        id: rows[0].id,
        reference: rows[0].order_reference,
        amountMad: rows[0].amount_mad,
        status: rows[0].status,
        transferReference: rows[0].transfer_reference,
        createdAt: rows[0].created_at,
      },
    });
  } catch {
    return reply(origin, 500, { error: { code: "ORDER_UPDATE_FAILED" } });
  }
});
