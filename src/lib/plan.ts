import { supabase } from "./supabase";

/* ---------- Planes y suscripción (migración 0005) ---------- */
export type Plan = {
  id: string; name: string; price: number; max_professionals: number | null; max_sites: number | null;
  description: string | null; features: string[]; sort: number; active: boolean;
};
/** Cómo está de verdad la suscripción (lo calcula la base) */
export type Estado = "prueba" | "activo" | "en_mora" | "baja" | "vencido" | "suspendido";
export type Suscripcion = {
  /** negocio que tiene la suscripción (la sede principal, si es una marca con varias) */
  business_id: string; principal: string | null;
  status: "trial" | "active" | "past_due" | "canceled" | "suspended"; estado: Estado; can_operate: boolean;
  plan: Plan | null; trial_ends_at: string; current_period_end: string | null;
  provider: "mercadopago" | "manual" | null; payer: string | null; canceled_at: string | null;
  is_owner: boolean; usage: { professionals: number; sites: number }; plans: Plan[];
};
export const DIAS_PRUEBA = 15;

export const ESTADO_PLAN: Record<Estado, { nombre: string; clase: string; punto: string }> = {
  prueba: { nombre: "En prueba", clase: "bg-cielo-suave text-cielo", punto: "bg-cielo" },
  activo: { nombre: "Activo", clase: "bg-ok-suave text-ok", punto: "bg-ok" },
  en_mora: { nombre: "Pago pendiente", clase: "bg-alerta-suave text-alerta", punto: "bg-acento" },
  baja: { nombre: "De baja", clase: "bg-hueso-2 text-tinta-2", punto: "bg-gris" },
  vencido: { nombre: "Vencido", clase: "bg-mal-suave text-mal", punto: "bg-mal" },
  suspendido: { nombre: "Suspendido", clase: "bg-mal-suave text-mal", punto: "bg-mal" },
};

/** Días que faltan para esa fecha (0 si ya pasó) */
export const diasHasta = (iso: string | null | undefined) => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000)) : 0);
export const enDias = (n: number) => (n <= 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`);
export const fechaLarga = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" });
export const precio = (n: number) => "$" + Math.round(Number(n)).toLocaleString("es-AR");

/** Hasta cuándo tiene acceso (fin de la prueba o del período pago) */
export function finDe(s: Suscripcion) {
  if (s.estado === "prueba") return s.trial_ends_at;
  return s.current_period_end ?? (s.provider ? null : s.trial_ends_at);
}

/** "1 persona", "Hasta 3 personas", "Equipo sin límite" */
export const equipoDe = (p: Plan) => (p.max_professionals == null ? "Equipo sin límite" : p.max_professionals === 1 ? "1 persona" : `Hasta ${p.max_professionals} personas`);

/** Por qué ese plan no le alcanza a este negocio (o null si alcanza) */
export function noAlcanza(p: Plan, uso: Suscripcion["usage"]) {
  if (p.max_sites != null && uso.sites > p.max_sites) return `Tenés ${uso.sites} sedes`;
  if (p.max_professionals != null && uso.professionals > p.max_professionals) return `Tenés ${uso.professionals} personas activas`;
  return null;
}

/** El cartel de arriba del panel: null si no hay nada que avisar */
export function avisoDePlan(s: Suscripcion): { tono: "alerta" | "mal" | "neutro"; texto: string; accion: string | null; fijo: boolean } | null {
  const d = diasHasta(finDe(s));
  const dueno = s.is_owner;
  if (s.estado === "suspendido") return { tono: "mal", texto: "La cuenta está suspendida: el panel quedó en solo lectura y la web no toma reservas.", accion: dueno ? "Ver mi plan" : null, fijo: true };
  if (s.estado === "vencido") {
    const que = s.status === "trial" ? "Tu prueba terminó" : "Tu plan venció";
    return { tono: "mal", texto: dueno ? `${que}. El panel quedó en solo lectura y tu web no toma reservas.` : "El plan de este negocio venció: el panel está en solo lectura. Avisale al dueño.", accion: dueno ? "Activar mi plan" : null, fijo: true };
  }
  if (!dueno) return null;
  if (s.estado === "en_mora") return { tono: "alerta", texto: "No pudimos cobrar tu plan. Revisá tu medio de pago para que tu agenda no se corte.", accion: "Ver mi plan", fijo: true };
  if (s.estado === "prueba" && d <= 3) return { tono: "alerta", texto: `Tu prueba gratis termina ${enDias(d)}. Elegí un plan para seguir sin cortes.`, accion: "Ver planes", fijo: false };
  if (s.estado === "baja" && d <= 7) return { tono: "neutro", texto: `Diste de baja tu plan: tenés acceso ${d <= 1 ? `hasta ${enDias(d)}` : `${d} días más`}.`, accion: "Ver mi plan", fijo: false };
  if (s.estado === "activo" && s.provider === "manual" && s.current_period_end && d <= 3) return { tono: "alerta", texto: `Tu plan vence ${enDias(d)}. Renovalo para seguir sin cortes.`, accion: "Ver mi plan", fijo: false };
  return null;
}

export async function cargarPlan(businessId: string): Promise<Suscripcion | null> {
  const { data, error } = await supabase.rpc("my_subscription", { p_business: businessId });
  if (error || !data) return null; // la base todavía no tiene los planes: el panel sigue como antes
  const s = data as Suscripcion;
  const num = (p: Plan): Plan => ({ ...p, price: Number(p.price), features: Array.isArray(p.features) ? p.features : [] });
  return { ...s, plan: s.plan ? num(s.plan) : null, plans: (s.plans ?? []).map(num) };
}

/* ---------- Mercado Pago (Pages Functions en /api/mp) ---------- */
export const PAGOS_SIN_CONFIGURAR = "Los pagos todavía no están configurados";

async function api(ruta: string, cuerpo: Record<string, unknown>): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  try {
    const { data } = await supabase.auth.getSession();
    const r = await fetch(ruta, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify(cuerpo) });
    const tipo = r.headers.get("content-type") ?? "";
    // sin las Functions publicadas (o en desarrollo) la ruta devuelve una página, no JSON
    if (!tipo.includes("json")) return { ok: false, error: PAGOS_SIN_CONFIGURAR };
    const j = (await r.json()) as Record<string, unknown>;
    if (!r.ok) return { ok: false, error: typeof j.error === "string" ? j.error : "No pudimos conectar con Mercado Pago. Probá de nuevo" };
    return { ok: true, data: j };
  } catch {
    return { ok: false, error: "No hay conexión. Probá de nuevo" };
  }
}
/** Arma el cobro mensual en Mercado Pago y devuelve adónde ir a pagar (o `cambiado` si solo se actualizó el plan) */
export const pagarPlan = (businessId: string, planId: string, email: string) =>
  api("/api/mp/checkout", { business_id: businessId, plan_id: planId, payer_email: email, back_url: `${window.location.origin}/panel/plan/?pago=ok` });
/** Corta el débito en Mercado Pago y da de baja el plan */
export const bajaConDebito = (businessId: string, motivo: string) => api("/api/mp/cancel", { business_id: businessId, reason: motivo });
