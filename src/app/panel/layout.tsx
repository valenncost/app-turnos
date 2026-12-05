"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarDays, Wallet, Users, Settings, ArrowUpRight, Store, Search, UserRound, X, Package, HandCoins, ChartColumn, LayoutGrid } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { BusinessProvider, ROL, useBusiness } from "@/lib/useBusiness";
import { useLive, type CambioVivo } from "@/lib/useLive";
import { dayRange, dayShort, localDate, money, timeOf } from "@/lib/format";
import { rubroIcon } from "@/lib/rubros";
import { APP_NAME } from "@/lib/brand";
import { Avatar, Icon3D, Img, Skeleton, SkeletonRows, StatusPill, cx } from "@/components/ui";
import { Isotipo } from "@/components/marca";
import { AvisosProvider, Campana } from "@/components/avisos";
import { SelectorSede } from "@/components/sedes";
import { AvisoPlan } from "@/components/plan-aviso";

// Escritorio: barra lateral con todo. Celu: 4 pantallas + "Más" (el resto se abre desde ahí).
const BASE = [
  { href: "/panel/", label: "Inicio", icon: Home },
  { href: "/panel/agenda/", label: "Agenda", icon: CalendarDays },
  { href: "/panel/cobros/", label: "Caja", icon: Wallet },
  { href: "/panel/clientes/", label: "Clientes", icon: Users },
];
const MAS = { href: "/panel/mas/", label: "Más", icon: LayoutGrid };
const TABS = [
  ...BASE,
  { href: "/panel/productos/", label: "Productos", icon: Package },
  { href: "/panel/sueldos/", label: "Sueldos", icon: HandCoins },
  { href: "/panel/reportes/", label: "Reportes", icon: ChartColumn },
  { href: "/panel/sitio/", label: "Mi sitio", icon: Store },
  { href: "/panel/ajustes/", label: "Ajustes", icon: Settings },
];
// El profesional no tiene caja total, reportes, Ajustes ni Mi sitio: ve lo suyo.
const TABS_PRO = [...BASE, { href: "/panel/sueldos/", label: "Comisiones", icon: HandCoins }, { href: "/panel/cuenta/", label: "Mi cuenta", icon: UserRound }];
// Lo que en el celu vive adentro de "Más"
const EN_MAS = ["/panel/mas/", "/panel/productos/", "/panel/sueldos/", "/panel/reportes/", "/panel/analiticas/", "/panel/fidelizacion/", "/panel/sitio/", "/panel/ajustes/", "/panel/cuenta/", "/panel/plan/", "/panel/sedes/"];
const VIVO_TURNOS = ["appointments"] as const;

function Cargando() {
  return (
    <div className="max-w-[680px] mx-auto px-5 pt-8 space-y-5" aria-busy="true">
      <div className="space-y-2.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-8 w-56" /></div>
      <Skeleton className="h-[188px] !rounded-[22px]" />
      <SkeletonRows n={3} />
    </div>
  );
}

