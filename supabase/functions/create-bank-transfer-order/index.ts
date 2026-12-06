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

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    defaultApiKey("SUPABASE_PUBLISHABLE_KEYS") ?? Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SECRET_KEY") ??
    defaultApiKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publishableKey || !serviceKey) {
    return reply(origin, 503, { error: { code: "SERVICE_NOT_CONFIGURED" } });
  }

  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return reply(origin, 401, { error: { code: "SIGN_IN_REQUIRED" } });
  }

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

    const bankName = Deno.env.get("BANK_TRANSFER_BANK")?.trim();
    const accountHolder = Deno.env.get("BANK_TRANSFER_HOLDER")?.trim();
    const rib = Deno.env.get("BANK_TRANSFER_RIB")?.replace(/\s+/g, "").trim();
    if (!bankName || !accountHolder || !rib) {
      return reply(origin, 503, { error: { code: "PAYMENT_NOT_CONFIGURED" } });
    }

    const adminHeaders = serviceHeaders(serviceKey);
    const openUrl = base + "/rest/v1/payment_orders?select=id,order_reference,amount_mad,status,transfer_reference,created_at,paid_at&user_id=eq." +
      encodeURIComponent(user.id) + "&status=in.(awaiting_transfer,submitted,paid)&order=created_at.desc&limit=1";
    const read = await fetch(openUrl, { headers: adminHeaders });
    if (!read.ok) return reply(origin, 503, { error: { code: "ORDER_SERVICE_UNAVAILABLE" } });
    let rows = await read.json();
    if (!Array.isArray(rows)) return reply(origin, 503, { error: { code: "ORDER_SERVICE_UNAVAILABLE" } });
    let order = rows[0] as JsonObject | undefined;

    if (!order) {
      const reference = "KHOTWA-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") +
        "-" + crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
      const insert = await fetch(base + "/rest/v1/payment_orders", {
        method: "POST",
        headers: serviceHeaders(serviceKey, { Prefer: "return=representation" }),
        body: JSON.stringify({
          user_id: user.id,
          order_reference: reference,
          product_code: "application_kit_v1",
          amount_mad: 99,
          currency: "MAD",
          status: "awaiting_transfer",
        }),
      });
      if (insert.ok) {
        rows = await insert.json();
        order = Array.isArray(rows) ? rows[0] as JsonObject | undefined : undefined;
      } else if (insert.status === 409) {
        const retry = await fetch(openUrl, { headers: adminHeaders });
        if (retry.ok) {
          const retryRows = await retry.json();
          order = Array.isArray(retryRows) ? retryRows[0] as JsonObject | undefined : undefined;
        }
      }
      if (!order) return reply(origin, 503, { error: { code: "ORDER_CREATE_FAILED" } });
    }

    return reply(origin, 200, {
      order: {
        id: order.id,
        reference: order.order_reference,
        amountMad: order.amount_mad,
        status: order.status,
        transferReference: order.transfer_reference ?? null,
        createdAt: order.created_at,
        paidAt: order.paid_at ?? null,
      },
      bank: {
        name: bankName,
        accountHolder,
        rib,
        instructions: Deno.env.get("BANK_TRANSFER_INSTRUCTIONS")?.trim() ?? "",
      },
    });
  } catch {
    return reply(origin, 500, { error: { code: "ORDER_CREATE_FAILED" } });
  }
});
