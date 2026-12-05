import type { Estado, Plan } from "./plan";
import type { Hora } from "./sitio";

/* ---------- Admin de la plataforma (migración 0005): todo llega por las funciones admin_* ---------- */
export type Resumen = {
  businesses: number; trial: number; active: number; past_due: number; expired: number; suspended: number; canceled: number;
  mrr: number; paying: number; by_plan: { plan: string; n: number; mrr: number }[]; by_rubro: { rubro: string; n: number }[];
  signups: { week: string; n: number }[]; signups_30d: number; appointments: number; appointments_30d: number; web_30d: number;
  clients: number; accounts: number; trials_ending: { id: string; name: string; trial_ends_at: string }[];
};
export type Fila = {
  id: string; name: string; slug: string; rubro: string; logo_url: string | null; created_at: string; owner_email: string | null;
  estado: Estado | null; status: string | null; plan_id: string | null; plan: string | null; trial_ends_at: string | null;
  current_period_end: string | null; provider: string | null; brand: string | null; is_site: boolean;
  professionals: number; appointments_30d: number; last_activity: string | null;
};
export type Evento = { kind: string; detail: Record<string, string | number | null>; actor_kind: string; actor: string | null; created_at: string };
export type Ficha = {
  business: { id: string; name: string; slug: string; rubro: string; address: string | null; whatsapp: string | null; instagram: string | null; logo_url: string | null; created_at: string; online_booking: boolean; team_size: string };
  owner: { id: string; email: string; created_at: string | null; last_sign_in_at: string | null; name: string | null; phone: string | null } | null;
  subscription: {
    business_id: string | null; status: string | null; estado: Estado | null; plan_id: string | null; plan: Plan | null; trial_ends_at: string | null;
    current_period_end: string | null; provider: string | null; external_id: string | null; payer: string | null; canceled_at: string | null;
    suspended_reason: string | null; created_at: string | null;
  };
  principal: { id: string; name: string } | null; brand: { id: string; name: string } | null; sites: { id: string; name: string; slug: string }[];
  usage: { appointments: number; appointments_30d: number; web_30d: number; clients: number; professionals: number; services: number; products: number; income_30d: number; last_activity: string | null };
  team: { email: string; role: string; name: string | null }[]; note: string; events: Evento[]; plans: Plan[];
};
export type Vistazo = {
  business: { id: string; name: string; slug: string; rubro: string; logo_url: string | null; address: string | null; online_booking: boolean };
  today: { starts_at: string; status: string; service: string; price: number; source: string; client: string | null; professional: string | null }[];
  stats: { income_today: number; income_month: number; month: number; upcoming: number; clients: number; new_clients_30d: number };
  week: { day: string; n: number }[];
  team: { name: string; active: boolean; photo_url: string | null; linked: boolean }[];
  services: { name: string; price: number; duration_min: number; active: boolean }[];
  hours: Hora[];
};

const TZ = "America/Argentina/Buenos_Aires";
/** "5 dic 2026" */
export const fecha = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).replace(".", "") : "–";
/** "5 dic" */
export const fechaCorta = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: TZ }).replace(".", "") : "–";
/** "hoy", "hace 3 días", "en 5 días" */
export function relativo(iso: string | null | undefined) {
  if (!iso) return "nunca";
  const d = Math.round((new Date(iso).getTime() - Date.now()) / 86400000);
  if (d === 0) return "hoy";
  if (d === 1) return "mañana";
  if (d === -1) return "ayer";
  return d > 0 ? `en ${d} días` : `hace ${-d} días`;
}
/** Qué fecha importa según el estado: fin de la prueba o del período pago */
export function vence(f: Pick<Fila, "estado" | "trial_ends_at" | "current_period_end" | "provider">) {
  if (f.estado === "prueba") return { l: "Prueba hasta", v: f.trial_ends_at };
  if (f.estado === "activo") return { l: f.provider === "manual" ? "Pago hasta" : "Renueva", v: f.current_period_end };
  if (f.estado === "baja") return { l: "Acceso hasta", v: f.current_period_end ?? f.trial_ends_at };
  if (f.estado === "en_mora") return { l: "Debía pagar", v: f.current_period_end };
  if (f.estado === "vencido") return { l: "Venció", v: f.current_period_end ?? f.trial_ends_at };
  return { l: "", v: null };
}

const NOMBRE_EVENTO: Record<string, string> = {
  prueba_extendida: "Prueba extendida", plan_cambiado: "Plan cambiado", plan_elegido: "Eligió un plan", pago_manual: "Pago cargado a mano",
  suspendida: "Cuenta suspendida", reactivada: "Cuenta reactivada", baja: "Dio de baja el plan", mp_authorized: "Mercado Pago: suscripción autorizada",
  mp_payment_approved: "Mercado Pago: pago aprobado", mp_payment_rejected: "Mercado Pago: pago rechazado", mp_cancelled: "Mercado Pago: suscripción cancelada",
};
export function textoEvento(e: Evento, planes: Pick<Plan, "id" | "name">[] = []) {
  const d = { ...(e.detail ?? {}) };
  if (d.plan) d.plan = planes.find((p) => p.id === d.plan)?.name ?? d.plan;
  const extra = e.kind === "prueba_extendida" ? `+${d.dias} días`
    : e.kind === "pago_manual" ? `${d.plan ?? ""} · hasta ${fechaCorta(String(d.hasta ?? ""))}${d.nota ? ` · ${d.nota}` : ""}`
    : e.kind === "plan_cambiado" || e.kind === "plan_elegido" ? String(d.plan ?? "sin plan")
    : (e.kind === "suspendida" || e.kind === "baja") && d.motivo ? String(d.motivo)
    : e.kind.startsWith("mp_") && d.plan ? String(d.plan) : "";
  return { titulo: NOMBRE_EVENTO[e.kind] ?? e.kind, extra };
}
export const QUIEN: Record<string, string> = { admin: "Admin", dueno: "El dueño", mercadopago: "Mercado Pago", sistema: "Sistema" };
