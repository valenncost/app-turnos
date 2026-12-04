"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type Business = {
  id: string; name: string; slug: string; rubro: string; address: string | null; whatsapp: string | null; instagram: string | null;
  description: string | null; min_advance_minutes: number; days_ahead: number; autoconfirm: boolean; require_email: boolean;
  require_phone: boolean; block_if_debt: boolean; cancel_limit_hours: number;
  // Mi sitio (migración 0002): pueden faltar si todavía no se aplicó
  logo_url?: string | null; cover_url?: string | null; brand_color?: string | null; gallery?: string[] | null;
  transfer_alias?: string | null; lat?: number | null; lng?: number | null; site?: unknown;
};

type Ctx = { user: User | null; business: Business | null; loading: boolean; reload: () => Promise<void> };
const BizCtx = createContext<Ctx>({ user: null, business: null, loading: true, reload: async () => {} });

export function BusinessProvider({ children, requireBusiness = true }: { children: React.ReactNode; requireBusiness?: boolean }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) { router.replace("/ingresar"); return; }
    setUser(data.user);
    const { data: m } = await supabase.from("members").select("business_id").eq("user_id", data.user.id).limit(1);
    if (!m?.length) {
      setBusiness(null);
      setLoading(false);
      if (requireBusiness) router.replace("/onboarding");
      return;
    }
    const { data: b } = await supabase.from("businesses").select("*").eq("id", m[0].business_id).single();
    setBusiness(b as Business);
    setLoading(false);
  }, [router, requireBusiness]);

  useEffect(() => { reload(); }, [reload]);

  return <BizCtx.Provider value={{ user, business, loading, reload }}>{children}</BizCtx.Provider>;
}

export const useBusiness = () => useContext(BizCtx);
