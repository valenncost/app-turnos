"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Eye } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import type { Vistazo } from "@/lib/admin";
import { RUBROS, ICONO } from "@/lib/rubros";
import { horariosAgrupados } from "@/lib/sitio";
import { dayLong, duration, localDate, money, plural, timeOf, weekdayShort, dayNum } from "@/lib/format";
import { Avatar, Aviso, Empty, FullMessage, Img, Money, Skeleton, StatusPill, Volver, btnBase, btnSize, btnVariant, cx } from "@/components/ui";
import { LogoNegocio, Panel } from "@/components/admin";

/** "Ver como": lo que el negocio ve en su Inicio, resumido y solo para mirar, con su web al lado */
export default function AdminVer() {
  const [d, setD] = useState<Vistazo | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) { setD(null); return; }
    supabase.rpc("admin_peek", { p_id: id }).then(({ data, error: e }) => {
      if (e) setError(errorMsg(e));
      const v = data as Vistazo | null;
      setD(v ? { ...v, stats: { ...v.stats, income_today: Number(v.stats.income_today), income_month: Number(v.stats.income_month) } } : null);
    });
  }, []);

  if (d === undefined) return <div className="space-y-4" aria-busy="true"><Skeleton className="h-6 w-28" /><Skeleton className="h-[64px] !rounded-[18px]" /><Skeleton className="h-[420px] !rounded-[18px]" /></div>;
  if (!d) return <FullMessage img={ICONO.lupa} title="No encontramos ese negocio" text={error ?? "Puede que lo hayan eliminado."}><Link href="/admin/negocios/" className={cx(btnBase, btnSize.md, btnVariant.primario)}>Volver a Negocios</Link></FullMessage>;

  const b = d.business;
  const hoy = localDate();
  const activos = d.today.filter((t) => t.status !== "cancelado" && t.status !== "no_asistio");
  const max = Math.max(1, ...d.week.map((w) => w.n));
  const horarios = horariosAgrupados(d.hours);
  return (
    <div className="space-y-5">
      <Volver href={`/admin/negocio/?id=${b.id}`}>{b.name}</Volver>
      <div className="flex items-center gap-3 rounded-[16px] bg-cielo-suave text-cielo border border-cielo/15 pl-3.5 pr-2 min-h-[52px] -mt-2">
        <Eye className="size-[18px] shrink-0" />
        <p className="flex-1 text-[14px] font-medium leading-snug py-2">Estás viendo el panel de {b.name} como lo ve su dueño. Solo lectura: acá no se cambia nada.</p>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          <header className="flex flex-wrap items-center gap-3.5">
            <LogoNegocio logo={b.logo_url} rubro={b.rubro} size={52} />
            <div className="min-w-[180px] flex-1">
              <p className="eyebrow first-letter:uppercase">{dayLong(new Date().toISOString())}</p>
              <h1 className="text-[26px] font-semibold tracking-[-0.035em] leading-tight truncate">{b.name}</h1>
            </div>
            <a href={`/r/${b.slug}`} target="_blank" rel="noreferrer" className={cx(btnBase, btnSize.sm, btnVariant.secundario, "shrink-0 max-sm:w-full")}>Abrir su web <ArrowUpRight className="size-4" /></a>
          </header>

          <div className="grid sm:grid-cols-[1.1fr_1fr] gap-4">
            <section className="tarjeta-tinta rounded-[var(--radius-card)] p-5" aria-label="Cobrado hoy">
              <p className="text-[13px] text-white/60">Cobrado hoy</p>
              <Money value={d.stats.income_today} className="block text-[44px] mt-2" />
              <dl className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-white/10">
                <div><dt className="text-[12px] text-white/60">Este mes</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(d.stats.income_month)}</dd></div>
                <div><dt className="text-[12px] text-white/60">Turnos del mes</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{d.stats.month}</dd></div>
              </dl>
            </section>
            <Panel titulo="Turnos por día">
              <div className="px-5 pb-4 pt-3">
                <div className="flex items-end gap-1 h-[92px]" role="img" aria-label={d.week.map((w) => `${w.day}: ${w.n}`).join(", ")}>
                  {d.week.map((w) => (
                    <div key={w.day} className="flex-1 h-full flex flex-col items-center justify-end gap-1" title={`${plural(w.n, "turno", "turnos")}`}>
                      <span className={cx("w-full rounded-t-[4px]", w.day === hoy ? "bg-acento" : w.day > hoy ? "bg-gris/50" : "bg-tinta")} style={{ height: w.n ? `${Math.max(6, (w.n / max) * 100)}%` : 2 }} />
                    </div>
                  ))}
                </div>
                <div className="flex gap-1 mt-1.5">{d.week.map((w) => <span key={w.day} className={cx("flex-1 text-center text-[10.5px] num", w.day === hoy ? "font-semibold text-tinta" : "text-tinta-3")}>{dayNum(w.day)}</span>)}</div>
                <p className="text-[12.5px] text-tinta-3 mt-2.5 num">{plural(d.stats.upcoming, "turno", "turnos")} por venir · {d.stats.clients} clientes ({d.stats.new_clients_30d} nuevos en 30 días)</p>
              </div>
            </Panel>
          </div>

          <Panel titulo={`Hoy · ${plural(activos.length, "turno", "turnos")}`}>
            {d.today.length === 0 ? <Empty img={ICONO.calendario} title="Hoy no tiene turnos" text="Cuando cargue o le reserven, aparecen acá." /> : (
              <ul className="divide-y divide-linea mt-1.5 border-t border-linea">
                {d.today.map((t, i) => (
                  <li key={i} className="flex items-center gap-3.5 px-5 min-h-[64px] py-2">
                    <span className="num font-semibold text-[16px] w-12 shrink-0">{timeOf(t.starts_at)}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium truncate">{t.client ?? "Cliente ocasional"}{t.source === "web" && <span className="ml-2 text-[11px] font-semibold text-tinta-3 uppercase tracking-[0.06em]">web</span>}</span>
                      <span className="block text-[13px] text-tinta-3 truncate num">{t.service} · {money(t.price)}{t.professional ? ` · con ${t.professional}` : ""}</span>
                    </span>
                    <StatusPill status={t.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <div className="grid sm:grid-cols-2 gap-4 items-start">
            <Panel titulo={`Equipo · ${d.team.length}`}>
              <ul className="px-5 pt-1 pb-3 divide-y divide-linea">
                {d.team.map((p) => (
                  <li key={p.name} className="flex items-center gap-3 py-2.5">
                    {p.photo_url ? <Img src={p.photo_url} className="size-9 rounded-full object-cover" /> : <Avatar name={p.name} size={36} />}
                    <span className="flex-1 min-w-0 font-medium truncate">{p.name}</span>
                    <span className="text-[12.5px] text-tinta-3">{!p.active ? "Inactivo" : p.linked ? "Con cuenta" : "Sin cuenta"}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel titulo={`Servicios · ${d.services.filter((s) => s.active).length}`}>
              <ul className="px-5 pt-1 pb-3 divide-y divide-linea">
                {d.services.slice(0, 8).map((s) => (
                  <li key={s.name} className={cx("flex items-baseline justify-between gap-3 py-2.5 text-[14.5px]", !s.active && "opacity-50")}>
                    <span className="min-w-0"><span className="block font-medium truncate">{s.name}</span><span className="block text-[12.5px] text-tinta-3">{duration(s.duration_min)}</span></span>
                    <span className="num font-semibold">{money(s.price)}</span>
                  </li>
                ))}
                {d.services.length > 8 && <li className="py-2.5 text-[13px] text-tinta-3">y {d.services.length - 8} más</li>}
                {d.services.length === 0 && <li className="py-2.5 text-[14px] text-tinta-3">No cargó servicios.</li>}
              </ul>
            </Panel>
          </div>

          <Panel titulo="Horarios">
            {horarios.length === 0 ? <p className="px-5 pb-5 pt-1 text-[14px] text-tinta-3">No cargó horarios.</p> : (
              <dl className="px-5 pt-1 pb-3 divide-y divide-linea text-[14.5px]">
                {horarios.map((g) => <div key={g.dias} className="flex justify-between gap-4 py-2.5"><dt>{g.dias}</dt><dd className="num text-tinta-2 text-right">{g.rangos.length ? g.rangos.join(" · ") : "Cerrado"}</dd></div>)}
              </dl>
            )}
          </Panel>
          {!b.online_booking && <Aviso tono="alerta">Su web hoy no toma reservas online (las apagó o el plan no está al día).</Aviso>}
        </div>

        {/* Su web, como la ve un cliente en el celu */}
        <aside className="max-xl:hidden sticky top-6">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-tinta-3 mb-2.5">Su web</p>
          <div className="rounded-[36px] border border-linea bg-tarjeta shadow-flota p-2.5">
            <iframe title={`Web de ${b.name}`} src={`/r/${b.slug}`} loading="lazy" className="w-full h-[640px] rounded-[26px] border-0 bg-hueso" />
          </div>
          <p className="text-[12.5px] text-tinta-3 mt-2.5 text-center">{weekdayShort(hoy)} {dayNum(hoy)} · /r/{b.slug} · {RUBROS.find((r) => r.id === b.rubro)?.label ?? b.rubro}</p>
        </aside>
      </div>
    </div>
  );
}
