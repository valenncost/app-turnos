import type { Env } from "./tipos";
import { supabaseUrl } from "./publico";

export const SIN_CONFIGURAR = "Los pagos todavía no están configurados";
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/** Faltan las claves: se responde claro y no se intenta nada */
export const sinConfigurar = (env: Env) => !env.MP_ACCESS_TOKEN || !env.SUPABASE_SERVICE_ROLE_KEY;
export const noConfigurado = () => json({ error: SIN_CONFIGURAR, code: "sin_configurar" }, 503);

export async function leer(request: Request): Promise<Record<string, unknown>> {
  try { const j = await request.json(); return j && typeof j === "object" ? (j as Record<string, unknown>) : {}; } catch { return {}; }
}

/** La cuenta que hace el pedido (el token que manda la app). null si no es válido. */
export async function usuario(env: Env, request: Request): Promise<{ id: string; email: string } | null> {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  try {
    const r = await fetch(`${supabaseUrl(env)}/auth/v1/user`, { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY!, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const u = (await r.json()) as { id?: string; email?: string };
    return u.id ? { id: u.id, email: u.email ?? "" } : null;
  } catch {
    return null;
  }
}

/** Función de la base que solo puede llamar la service key (billing_context, billing_apply) */
export async function rpcServicio<T>(env: Env, fn: string, args: Record<string, unknown>): Promise<T | null> {
  const key = env.SUPABASE_SERVICE_ROLE_KEY!;
  const r = await fetch(`${supabaseUrl(env)}/rest/v1/rpc/${fn}`, {
    method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(args), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`base: ${fn} ${r.status}`);
  return (await r.json()) as T | null;
}

/** API de Mercado Pago */
export async function mp<T = Record<string, unknown>>(env: Env, metodo: "GET" | "POST" | "PUT", ruta: string, cuerpo?: unknown): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const r = await fetch(`${(env.MP_API_URL || "https://api.mercadopago.com").replace(/\/+$/, "")}${ruta}`, {
      method: metodo, headers: { authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, "content-type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo), signal: AbortSignal.timeout(10000),
    });
    let data: T | null = null;
    try { data = (await r.json()) as T; } catch {}
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/** Suscripción de Mercado Pago (preapproval), lo que nos importa */
export type Preapproval = {
  id: string; status: "pending" | "authorized" | "paused" | "cancelled" | string; external_reference?: string; payer_email?: string;
  init_point?: string; next_payment_date?: string; message?: string;
};
export type Contexto = {
  error?: string; subscription: string; business: string; email: string; status: string; estado: string; provider: string | null;
  external_id: string | null; trial_ends_at: string; current_period_end: string | null; plan: { id: string; name: string; price: number };
};

/** Valida la firma de la notificación (x-signature) con la clave secreta del webhook */
export async function firmaOk(request: Request, secreto: string, dataId: string) {
  const partes = Object.fromEntries((request.headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=") as [string, string]));
  const ts = partes.ts, v1 = partes.v1;
  if (!ts || !v1) return false;
  // Mercado Pago firma con el id en minúsculas
  const texto = `id:${dataId.toLowerCase()};request-id:${request.headers.get("x-request-id") ?? ""};ts:${ts};`;
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = new Uint8Array(await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(texto)));
  const hex = [...firma].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== v1.length) return false;
  let dif = 0;
  for (let i = 0; i < hex.length; i++) dif |= hex.charCodeAt(i) ^ v1.charCodeAt(i);
  return dif === 0;
}
