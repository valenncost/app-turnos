import { supabase } from "./supabase";
import type { Hora } from "./sitio";

export type Professional = { id: string; name: string; active: boolean; photo_url?: string | null; user_id?: string | null; sort?: number };
export type Service = {
  id: string; name: string; price: number; duration_min: number; active: boolean; sort: number;
  // migración 0003
  category?: string | null; cost?: number | null;
};
export type Client = { id: string; name: string; phone: string | null; email: string | null; notes: string | null; created_at: string };
export type Appointment = {
  id: string; professional_id: string; service_id: string | null; client_id: string | null; service_name: string; price: number;
  starts_at: string; ends_at: string; status: string; notes: string | null; source: string; rescheduled_from?: string | null;
  clients?: { name: string; phone: string | null } | null; professionals?: { name: string } | null;
};
export type Payment = {
  id: string; appointment_id: string | null; client_id: string | null; method: string; cash_amount: number; transfer_amount: number;
  amount: number; concept: string | null; created_at: string; clients?: { name: string } | null;
};
export type Block = { id: string; professional_id: string | null; starts_at: string; ends_at: string; reason: string | null };
/** Horario del local y los propios de cada profesional (si tiene filas, vale el suyo) */
export type Horarios = { local: Hora[]; pros: Record<string, Hora[]> };

export async function loadCatalog(businessId: string) {
  const [p, s] = await Promise.all([
    supabase.from("professionals").select("*").eq("business_id", businessId).order("sort").order("created_at"),
    supabase.from("services").select("*").eq("business_id", businessId).order("sort").order("created_at"),
  ]);
  return { professionals: (p.data ?? []) as Professional[], services: (s.data ?? []) as Service[] };
}

/** Turnos entre dos instantes. Con `proId` trae solo los de ese profesional. */
export async function loadAppointments(businessId: string, from: string, to: string, proId?: string | null) {
  let q = supabase
    .from("appointments")
    .select("*, clients(name,phone), professionals(name)")
    .eq("business_id", businessId)
    .gte("starts_at", from)
    .lt("starts_at", to);
  if (proId) q = q.eq("professional_id", proId);
  const { data } = await q.order("starts_at");
  return (data ?? []) as Appointment[];
}

export async function loadPayments(businessId: string, from: string, to: string) {
  const { data } = await supabase
    .from("payments")
    .select("*, clients(name)")
    .eq("business_id", businessId)
    .gte("created_at", from)
    .lt("created_at", to)
    .order("created_at", { ascending: false });
  return (data ?? []) as Payment[];
}

/** Bloqueos que tocan el rango [from, to) */
export async function loadBlocks(businessId: string, from: string, to: string) {
  const { data } = await supabase.from("blocks").select("*").eq("business_id", businessId).lt("starts_at", to).gt("ends_at", from).order("starts_at");
  return (data ?? []) as Block[];
}

const corta = (h: Hora) => ({ ...h, opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) });

/** Horario del local + horarios propios. Si la tabla de horarios propios todavía no existe, sigue con el del local. */
export async function loadHorarios(businessId: string): Promise<Horarios> {
  const [l, p] = await Promise.all([
    supabase.from("business_hours").select("weekday,opens,closes").eq("business_id", businessId).order("weekday").order("opens"),
    supabase.from("professional_hours").select("professional_id,weekday,opens,closes").eq("business_id", businessId).order("weekday").order("opens"),
  ]);
  const pros: Record<string, Hora[]> = {};
  for (const h of (p.data ?? []) as (Hora & { professional_id: string })[]) (pros[h.professional_id] ??= []).push(corta(h));
  return { local: ((l.data ?? []) as Hora[]).map(corta), pros };
}

export type Expense = { id: string; amount: number; concept: string; category: string; spent_on: string; created_at: string };

/** Gastos entre dos fechas locales (YYYY-MM-DD), las dos incluidas */
export async function loadExpenses(businessId: string, desde: string, hasta: string) {
  const { data } = await supabase
    .from("expenses")
    .select("id,amount,concept,category,spent_on,created_at")
    .eq("business_id", businessId)
    .gte("spent_on", desde)
    .lte("spent_on", hasta)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });
  return (data ?? []) as Expense[];
}

/**
 * Turnos por cobrar: confirmados, cuya hora ya pasó, y que nadie cobró.
 * Los que se anotaron como deuda quedan "Atendido" (completado), así que no entran.
 * Además se sacan los que ya tienen un cobro cargado, por si el estado quedó viejo.
 */
export async function loadPorCobrar(businessId: string, from: string, proId?: string | null) {
  const ahora = new Date().toISOString();
  let q = supabase
    .from("appointments")
    .select("*, clients(name,phone), professionals(name)")
    .eq("business_id", businessId)
    .eq("status", "confirmado")
    .gte("starts_at", from)
    .lte("starts_at", ahora);
  if (proId) q = q.eq("professional_id", proId);
  const { data } = await q.order("starts_at", { ascending: false });
  const turnos = (data ?? []) as Appointment[];
  if (!turnos.length) return turnos;
  const { data: pagos } = await supabase.from("payments").select("appointment_id").in("appointment_id", turnos.map((t) => t.id));
  const cobrados = new Set(((pagos ?? []) as { appointment_id: string | null }[]).map((p) => p.appointment_id));
  return turnos.filter((t) => !cobrados.has(t.id));
}
