import type { Contexto, Env } from "./tipos";

// La misma URL y clave pública (publishable) que usa la app en el navegador: ver `.env.production`.
// Las Functions no leen ese archivo, así que van acá; se pueden pisar con variables de entorno en Cloudflare.
const SUPABASE_URL = "https://gyesqrlojyrhdukaabfh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Jijt2-pxxetEg0SZtjWfSQ_lz_rhK5N";

export const supabaseUrl = (env: Env) => (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL).replace(/\/+$/, "");
const clavePublica = (env: Env) => env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY;

/** Llama a una función pública de la base (las mismas que usa la web sin login). null si falla o tarda. */
export async function rpcPublica<T>(env: Env, fn: string, args: Record<string, unknown>, ms = 2500): Promise<T | null> {
  try {
    const key = clavePublica(env);
    const r = await fetch(`${supabaseUrl(env)}/rest/v1/rpc/${fn}`, {
      method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify(args), signal: AbortSignal.timeout(ms),
    });
    if (!r.ok) return null;
    return (await r.json()) as T | null;
  } catch {
    return null;
  }
}

/** Lo mismo, guardado unos minutos en el caché del borde para no ir a la base en cada visita */
export async function rpcConCache<T>(c: Contexto, clave: string, fn: string, args: Record<string, unknown>, segundos = 300): Promise<T | null> {
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const k = new Request(`https://cache.interno/${clave}`);
  try {
    const hit = await cache?.match(k);
    if (hit) return (await hit.json()) as T | null;
  } catch {}
  const dato = await rpcPublica<T>(c.env, fn, args);
  if (dato && cache) {
    c.waitUntil(cache.put(k, new Response(JSON.stringify(dato), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${segundos}` } })).catch(() => {}));
  }
  return dato;
}
