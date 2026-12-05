"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { soloLectura, supabase } from "./supabase";
import { cargarPlan, type Suscripcion } from "./plan";

export type Rol = "dueno" | "encargado" | "profesional";
export const ROL: Record<Rol, { nombre: string; texto: string }> = {
  dueno: { nombre: "Dueño", texto: "Maneja todo" },
  encargado: { nombre: "Encargado", texto: "Agenda de todos, caja, gastos y ajustes" },
  profesional: { nombre: "Profesional", texto: "Solo su agenda, sus clientes y sus cobros" },
};

export type Business = {
  id: string; name: string; slug: string; rubro: string; address: string | null; whatsapp: string | null; instagram: string | null;
  description: string | null; min_advance_minutes: number; days_ahead: number; autoconfirm: boolean; require_email: boolean;
  require_phone: boolean; block_if_debt: boolean; cancel_limit_hours: number; slot_step_minutes?: number; owner_id?: string; created_at?: string;
  // Mi sitio (migración 0002): pueden faltar si todavía no se aplicó
  logo_url?: string | null; cover_url?: string | null; brand_color?: string | null; gallery?: string[] | null;
  transfer_alias?: string | null; lat?: number | null; lng?: number | null; site?: unknown;
  // Equipo y agenda (migración 0003)
  reschedule_limit_hours?: number; online_booking?: boolean; allow_past?: boolean;
  // Fichas (migración 0004): notas que solo lee quien las escribe
  private_notes?: boolean;
  // Multi-sede (migración 0005): marca que agrupa varias sedes
  brand_id?: string | null;
};
/** Una sede (negocio) en la que está esta cuenta */
export type Sede = Pick<Business, "id" | "name" | "slug" | "rubro" | "logo_url" | "address" | "brand_id"> & { rol: Rol };

const CLAVE_SEDE = "sede";
/** Cambia de sede y vuelve a cargar el panel desde Inicio (todo lo que hay en pantalla es de la sede anterior) */
export function cambiarSede(id: string, destino = "/panel/") {
  try { localStorage.setItem(CLAVE_SEDE, id); } catch {}
  window.location.assign(destino);
}

type Ctx = {
  user: User | null; business: Business | null; loading: boolean; reload: () => Promise<void>;
  /** rol de quien está logueado en este negocio */
  rol: Rol;
  /** dueño o encargado: ve y maneja todo */
  gestor: boolean;
  /** el profesional que es esta cuenta (si atiende) */
  proId: string | null;
  /** todas las sedes de esta cuenta (una sola, salvo marcas con varias) */
  sedes: Sede[];
  /** plan y estado de la suscripción (null si la base todavía no tiene planes) */
  plan: Suscripcion | null;
  recargarPlan: () => Promise<Suscripcion | null>;
  /** plan vencido o cuenta suspendida: se mira pero no se carga nada */
  lectura: boolean;
  /** superadmin de la plataforma */
  admin: boolean;
};
const BizCtx = createContext<Ctx>({
  user: null, business: null, loading: true, reload: async () => {}, rol: "dueno", gestor: true, proId: null,
  sedes: [], plan: null, recargarPlan: async () => null, lectura: false, admin: false,
});
const rolDe = (r: unknown): Rol => (r === "encargado" || r === "profesional" ? r : "dueno");

export function BusinessProvider({ children, requireBusiness = true }: { children: React.ReactNode; requireBusiness?: boolean }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [rol, setRol] = useState<Rol>("dueno");
  const [proId, setProId] = useState<string | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [plan, setPlan] = useState<Suscripcion | null>(null);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) { router.replace("/ingresar"); return; }
    setUser(data.user);
    const { data: m } = await supabase.from("members").select("business_id,role").eq("user_id", data.user.id);
    if (!m?.length) {
      setBusiness(null);
      setLoading(false);
      if (requireBusiness) router.replace("/onboarding");
      return;
    }
    const roles = new Map((m as { business_id: string; role?: string }[]).map((x) => [x.business_id, rolDe(x.role)]));
    const { data: bs } = await supabase.from("businesses").select("*").in("id", [...roles.keys()]).order("created_at");
    const todos = (Array.isArray(bs) ? bs : bs ? [bs] : []) as Business[];
    if (!todos.length) { setLoading(false); return; }
    let guardada: string | null = null;
    try { guardada = localStorage.getItem(CLAVE_SEDE); } catch {}
    const b = todos.find((x) => x.id === guardada) ?? todos[0];
    const [{ data: p }, sub, adm] = await Promise.all([
      supabase.from("professionals").select("id").eq("business_id", b.id).eq("user_id", data.user.id).limit(1),
      cargarPlan(b.id),
      supabase.rpc("is_platform_admin"),
    ]);
    soloLectura.activo = Boolean(sub && !sub.can_operate);
    setRol(roles.get(b.id) ?? "dueno");
    setProId((p as { id: string }[] | null)?.[0]?.id ?? null);
    setSedes(todos.map((x) => ({ id: x.id, name: x.name, slug: x.slug, rubro: x.rubro, logo_url: x.logo_url, address: x.address, brand_id: x.brand_id, rol: roles.get(x.id) ?? "dueno" })));
    setPlan(sub);
    setAdmin(adm.data === true);
    setBusiness(b);
    setLoading(false);
  }, [router, requireBusiness]);

  useEffect(() => { reload(); }, [reload]);
  // al salir del panel (cerrar sesión, ir al admin) nada queda frenado
  useEffect(() => () => { soloLectura.activo = false; }, []);

  const businessId = business?.id;
  const recargarPlan = useCallback(async () => {
    if (!businessId) return null;
    const sub = await cargarPlan(businessId);
    soloLectura.activo = Boolean(sub && !sub.can_operate);
    setPlan(sub);
    return sub;
  }, [businessId]);

  return (
    <BizCtx.Provider value={{ user, business, loading, reload, rol, gestor: rol !== "profesional", proId, sedes, plan, recargarPlan, lectura: Boolean(plan && !plan.can_operate), admin }}>
      {children}
    </BizCtx.Provider>
  );
}

export const useBusiness = () => useContext(BizCtx);