/* ---------- Buscador global (escritorio): clientes, turnos que vienen y servicios ---------- */
type Hallazgos = {
  clientes: { id: string; name: string; phone: string | null }[];
  turnos: { id: string; starts_at: string; service_name: string; status: string; clients: { name: string } | null }[];
  servicios: { id: string; name: string; price: number }[];
};
function Buscador({ businessId, gestor }: { businessId: string; gestor: boolean }) {
  const [q, setQ] = useState("");
  const [r, setR] = useState<Hallazgos | null>(null);
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => { setAbierto(false); setQ(""); }, [path]);
  useEffect(() => {
    const term = q.trim().replace(/[%,()]/g, "");
    if (term.length < 2) { setR(null); return; }
    const t = setTimeout(async () => {
      const [c, a, s] = await Promise.all([
        supabase.from("clients").select("id,name,phone").eq("business_id", businessId).or(`name.ilike.%${term}%,phone.ilike.%${term}%`).order("name").limit(4),
        supabase.from("appointments").select("id,starts_at,service_name,status,clients!inner(name)").eq("business_id", businessId)
          .ilike("clients.name", `%${term}%`).gte("starts_at", dayRange(localDate()).from).order("starts_at").limit(4),
        gestor ? supabase.from("services").select("id,name,price").eq("business_id", businessId).ilike("name", `%${term}%`).order("sort").limit(4) : { data: [] },
      ]);
      setR({ clientes: (c.data ?? []) as Hallazgos["clientes"], turnos: (a.data ?? []) as unknown as Hallazgos["turnos"], servicios: (s.data ?? []) as Hallazgos["servicios"] });
    }, 220);
    return () => clearTimeout(t);
  }, [q, businessId, gestor]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  const nada = r && !r.clientes.length && !r.turnos.length && !r.servicios.length;
  const fila = "flex items-center gap-3 px-3 min-h-[52px] rounded-[12px] hover:bg-hueso focus-visible:bg-hueso transition-colors";
  const grupo = "eyebrow px-3 pt-3 pb-1.5";
  return (
    <div ref={caja} className="relative w-full max-w-[440px]" onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      <Search className="size-[18px] text-tinta-3 absolute left-4 top-[15px] pointer-events-none" />
      <input value={q} onChange={(e) => { setQ(e.target.value); setAbierto(true); }} onFocus={() => setAbierto(true)} role="combobox" aria-expanded={abierto && !!r} aria-controls="hallazgos"
        placeholder={gestor ? "Buscar clientes, turnos o servicios" : "Buscar clientes o turnos"} aria-label="Buscar en todo el panel"
        className="w-full h-12 pl-11 pr-11 rounded-[var(--radius-control)] bg-tarjeta border border-linea outline-none transition-[border-color,box-shadow] hover:border-gris focus:border-tinta focus:shadow-[0_0_0_3px_rgba(18,18,18,0.08)]" />
      {q && <button type="button" aria-label="Borrar búsqueda" onClick={() => { setQ(""); setR(null); }} className="absolute right-0.5 top-0.5 size-11 grid place-items-center text-tinta-3 hover:text-tinta rounded-[10px]"><X className="size-[18px]" /></button>}
      {abierto && r && (
        <div id="hallazgos" className="absolute z-40 top-14 inset-x-0 bg-tarjeta border border-linea rounded-[18px] shadow-flota p-1.5 max-h-[70dvh] overflow-y-auto animate-aparece">
          {nada && <p className="px-3 py-4 text-[14px] text-tinta-3">Nada coincide con “{q.trim()}”.</p>}
          {r.clientes.length > 0 && <p className={grupo}>Clientes</p>}
          {r.clientes.map((c) => (
            <Link key={c.id} href={`/panel/clientes/?id=${c.id}`} className={fila}>
              <Avatar name={c.name} size={32} /><span className="flex-1 font-medium truncate">{c.name}</span><span className="text-[13px] text-tinta-3 num">{c.phone}</span>
            </Link>
          ))}
          {r.turnos.length > 0 && <p className={grupo}>Turnos que vienen</p>}
          {r.turnos.map((t) => (
            <Link key={t.id} href={`/panel/agenda/?dia=${localDate(new Date(t.starts_at))}`} className={fila}>
              <span className="w-[84px] shrink-0 num text-[13px] font-semibold">{dayShort(t.starts_at)} · {timeOf(t.starts_at)}</span>
              <span className="flex-1 min-w-0"><span className="block font-medium truncate">{t.clients?.name}</span><span className="block text-[12px] text-tinta-3 truncate">{t.service_name}</span></span>
              <StatusPill status={t.status} />
            </Link>
          ))}
          {r.servicios.length > 0 && <p className={grupo}>Servicios</p>}
          {r.servicios.map((s) => (
            <Link key={s.id} href="/panel/ajustes/#servicios" className={fila}>
              <span className="flex-1 font-medium truncate">{s.name}</span><span className="num text-[14px] font-semibold">{money(s.price)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { business, loading, gestor, rol, sedes, user } = useBusiness();
  const varias = sedes.length > 1;
  const yo = ((user?.user_metadata as { full_name?: string } | undefined)?.full_name ?? "").trim().split(" ")[0] || user?.email?.split("@")[0] || "";
  const tabs = gestor ? TABS : TABS_PRO;

  // Aviso en vivo cuando entra una reserva desde la web, en cualquier pantalla del panel
  useLive(business?.id, VIVO_TURNOS, () => {}, {
    onEvent: async (c: CambioVivo) => {
      if (c.tipo !== "INSERT" || c.nuevo.source !== "web") return;
      let nombre = "";
      if (c.nuevo.client_id) {
        const { data } = await supabase.from("clients").select("name").eq("id", c.nuevo.client_id as string).maybeSingle();
        nombre = (data as { name: string } | null)?.name ?? "";
      }
      const cuando = String(c.nuevo.starts_at ?? "");
      const hoy = cuando && localDate(new Date(cuando)) === localDate();
      toast(`Nueva reserva${nombre ? `: ${nombre}` : ""}`, { description: cuando ? `${hoy ? "Hoy" : dayShort(cuando)} · ${timeOf(cuando)} · ${c.nuevo.service_name ?? ""}` : undefined, duration: 6000 });
    },
  });

  if (loading || !business) return <Cargando />;
  const en = (href: string) => (href === "/panel/" ? path === "/panel/" || path === "/panel" : path.startsWith(href.slice(0, -1)));
  const active = (href: string) => en(href) || (href === "/panel/reportes/" && en("/panel/analiticas/"));
  const activeCelu = (href: string) => (href === MAS.href ? EN_MAS.some(en) : en(href));
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="hidden lg:flex w-[92px] shrink-0 flex-col items-center py-4 border-r border-linea sticky top-0 h-dvh">
        <Link href="/panel/" aria-label={`${APP_NAME}: inicio`} className="mb-3 shrink-0 rounded-[14px]"><Isotipo size={44} /></Link>
        <nav className="flex flex-col gap-0.5 w-full px-2 min-h-0 overflow-y-auto sin-scrollbar" aria-label="Secciones">
          {tabs.map(({ href, label, icon: I }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={cx("flex flex-col items-center justify-center gap-1 h-[56px] shrink-0 rounded-[14px] text-[11px] transition-colors duration-150",
                active(href) ? "bg-tinta text-sobre font-semibold" : "text-tinta-2 font-medium hover:bg-hueso-2")}>
              <I className={cx("size-[20px]", active(href) && "text-acento")} strokeWidth={active(href) ? 2.3 : 1.9} /> {label}
            </Link>
          ))}
        </nav>
        <a href={`/r/${business.slug}`} target="_blank" rel="noreferrer" title="Ver mi web de reservas"
          className="mt-auto shrink-0 flex flex-col items-center justify-center gap-1 w-[76px] h-[56px] rounded-[14px] text-[11px] font-medium text-tinta-2 hover:bg-hueso-2 transition-colors">
          <ArrowUpRight className="size-[20px]" strokeWidth={1.9} /> Ver web
        </a>
      </aside>
      <main className="flex-1 min-w-0 px-5 lg:px-10 pt-6 lg:pt-5 pb-36 lg:pb-16">
        <div className="mx-auto w-full max-w-[1200px]">
          <div className="hidden lg:flex items-center gap-3 mb-7">
            <Buscador businessId={business.id} gestor={gestor} />
            <span className="flex-1" />
            <SelectorSede />
            <Campana />
            <Link href="/panel/cuenta/" title="Mi cuenta" className="flex items-center gap-3 min-w-0 rounded-[14px] pl-3 pr-1 py-1 -my-1 transition-colors hover:bg-hueso-2">
              <span className="text-right min-w-0">
                <span className="block font-semibold tracking-[-0.01em] truncate">{varias ? (yo || "Mi cuenta") : business.name}</span>
                <span className="block text-[12px] text-tinta-3 truncate">{varias ? ROL[rol].nombre : gestor ? `/r/${business.slug}` : ROL[rol].nombre}</span>
              </span>
              {varias ? <Avatar name={yo || user?.email || "Yo"} size={44} className="!rounded-[13px]" />
                : business.logo_url ? <Img src={business.logo_url} className="size-11 rounded-[13px] object-cover border border-linea" />
                : <span className="size-11 rounded-[13px] bg-tarjeta border border-linea grid place-items-center shrink-0"><Icon3D src={rubroIcon(business.rubro)} size={28} className="!drop-shadow-none" /></span>}
            </Link>
          </div>
          <AvisoPlan />
          {children}
        </div>
      </main>
      <nav aria-label="Secciones" className="lg:hidden fixed bottom-3 inset-x-3 z-40 bg-tarjeta/90 backdrop-blur-xl border border-linea rounded-[24px] shadow-flota mb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-5 h-[68px] px-1">
          {[...BASE, MAS].map(({ href, label, icon: I }) => (
            <li key={href}>
              <Link href={href} aria-current={activeCelu(href) ? "page" : undefined}
                className={cx("group h-full flex flex-col items-center justify-center gap-1 text-[11px] rounded-[18px] transition-colors",
                  activeCelu(href) ? "text-tinta font-semibold" : "text-tinta-3 font-medium")}>
                <span className={cx("grid place-items-center w-12 h-8 rounded-[11px] transition-[background-color,transform] duration-200 ease-[var(--ease-salida)] group-active:scale-90",
                  activeCelu(href) && "bg-tinta text-sobre")}>
                  <I className="size-[20px]" strokeWidth={activeCelu(href) ? 2.3 : 1.9} />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <BusinessProvider><AvisosProvider><Shell>{children}</Shell></AvisosProvider></BusinessProvider>;
}
