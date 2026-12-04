import { supabase } from "./supabase";

export type Professional = { id: string; name: string; active: boolean; photo_url?: string | null; user_id?: string | null };
export type Service = { id: string; name: string; price: number; duration_min: number; active: boolean; sort: number };
export type Client = { id: string; name: string; phone: string | null; email: string | null; notes: string | null; created_at: string };
export type Appointment = {
  id: string; professional_id: string; service_id: string | null; client_id: string | null; service_name: string; price: number;
  starts_at: string; ends_at: string; status: string; notes: string | null; source: string;
  clients?: { name: string; phone: string | null } | null; professionals?: { name: string } | null;
};
export type Payment = {
  id: string; appointment_id: string | null; client_id: string | null; method: string; cash_amount: number; transfer_amount: number;
  amount: number; concept: string | null; created_at: string; clients?: { name: string } | null;
};

export async function loadCatalog(businessId: string) {
  const [p, s] = await Promise.all([
    supabase.from("professionals").select("*").eq("business_id", businessId).order("sort").order("created_at"),
    supabase.from("services").select("id,name,price,duration_min,active,sort").eq("business_id", businessId).order("sort").order("created_at"),
  ]);
  return { professionals: (p.data ?? []) as Professional[], services: (s.data ?? []) as Service[] };
}

export async function loadAppointments(businessId: string, from: string, to: string) {
  const { data } = await supabase
    .from("appointments")
    .select("*, clients(name,phone), professionals(name)")
    .eq("business_id", businessId)
    .gte("starts_at", from)
    .lt("starts_at", to)
    .order("starts_at");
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
