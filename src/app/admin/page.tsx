"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { fechaCorta, relativo, type Resumen } from "@/lib/admin";
import { RUBROS } from "@/lib/rubros";
import { dayLong, plural } from "@/lib/format";
import { Aviso, Money, Skeleton, cx } from "@/components/ui";
import { BarrasH, Reparto } from "@/components/graficos";
import { Barras, Panel } from "@/components/admin";

const n = (v: number) => Number(v).toLocaleString("es-AR");

export default function AdminResumen() {
  const [r, setR] = useState<Resumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase.rpc("admin_overview").then(({ data, error: e }) => {
      if (e || !data) return setError(e ? errorMsg(e) : "No pudimos cargar el resumen");
      const d = data as Resumen;
      setR({ ...d, mrr: Number(d.mrr), by_plan: (d.by_plan ?? []).map((p) => ({ ...p, mrr: Number(p.mrr) })) });
    });
  }, []);

  const estados = r ? [
    { l: "Activos", v: r.active, d: "Pagan y están al día", q: "activo", punto: "bg-ok" },
    { l: "En prueba", v: r.trial, d: "Dentro de los 15 días", q: "prueba", punto: "bg-cielo" },
    { l: "Vencidos", v: r.expired, d: "Prueba o plan terminado", q: "vencido", punto: "bg-mal" },
    { l: "Pago pendiente", v: r.past_due, d: "No se pudo cobrar", q: "en_mora", punto: "bg-acento" },
    { l: "Bajas", v: r.canceled, d: "Dieron de baja el plan", q: "baja", punto: "bg-gris" },
    { l: "Suspendidos", v: r.suspended, d: "Frenados a mano", q: "suspendido", punto: "bg-mal" },
  ] : [];

  return (
    <div className="space-y-5">
      <header>
        <p className="eyebrow first-letter:uppercase">{dayLong(new Date().toISOString())}</p>
        <h1 className="titulo mt-1.5">Resumen</h1>
      </header>
      {error && <Aviso tono="mal">{error}</Aviso>}
      {!r ? !error && (
        <div className="space-y-4" aria-busy="true">
          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 gap-4"><Skeleton className="h-[188px] !rounded-[22px]" /><Skeleton className="h-[188px] !rounded-[22px] lg:col-span-2" /></div>
          <Skeleton className="h-[260px] !rounded-[18px]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 gap-4 items-stretch">
            <section className="tarjeta-tinta rounded-[var(--radius-card)] p-5 flex flex-col" aria-label="Ingreso mensual estimado">
              <p className="text-[13px] text-white/60">Ingreso mensual estimado (MRR)</p>
              <Money value={r.mrr} className="block text-[46px] mt-2" />
              <p className="text-[13.5px] text-white/60 mt-2 num">{plural(r.paying, "suscripción paga", "suscripciones pagas")}{r.paying > 0 ? ` · ${"$" + Math.round(r.mrr / r.paying).toLocaleString("es-AR")} en promedio` : ""}</p>
              <dl className="grid grid-cols-2 gap-3 mt-auto pt-4 border-t border-white/10">
                <div><dt className="text-[12px] text-white/60">Negocios</dt><dd className="num text-[22px] font-semibold tracking-[-0.02em] mt-0.5">{n(r.businesses)}</dd></div>
                <div><dt className="text-[12px] text-white/60">Altas en 30 días</dt><dd className="num text-[22px] font-semibold tracking-[-0.02em] mt-0.5">{n(r.signups_30d)}</dd></div>
              </dl>
            </section>
            <ul className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {estados.map((e) => (
                <li key={e.q}>
                  <Link href={`/admin/negocios/?estado=${e.q}`} className="group h-full flex flex-col bg-tarjeta border border-linea rounded-[18px] shadow-card p-4 min-h-[88px] transition-[border-color,box-shadow] duration-150 hover:border-gris hover:shadow-flota">
                    <span className="flex items-center gap-2 text-[13px] font-medium text-tinta-2"><span className={cx("size-2 rounded-full", e.punto)} />{e.l}<ChevronRight className="size-4 text-gris ml-auto transition-transform group-hover:translate-x-0.5" /></span>
                    <span className="num text-[30px] font-semibold tracking-[-0.04em] leading-none mt-2.5">{n(e.v)}</span>
                    <span className="text-[12px] text-tinta-3 mt-1.5 max-sm:hidden">{e.d}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 gap-4 items-start">
            <Panel titulo="Altas por semana" className="lg:col-span-2">
              <div className="px-5 pb-5 pt-3">
                <Barras datos={r.signups.map((s) => ({ etiqueta: fechaCorta(`${s.week}T12:00:00-03:00`), valor: s.n, detalle: `semana del ${fechaCorta(`${s.week}T12:00:00-03:00`)}` }))} />
                <p className="text-[12.5px] text-tinta-3 mt-3">Negocios creados en las últimas 12 semanas.</p>
              </div>
            </Panel>
            <Panel titulo="Uso de la plataforma">
              <dl className="px-5 pb-3 pt-2 divide-y divide-linea">
                {[
                  { l: "Turnos en total", v: r.appointments },
                  { l: "Turnos en 30 días", v: r.appointments_30d },
                  { l: "Reservados por la web (30 días)", v: r.web_30d },
                  { l: "Clientes cargados", v: r.clients },
                  { l: "Cuentas", v: r.accounts },
                ].map((x) => (
                  <div key={x.l} className="flex items-baseline justify-between gap-4 py-2.5">
                    <dt className="text-[14px] text-tinta-2">{x.l}</dt><dd className="num font-semibold text-[16px] tracking-[-0.01em]">{n(x.v)}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 gap-4 items-start">
            <Panel titulo="Pruebas que vencen pronto" accion={<Link href="/admin/negocios/?estado=prueba" className="text-[13px] font-medium text-tinta-2 hover:text-tinta inline-flex items-center min-h-11">Ver todas</Link>}>
              {r.trials_ending.length === 0 ? <p className="px-5 pb-5 pt-1 text-[14px] text-tinta-3">Ninguna prueba vence en los próximos 5 días.</p> : (
                <ul className="px-2 pb-2">
                  {r.trials_ending.map((t) => (
                    <li key={t.id}>
                      <Link href={`/admin/negocio/?id=${t.id}`} className="flex items-center gap-3 px-3 min-h-[52px] rounded-[12px] hover:bg-hueso-2/60 transition-colors">
                        <span className="flex-1 min-w-0 font-medium truncate">{t.name}</span>
                        <span className="text-[13px] text-alerta font-medium num whitespace-nowrap">{relativo(t.trial_ends_at)}</span>
                        <ChevronRight className="size-4 text-gris" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel titulo="Por plan">
              <div className="px-5 pb-5 pt-3"><Reparto fmt={(v) => String(v)} partes={r.by_plan.map((p) => ({ nombre: p.plan, valor: p.n, nota: "$" + Math.round(p.mrr).toLocaleString("es-AR") + " por mes" }))} vacio="Todavía no hay suscripciones pagas." /></div>
            </Panel>
            <Panel titulo="Por rubro">
              <div className="px-5 pb-5 pt-3"><BarrasH fmt={(v) => String(v)} filas={r.by_rubro.slice(0, 6).map((x) => ({ id: x.rubro, nombre: RUBROS.find((y) => y.id === x.rubro)?.label ?? x.rubro, valor: x.n }))} vacio="Todavía no hay negocios." /></div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
