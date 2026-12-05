"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type Rol = "dueno" | "encargado" | "profesional";
export const ROL: Record<Rol, { nombre: string; texto: string }> = {
  dueno: { nombre: "Dueño", texto: "Maneja todo" },
  encargado: { nombre: "Encargado", texto: "Agenda de todos, caja, gastos y ajustes" },
  profesional: { nombre: "Profesional", texto: "Solo su agenda, sus clientes y sus cobros" },
};

export type Business = {
  id: string; name: string; slug: string; rubro: string; address: string | null; whatsapp: string | null; instagram: string | null;
  description: string | null; min_advance_minutes: number; days_ahead: number; autoconfirm: boolean; require_email: boolean;
  require_phone: boolean; block_if_debt: boolean; cancel_limit_hours: number; slot_step_minutes?: number; owner_id?: string;
  // Mi sitio (migración 0002): pueden faltar si todavía no se aplicó
  logo_url?: string | null; cover_url?: string | null; brand_color?: string | null; gallery?: string[] | null;
  transfer_alias?: string | null; lat?: number | null; lng?: number | null; site?: unknown;
  // Equipo y agenda (migración 0003)
  reschedule_limit_hours?: number; online_booking?: boolean; allow_past?: boolean;
  // Fichas (migración 0004): notas que solo lee quien las escribe
  private_notes?: boolean;
};

type Ctx = {
  user: User | null; business: Business | null; loading: boolean; reload: () => Promise<void>;
  /** rol de quien está logueado en este negocio */
  rol: Rol;
  /** dueño o encargado: ve y maneja todo */
  gestor: boolean;
  /** el profesional que es esta cuenta (si atiende) */
  proId: string | null;
};
const BizCtx = createContext<Ctx>({ user: null, business: null, loading: true, reload: async () => {}, rol: "dueno", gestor: true, proId: null });

export function BusinessProvider({ children, requireBusiness = true }: { children: React.ReactNode; requireBusiness?: boolean }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [rol, setRol] = useState<Rol>("dueno");
  const [proId, setProId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) { router.replace("/ingresar"); return; }
    setUser(data.user);
    const { data: m } = await supabase.from("members").select("business_id,role").eq("user_id", data.user.id).limit(1);
    if (!m?.length) {
      setBusiness(null);
      setLoading(false);
      if (requireBusiness) router.replace("/onboarding");
      return;
    }
    const [{ data: b }, { data: p }] = await Promise.all([
      supabase.from("businesses").select("*").eq("id", m[0].business_id).single(),
      supabase.from("professionals").select("id").eq("business_id", m[0].business_id).eq("user_id", data.user.id).limit(1),
    ]);
    const r = (m[0] as { role?: string }).role;
    setRol(r === "encargado" || r === "profesional" ? r : "dueno");
    setProId((p as { id: string }[] | null)?.[0]?.id ?? null);
    setBusiness(b as Business);
    setLoading(false);
  }, [router, requireBusiness]);

  useEffect(() => { reload(); }, [reload]);

  return <BizCtx.Provider value={{ user, business, loading, reload, rol, gestor: rol !== "profesional", proId }}>{children}</BizCtx.Provider>;
}

export const useBusiness = () => useContext(BizCtx);
