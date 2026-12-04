import { supabase } from "./supabase";
import type { Hora } from "./sitio";

export type Professional = {
  id: string; name: string; active: boolean; photo_url?: string | null; user_id?: string | null; sort?: number;
  // migración 0004: archivado = ya no es parte del equipo, pero su historial queda
  archived_at?: string | null;
};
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
  // migración 0004: quién vendió (cobros sueltos y productos) y anulación
  professional_id?: string | null; voided_at?: string | null; void_reason?: string | null; created_by?: string | null;
  appointments?: { professional_id: string; service_name: string } | null;
};
/** Los cobros que cuentan: los anulados quedan a la vista pero no suman */
export const vigentes = <T extends { voided_at?: string | null }>(pagos: T[]) => pagos.filter((p) => !p.voided_at);
export type Block = { id: string; professional_id: string | null; starts_at: string; ends_at: string; reason: string | null };
/** Horario del local y los propios de cada profesional (si tiene filas, vale el suyo) */
export type Horarios = { local: Hora[]; pros: Record<string, Hora[]> };

/** Equipo y servicios. Los archivados no vienen, salvo que se pidan (historial, reportes). */
export async function loadCatalog(businessId: string, conArchivados = false) {
  const [p, s] = await Promise.all([
    supabase.from("professionals").select("*").eq("business_id", businessId).order("sort").order("created_at"),
    supabase.from("services").select("*").eq("business_id", businessId).order("sort").order("created_at"),
  ]);
  const pros = (p.data ?? []) as Professional[];
  return { professionals: conArchivados ? pros : pros.filter((x) => !x.archived_at), services: (s.data ?? []) as Service[] };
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
    .select("*, clients(name), appointments(professional_id,service_name)")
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

export type Expense = {
  id: string; amount: number; concept: string; category: string; spent_on: string; created_at: string;
  // migración 0004: de quién es el adelanto, con qué se pagó y si ya entró en una liquidación
  professional_id?: string | null; method?: string | null; payout_id?: string | null;
};

/** Gastos entre dos fechas locales (YYYY-MM-DD), las dos incluidas */
export async function loadExpenses(businessId: string, desde: string, hasta: string) {
  const { data } = await supabase
    .from("expenses")
    .select("*")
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
  const { data: pagos } = await supabase.from("payments").select("*").in("appointment_id", turnos.map((t) => t.id));
  const cobrados = new Set(vigentes((pagos ?? []) as { appointment_id: string | null; voided_at?: string | null }[]).map((p) => p.appointment_id));
  return turnos.filter((t) => !cobrados.has(t.id));
}

/* ---------- Productos y ventas (migración 0004) ---------- */
export type Product = {
  id: string; name: string; price: number; cost: number | null; stock: number; low_stock: number; photo_url: string | null; active: boolean; sort: number;
};
export type ProductSale = {
  id: string; payment_id: string; product_id: string | null; professional_id: string | null; name: string; quantity: number;
  unit_price: number; unit_cost: number; amount: number; created_at: string;
};
export const stockBajo = (p: Product) => p.active && p.stock <= p.low_stock;

export async function loadProducts(businessId: string) {
  const { data } = await supabase.from("products").select("*").eq("business_id", businessId).order("sort").order("created_at");
  return (data ?? []) as Product[];
}
export async function loadProductSales(businessId: string, from: string, to: string) {
  const { data } = await supabase.from("product_sales").select("*").eq("business_id", businessId).gte("created_at", from).lt("created_at", to).order("created_at", { ascending: false });
  return (data ?? []) as ProductSale[];
}
export type ItemVenta = { product_id: string; quantity: number };

/* ---------- Comisiones y sueldos (migración 0004) ---------- */
export type Ciclo = "semanal" | "quincenal" | "mensual";
export type PaySettings = { professional_id: string; service_pct: number; product_pct: number; cycle: Ciclo; close_day: number };
/** Una línea del sueldo: lo que produjo (servicio, producto) o lo que se le resta (adelanto, descuento) */
export type PayLine = {
  kind: "servicio" | "producto" | "adelanto" | "descuento"; id: string; professional_id: string | null; day: string; at: string;
  name: string; detail: string | null; amount: number; cost: number; pct: number; commission: number; payout_id?: string | null;
};
export type Payout = {
  id: string; professional_id: string; period_from: string; period_to: string; production: number; commission: number;
  advances: number; deductions: number; total: number; detail: PayLine[]; note: string | null; paid_at: string;
};

/** Líneas de comisión entre dos fechas locales (sin fechas = todas). La cuenta la hace la base (payroll_lines). */
export async function loadPayLines(businessId: string, o: { desde?: string; hasta?: string; proId?: string | null } = {}) {
  const { data, error } = await supabase.rpc("payroll_lines", { p_business: businessId, p_from: o.desde ?? null, p_to: o.hasta ?? null, p_professional: o.proId ?? null });
  if (error) throw error;
  return ((data ?? []) as PayLine[]).map((l) => ({ ...l, amount: Number(l.amount), cost: Number(l.cost), pct: Number(l.pct), commission: Number(l.commission) }));
}
export async function loadPaySettings(businessId: string) {
  const { data } = await supabase.from("pay_settings").select("professional_id,service_pct,product_pct,cycle,close_day").eq("business_id", businessId);
  return ((data ?? []) as PaySettings[]).map((p) => ({ ...p, service_pct: Number(p.service_pct), product_pct: Number(p.product_pct) }));
}
export async function loadPayouts(businessId: string, proId?: string | null, limite = 40) {
  let q = supabase.from("payouts").select("*").eq("business_id", businessId);
  if (proId) q = q.eq("professional_id", proId);
  const { data } = await q.order("paid_at", { ascending: false }).limit(limite);
  return (data ?? []) as Payout[];
}

/* ---------- Cierre de caja (migración 0004) ---------- */
export type Closing = {
  id: string; day: string; opening_cash: number; cash_in: number; transfer_in: number; cash_out: number; transfer_out: number;
  cash_expected: number; cash_counted: number; difference: number; note: string | null; closed_at: string;
  detail?: { cobros?: number; anulados?: number; productos?: number } | null;
};
export async function loadClosings(businessId: string, limite = 30) {
  const { data } = await supabase.from("cash_closings").select("*").eq("business_id", businessId).order("day", { ascending: false }).limit(limite);
  return (data ?? []) as Closing[];
}

/* ---------- Tarjeta de sellos (migración 0004) ---------- */
export type Hito = { at: number; reward: string };
export type Programa = { active: boolean; visits_required: number; reward: string; milestones: Hito[] };
export type MovimientoSello = { kind: "sello" | "ajuste" | "canje"; stamps: number; reward: string | null; created_at: string };
export type Tarjeta = { token: string; stamps: number; redeemed: number[]; rounds: number; program: Programa; events: MovimientoSello[] };
/** Resumen que viaja con un turno (confirmación de reserva y /turno) */
export type TarjetaMini = { token: string; stamps: number; visits_required: number; reward: string };
export async function loadPrograma(businessId: string) {
  const { data } = await supabase.from("loyalty_programs").select("active,visits_required,reward,milestones").eq("business_id", businessId).maybeSingle();
  return (data as Programa | null) ?? null;
}
