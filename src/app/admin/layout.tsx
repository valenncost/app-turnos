"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Layers, LayoutDashboard, Store } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ICONO } from "@/lib/rubros";
import { APP_NAME } from "@/lib/brand";
import { FullMessage, Skeleton, btnBase, btnSize, btnVariant, cx } from "@/components/ui";
import { Marca } from "@/components/marca";

const NAV = [
  { href: "/admin/", label: "Resumen", icon: LayoutDashboard, en: ["/admin/"] },
  { href: "/admin/negocios/", label: "Negocios", icon: Store, en: ["/admin/negocios/", "/admin/negocio/", "/admin/ver/"] },
  { href: "/admin/planes/", label: "Planes", icon: Layers, en: ["/admin/planes/"] },
];

/**
 * Admin de la plataforma. Solo entra quien está en `platform_admins`: para el resto esta ruta "no existe".
 * La pantalla no es la barrera: cada dato sale de una función admin_* que la base le niega a quien no es admin.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [estado, setEstado] = useState<"cargando" | "si" | "no">("cargando");
  const [mail, setMail] = useState("");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) { router.replace("/ingresar/"); return; }
      const { data: ok } = await supabase.rpc("is_platform_admin");
      if (!vivo) return;
      setMail(data.user.email ?? "");
      setEstado(ok === true ? "si" : "no");
    })();
    return () => { vivo = false; };
  }, [router]);
  useEffect(() => { document.title = `Admin · ${APP_NAME}`; }, [path]);

  if (estado === "cargando") return (
    <div className="max-w-[1100px] mx-auto px-5 pt-10 space-y-5" aria-busy="true">
      <Skeleton className="h-8 w-48" /><Skeleton className="h-[160px] !rounded-[22px]" /><Skeleton className="h-[320px] !rounded-[22px]" />
      <span className="sr-only" role="status">Cargando…</span>
    </div>
  );
  if (estado === "no") return (
    <FullMessage img={ICONO.lupa} title="No encontramos esta página" text="Puede que el link esté mal escrito o que ya no exista.">
      <Link href="/panel/" className={cx(btnBase, btnSize.md, btnVariant.primario)}>Ir a mi panel</Link>
    </FullMessage>
  );

  const activa = (n: (typeof NAV)[number]) => (n.href === "/admin/" ? path === "/admin/" || path === "/admin" : n.en.some((p) => path.startsWith(p.slice(0, -1))));
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="hidden lg:flex w-[232px] shrink-0 flex-col border-r border-linea sticky top-0 h-dvh px-3 py-5">
        <div className="flex items-center gap-2.5 px-2.5 mb-6">
          <Marca size={30} />
          <span className="h-[22px] px-2 rounded-full bg-hueso-2 text-[11px] font-semibold tracking-[0.04em] uppercase text-tinta-2 inline-flex items-center">Admin</span>
        </div>
        <nav aria-label="Admin" className="flex flex-col gap-0.5">
          {NAV.map((n) => {
            const on = activa(n);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
                className={cx("flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14.5px] transition-colors duration-150", on ? "bg-tinta text-sobre font-semibold" : "text-tinta-2 font-medium hover:bg-hueso-2")}>
                <n.icon className={cx("size-[18px]", on && "text-acento")} strokeWidth={on ? 2.3 : 1.9} /> {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-2">
          <p className="px-3 text-[12.5px] text-tinta-3 truncate" title={mail}>{mail}</p>
          <Link href="/panel/" className="flex items-center gap-3 h-11 px-3 rounded-[12px] text-[14.5px] font-medium text-tinta-2 hover:bg-hueso-2 transition-colors"><ArrowLeft className="size-[18px]" /> Volver a mi panel</Link>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="lg:hidden sticky top-0 z-30 bg-hueso/90 backdrop-blur-xl border-b border-linea">
          <div className="flex items-center gap-2.5 h-14 px-4">
            <Marca size={28} soloIsotipo />
            <span className="font-semibold tracking-[-0.02em]">Admin</span>
            <Link href="/panel/" className="ml-auto inline-flex items-center gap-1.5 h-11 px-2 text-[14px] font-medium text-tinta-2"><ArrowLeft className="size-4" /> Mi panel</Link>
          </div>
          <nav aria-label="Admin" className="flex px-2 pb-1.5 gap-1">
            {NAV.map((n) => {
              const on = activa(n);
              return <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cx("flex-1 h-11 grid place-items-center rounded-[12px] text-[14px] transition-colors", on ? "bg-tinta text-sobre font-semibold" : "text-tinta-2 font-medium")}>{n.label}</Link>;
            })}
          </nav>
        </header>
        <main className="px-4 sm:px-6 lg:px-10 pt-6 lg:pt-8 pb-20">
          <div className="mx-auto w-full max-w-[1180px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
