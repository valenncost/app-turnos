"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarDays, Wallet, Users, Settings } from "lucide-react";
import { BusinessProvider, useBusiness } from "@/lib/useBusiness";
import { cx } from "@/components/ui";

const TABS = [
  { href: "/panel/", label: "Inicio", icon: Home },
  { href: "/panel/agenda/", label: "Agenda", icon: CalendarDays },
  { href: "/panel/cobros/", label: "Cobros", icon: Wallet },
  { href: "/panel/clientes/", label: "Clientes", icon: Users },
  { href: "/panel/ajustes/", label: "Ajustes", icon: Settings },
];

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { business, loading } = useBusiness();
  if (loading || !business) {
    return <div className="min-h-dvh grid place-items-center"><span className="size-6 rounded-full border-2 border-tinta border-t-transparent animate-spin" /></div>;
  }
  const active = (href: string) => (href === "/panel/" ? path === "/panel/" || path === "/panel" : path.startsWith(href.slice(0, -1)));
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="hidden lg:flex w-60 shrink-0 flex-col gap-1 p-4 border-r border-linea sticky top-0 h-dvh">
        <p className="px-3 py-4 font-semibold truncate">{business.name}</p>
        {TABS.map(({ href, label, icon: I }) => (
          <Link key={href} href={href} className={cx("flex items-center gap-3 h-11 px-3 rounded-xl text-[15px]",
            active(href) ? "bg-white border border-linea font-medium" : "text-tinta-2 hover:bg-white")}>
            <I className={cx("size-[18px]", active(href) && "text-acento")} /> {label}
          </Link>
        ))}
      </aside>
      <main className="flex-1 min-w-0 max-w-3xl mx-auto w-full px-5 pt-6 pb-32 lg:pb-12">{children}</main>
      <nav className="lg:hidden fixed bottom-3 inset-x-3 z-40 bg-white/95 backdrop-blur border border-linea rounded-[22px] shadow-[0_8px_30px_rgba(18,18,18,0.08)] pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-5 h-16">
          {TABS.map(({ href, label, icon: I }) => (
            <li key={href}>
              <Link href={href} className={cx("h-full flex flex-col items-center justify-center gap-1 text-[11px]",
                active(href) ? "text-tinta font-medium" : "text-gris")}>
                <I className={cx("size-[22px]", active(href) && "text-acento")} strokeWidth={active(href) ? 2.2 : 1.8} />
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
