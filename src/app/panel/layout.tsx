"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarDays, Wallet, Users, Settings, ArrowUpRight } from "lucide-react";
import { BusinessProvider, useBusiness } from "@/lib/useBusiness";
import { rubroIcon } from "@/lib/rubros";
import { Brand, Icon3D, Skeleton, SkeletonRows, cx } from "@/components/ui";

const TABS = [
  { href: "/panel/", label: "Inicio", icon: Home },
  { href: "/panel/agenda/", label: "Agenda", icon: CalendarDays },
  { href: "/panel/cobros/", label: "Cobros", icon: Wallet },
  { href: "/panel/clientes/", label: "Clientes", icon: Users },
  { href: "/panel/ajustes/", label: "Ajustes", icon: Settings },
];

function Cargando() {
  return (
    <div className="max-w-[680px] mx-auto px-5 pt-8 space-y-5" aria-busy="true">
      <div className="space-y-2.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-8 w-56" /></div>
      <Skeleton className="h-[188px] !rounded-[22px]" />
      <SkeletonRows n={3} />
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { business, loading } = useBusiness();
  if (loading || !business) return <Cargando />;
  const active = (href: string) => (href === "/panel/" ? path === "/panel/" || path === "/panel" : path.startsWith(href.slice(0, -1)));
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="hidden lg:flex w-[264px] shrink-0 flex-col p-4 border-r border-linea sticky top-0 h-dvh">
        <Brand className="px-3 pt-3 pb-5" />
        <div className="flex items-center gap-3 p-3 mb-3 rounded-[18px] bg-white border border-linea shadow-card">
          <span className="size-11 rounded-xl bg-hueso grid place-items-center shrink-0"><Icon3D src={rubroIcon(business.rubro)} size={30} className="!drop-shadow-none" /></span>
          <span className="min-w-0">
            <span className="block font-semibold tracking-[-0.01em] truncate">{business.name}</span>
            <span className="block text-[12px] text-tinta-3 truncate">/r/{business.slug}</span>
          </span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Secciones">
          {TABS.map(({ href, label, icon: I }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={cx("flex items-center gap-3 h-12 px-3 rounded-[14px] text-[15px] transition-colors duration-150",
                active(href) ? "bg-tinta text-white font-semibold" : "text-tinta-2 font-medium hover:bg-hueso-2")}>
              <I className={cx("size-[19px]", active(href) && "text-acento")} strokeWidth={active(href) ? 2.3 : 1.9} /> {label}
            </Link>
          ))}
        </nav>
        <a href={`/r/${business.slug}`} target="_blank" rel="noreferrer"
          className="mt-auto flex items-center justify-between h-12 px-3 rounded-[14px] text-[14px] font-medium text-tinta-2 hover:bg-hueso-2 transition-colors">
          Ver mi web de reservas <ArrowUpRight className="size-4" />
        </a>
      </aside>
      <main className="flex-1 min-w-0 px-5 lg:px-10 pt-6 lg:pt-10 pb-36 lg:pb-16">
        <div className="mx-auto w-full max-w-[1040px]">{children}</div>
      </main>
      <nav aria-label="Secciones" className="lg:hidden fixed bottom-3 inset-x-3 z-40 bg-white/90 backdrop-blur-xl border border-linea rounded-[26px] shadow-flota mb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-5 h-[68px] px-1">
          {TABS.map(({ href, label, icon: I }) => (
            <li key={href}>
              <Link href={href} aria-current={active(href) ? "page" : undefined}
                className={cx("group h-full flex flex-col items-center justify-center gap-1 text-[11px] rounded-[20px] transition-colors",
                  active(href) ? "text-tinta font-semibold" : "text-tinta-3 font-medium")}>
                <span className={cx("grid place-items-center w-12 h-8 rounded-full transition-[background-color,transform] duration-200 ease-[var(--ease-salida)] group-active:scale-90",
                  active(href) && "bg-tinta text-white")}>
                  <I className="size-[20px]" strokeWidth={active(href) ? 2.3 : 1.9} />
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
  return <BusinessProvider><Shell>{children}</Shell></BusinessProvider>;
}
