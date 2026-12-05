"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MapPin, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cambiarSede, ROL, useBusiness, type Rol } from "@/lib/useBusiness";
import { money } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Aviso, Button, Card, Empty, Icon3D, Money, PageHeader, Sheet, Skeleton, Volver, btnBase, btnSize, btnVariant, cx } from "@/components/ui";
import { LogoSede } from "@/components/sedes";

type SedeResumen = {
  id: string; name: string; slug: string; rubro: string; logo_url: string | null; address: string | null; role: Rol;
  today: number; month: number; income_today: number; income_month: number; team: number; clients: number;
};
type Resumen = { brand: { id: string; name: string } | null; is_owner: boolean; cannot_add: string | null; sites: SedeResumen[] };

/** Panel central: todas las sedes de la marca con su resumen, y "Agregar sede" */
export default function Sedes() {
  const router = useRouter();
  const { business, sedes } = useBusiness();
  const b = business!;
  const [r, setR] = useState<Resumen | null | undefined>(undefined); // undefined = cargando, null = la base no tiene sedes todavía
  const [motivo, setMotivo] = useState<string | null>(null);

  useEffect(() => {
    supabase.rpc("brand_summary", { p_business: b.id }).then(({ data, error }) => {
      const d = data as Resumen | null;
      setR(error || !d ? null : { ...d, sites: (d.sites ?? []).map((x) => ({ ...x, income_today: Number(x.income_today), income_month: Number(x.income_month) })) });
    });
  }, [b.id]);

  const sitios = r?.sites ?? [];
  const total = sitios.reduce((s, x) => s + x.income_month, 0);
  const agregar = () => { if (r?.cannot_add) setMotivo(r.cannot_add); else router.push(`/onboarding/?sede=${b.id}`); };
  // sedes donde la cuenta atiende pero no gestiona: se puede entrar, sin números
  const otras = sedes.filter((s) => !sitios.some((x) => x.id === s.id));

  return (
    <div className="space-y-5">
      <div className="lg:hidden -mb-2"><Volver href="/panel/mas/">Más</Volver></div>
      <PageHeader eyebrow={r?.brand?.name ?? b.name} title="Sedes">
        {r?.is_owner && <Button size="sm" onClick={agregar}><Plus className="size-4" /> Agregar sede</Button>}
      </PageHeader>

      {r === undefined ? <div className="grid lg:grid-cols-2 gap-4" aria-busy="true"><Skeleton className="h-[236px] !rounded-[22px]" /><Skeleton className="h-[236px] !rounded-[22px] max-lg:hidden" /></div>
        : sitios.length === 0 && otras.length === 0 ? <Card><Empty img={ICONO.tienda} title="Acá vas a ver tus sedes" text="Cuando tengas más de un local, cada uno aparece con su resumen." /></Card>
        : (
          <>
            {sitios.length > 1 && (
              <section className="tarjeta-tinta rounded-[var(--radius-card)] p-5 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5" aria-label="Todas las sedes">
                <div className="col-span-2">
                  <p className="text-[13px] text-white/60">Cobrado este mes, entre todas</p>
                  <Money value={total} className="block text-[44px] mt-2" />
                </div>
                {[{ l: "Turnos hoy", v: sitios.reduce((s, x) => s + x.today, 0) }, { l: "Equipo", v: sitios.reduce((s, x) => s + x.team, 0) }].map((x) => (
                  <div key={x.l} className="self-end"><p className="text-[12px] text-white/60">{x.l}</p><p className="num text-[26px] font-semibold tracking-[-0.03em] leading-none mt-1.5">{x.v}</p></div>
                ))}
              </section>
            )}
            <ul className="grid lg:grid-cols-2 gap-4">
              {sitios.map((x, i) => {
                const actual = x.id === b.id;
                const parte = total > 0 ? Math.round((x.income_month / total) * 100) : 0;
                return (
                  <li key={x.id} style={{ "--i": i } as React.CSSProperties} className="escalona">
                    <Card className={cx("p-5 h-full flex flex-col", actual && "!border-tinta shadow-[0_0_0_1px_var(--color-tinta)]")}>
                      <div className="flex items-center gap-3.5">
                        <LogoSede s={x} size={52} />
                        <div className="flex-1 min-w-0">
                          <p className="flex items-center gap-2"><span className="text-[18px] font-semibold tracking-[-0.02em] truncate">{x.name}</span>{actual && <span className="shrink-0 h-[22px] px-2 rounded-full bg-tinta text-sobre text-[11px] font-semibold inline-flex items-center">Estás acá</span>}</p>
                          <p className="text-[13px] text-tinta-3 truncate flex items-center gap-1">{x.address ? <><MapPin className="size-3.5 shrink-0" />{x.address}</> : ROL[x.role].nombre}</p>
                        </div>
                      </div>
                      <dl className="grid grid-cols-4 gap-2 mt-5">
                        {[{ l: "Hoy", v: x.today, s: "turnos" }, { l: "Este mes", v: x.month, s: "turnos" }, { l: "Equipo", v: x.team, s: x.team === 1 ? "persona" : "personas" }, { l: "Clientes", v: x.clients, s: "en total" }].map((k) => (
                          <div key={k.l}><dt className="text-[12px] text-tinta-3">{k.l}</dt><dd className="num text-[24px] font-semibold tracking-[-0.03em] leading-none mt-1.5">{k.v}</dd><dd className="text-[11.5px] text-tinta-3 mt-1">{k.s}</dd></div>
                        ))}
                      </dl>
                      <div className="mt-5 pt-4 border-t border-linea">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="text-[13px] text-tinta-3">Cobrado este mes</p>
                          <p className="num font-semibold text-[17px] tracking-[-0.02em]">{money(x.income_month)}</p>
                        </div>
                        {sitios.length > 1 && (
                          <div className="h-1.5 mt-2.5 rounded-full bg-hueso-2" role="img" aria-label={`${parte} % de lo cobrado entre todas las sedes`}>
                            <div className="h-full rounded-full bg-tinta transition-[width] duration-700 ease-[var(--ease-salida)]" style={{ width: `${parte}%` }} />
                          </div>
                        )}
                        <p className="text-[12.5px] text-tinta-3 mt-2 num">Hoy: {money(x.income_today)}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-auto pt-4">
                        {actual ? <Link href="/panel/" className={cx(btnBase, btnSize.sm, btnVariant.primario)}>Ir a Inicio</Link>
                          : <Button size="sm" onClick={() => cambiarSede(x.id)}>Entrar <ArrowRight className="size-4" /></Button>}
                        <a href={`/r/${x.slug}`} target="_blank" rel="noreferrer" className={cx(btnBase, btnSize.sm, btnVariant.secundario)}>Ver web <ArrowUpRight className="size-4" /></a>
                      </div>
                    </Card>
                  </li>
                );
              })}
              {otras.map((s) => (
                <li key={s.id}>
                  <Card className="p-5 flex items-center gap-3.5">
                    <LogoSede s={s} size={52} />
                    <div className="flex-1 min-w-0"><p className="text-[18px] font-semibold tracking-[-0.02em] truncate">{s.name}</p><p className="text-[13px] text-tinta-3 truncate">{ROL[s.rol].nombre}{s.id === b.id ? " · estás acá" : ""}</p></div>
                    {s.id !== b.id && <Button size="sm" variant="secundario" onClick={() => cambiarSede(s.id)}>Entrar</Button>}
                  </Card>
                </li>
              ))}
            </ul>
            {r?.is_owner && sitios.length === 1 && (
              <Card className="p-5 flex flex-wrap items-center gap-4">
                <Icon3D src={ICONO.tienda} size={52} className="shrink-0" />
                <div className="flex-1 min-w-[220px]">
                  <p className="font-semibold text-[17px] tracking-[-0.02em]">¿Abrís otro local?</p>
                  <p className="text-[14px] text-tinta-3 mt-0.5">Cada sede tiene su agenda, su caja, su equipo y su web. Las ves todas desde acá, con un solo plan.</p>
                </div>
                <Button variant="secundario" onClick={agregar}><Plus className="size-4" /> Agregar sede</Button>
              </Card>
            )}
          </>
        )}

      <Sheet open={!!motivo} onClose={() => setMotivo(null)} title="Sumar otra sede"
        footer={<Link href="/panel/plan/" className={cx(btnBase, btnSize.lg, btnVariant.primario, "w-full")}>Ver planes <ArrowRight className="size-[18px]" /></Link>}>
        <div className="space-y-4">
          <Icon3D src={ICONO.tienda} size={64} />
          <p className="text-[16px] leading-snug">{motivo}</p>
          <Aviso>Con Multi-sede sumás todos los locales que quieras: cada uno con su agenda, caja, equipo y web, y un panel central para verlos juntos.</Aviso>
        </div>
      </Sheet>
    </div>
  );
}
