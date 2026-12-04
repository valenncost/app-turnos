"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { loadAppointments, loadCatalog, loadHorarios, loadPayLines, loadPayments, vigentes, type Appointment, type Horarios, type PayLine, type Payment, type Professional } from "@/lib/data";
import { tramosDe } from "@/lib/agenda";
import { addDays, dayNum, localDate, money, plural, weekdayShort } from "@/lib/format";
import { anterior, diasDe, instantes, listaDias, rangoDe, rangoTexto, type Rango } from "@/lib/periodos";
import { resumir } from "@/lib/sueldos";
import { ICONO } from "@/lib/rubros";
import { Avatar, Card, Empty, Icon3D, Img, Money, PageHeader, Skeleton, cx } from "@/components/ui";
import { Aro, BarrasH, Delta, NavReportes, Reparto, Tendencia } from "@/components/graficos";
import { ElegirPeriodo } from "@/components/periodo";

const PERIODOS = ["semana", "treinta", "mes", "rango"] as const;
type Datos = { pagos: Payment[]; turnos: Appointment[]; lineas: PayLine[]; pros: Professional[]; horarios: Horarios; yaVenian: Set<string>; yaVenianAntes: Set<string> };
const ACTIVOS = ["reservado", "confirmado", "completado"];
const enRango = (iso: string, r: Rango) => { const d = localDate(new Date(iso)); return d >= r.desde && d <= r.hasta; };

/** Clientes que ya habían venido antes de una fecha (para separar nuevos de recurrentes) */
async function conHistoria(businessId: string, ids: string[], antesDe: string) {
  if (!ids.length) return new Set<string>();
  const { data } = await supabase.from("appointments").select("client_id").eq("business_id", businessId).eq("status", "completado")
    .lt("starts_at", antesDe).in("client_id", ids.slice(0, 300)).limit(5000);
  return new Set(((data ?? []) as { client_id: string }[]).map((x) => x.client_id));
}

function medir(d: Datos, r: Rango) {
  const pagos = vigentes(d.pagos).filter((p) => enRango(p.created_at, r));
  const turnos = d.turnos.filter((t) => enRango(t.starts_at, r));
  const validos = turnos.filter((t) => t.status !== "cancelado");
  const atendidos = turnos.filter((t) => t.status === "completado");
  const faltaron = turnos.filter((t) => t.status === "no_asistio").length;
  const ingresos = pagos.reduce((s, p) => s + Number(p.amount), 0);
  const clientes = new Set(atendidos.flatMap((t) => (t.client_id ? [t.client_id] : [])));
  // ocupación: minutos con turno sobre minutos de atención de cada persona activa
  const hoy = localDate();
  const dias = listaDias(r).filter((x) => x <= hoy);
  const activos = d.pros.filter((p) => p.active);
  const disponibles = dias.reduce((s, dia) => s + activos.reduce((s2, p) => s2 + tramosDe(d.horarios, p.id, dia).reduce((s3, [a, b]) => s3 + (b - a), 0), 0), 0);
  const ocupados = turnos.filter((t) => ACTIVOS.includes(t.status) && localDate(new Date(t.starts_at)) <= hoy)
    .reduce((s, t) => s + (new Date(t.ends_at).getTime() - new Date(t.starts_at).getTime()) / 60000, 0);
  const cerrados = atendidos.length + faltaron;
  return {
    ingresos, cobros: pagos.length, turnos: validos.length, atendidos: atendidos.length, ticket: pagos.length ? ingresos / pagos.length : 0,
    clientes, faltaron, tasaFaltas: cerrados ? (faltaron / cerrados) * 100 : 0, ocupacion: disponibles ? Math.min(100, (ocupados / disponibles) * 100) : 0,
    porDia: listaDias(r).map((dia) => pagos.filter((p) => localDate(new Date(p.created_at)) === dia).reduce((s, p) => s + Number(p.amount), 0)),
  };
}

function Dato({ l, v, children, nota }: { l: string; v: React.ReactNode; children?: React.ReactNode; nota?: string }) {
  return (
    <Card className="p-4 min-w-0">
      <p className="text-[12.5px] text-tinta-3 truncate">{l}</p>
      <p className="num text-[26px] font-semibold tracking-[-0.04em] leading-none mt-2 truncate">{v}</p>
      <p className="flex items-center gap-1.5 mt-2 min-h-[18px] text-[12px] text-tinta-3 truncate">{children}{nota && <span className="truncate">{nota}</span>}</p>
    </Card>
  );
}

export default function Analiticas() {
  const { business, gestor } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]>("treinta");
  const [propio, setPropio] = useState<Rango>({ desde: addDays(hoy, -13), hasta: hoy });
  const [d, setD] = useState<Datos | null>(null);
  const rango = useMemo(() => rangoDe(periodo, propio, hoy), [periodo, propio, hoy]);
  const antes = useMemo(() => anterior(rango), [rango]);

  const load = useCallback(async () => {
    const todo = { from: instantes(antes).from, to: instantes(rango).to };
    const [pagos, turnos, lineas, cat, horarios] = await Promise.all([
      loadPayments(b.id, todo.from, todo.to), loadAppointments(b.id, todo.from, todo.to), loadPayLines(b.id, { desde: rango.desde, hasta: rango.hasta }).catch(() => [] as PayLine[]),
      loadCatalog(b.id, true), loadHorarios(b.id),
    ]);
    const ids = (r: Rango) => [...new Set(turnos.filter((t) => t.status === "completado" && t.client_id && enRango(t.starts_at, r)).map((t) => t.client_id!))];
    const [yaVenian, yaVenianAntes] = await Promise.all([conHistoria(b.id, ids(rango), instantes(rango).from), conHistoria(b.id, ids(antes), instantes(antes).from)]);
    setD({ pagos, turnos, lineas, pros: cat.professionals, horarios, yaVenian, yaVenianAntes });
  }, [b.id, rango, antes]);
  useEffect(() => { if (gestor) { setD(null); load(); } }, [load, gestor]);

  const m = useMemo(() => (d ? { a: medir(d, rango), p: medir(d, antes) } : null), [d, rango, antes]);
  if (!gestor) return <Card className="max-w-[680px]"><Empty img={ICONO.candado} title="Las analíticas son del dueño" text="Tus números están en Caja y en Comisiones." /></Card>;

  const n = diasDe(rango);
  const etiquetas = listaDias(rango).map((x) => (n > 10 ? String(dayNum(x)) : `${weekdayShort(x)} ${dayNum(x)}`));
  const nuevos = m && d ? [...m.a.clientes].filter((c) => !d.yaVenian.has(c)).length : 0;
  const nuevosAntes = m && d ? [...m.p.clientes].filter((c) => !d.yaVenianAntes.has(c)).length : 0;
  const recurrentes = m ? m.a.clientes.size - nuevos : 0;
  const prod = d ? d.lineas.filter((l) => l.kind === "servicio" || l.kind === "producto") : [];
  const r = resumir(prod);
  const porPersona = d ? d.pros.map((p) => {
    const mias = prod.filter((l) => l.professional_id === p.id), x = resumir(mias);
    return { id: p.id, nombre: p.name, valor: x.produccion, nota: `${plural(x.n, "turno", "turnos")} · comisión ${money(x.comision)}`,
      extra: p.photo_url ? <Img src={p.photo_url} className="size-6 rounded-full object-cover shrink-0" /> : <Avatar name={p.name} size={24} /> };
  }).filter((x) => x.valor > 0).sort((a, z) => z.valor - a.valor) : [];
  const porServicio = (() => {
    const g = new Map<string, { n: number; plata: number }>();
    prod.filter((l) => l.kind === "servicio").forEach((l) => { const x = g.get(l.name) ?? { n: 0, plata: 0 }; g.set(l.name, { n: x.n + 1, plata: x.plata + l.amount }); });
    return [...g.entries()].map(([nombre, x]) => ({ id: nombre, nombre, valor: x.plata, nota: plural(x.n, "vez", "veces") })).sort((a, z) => z.valor - a.valor).slice(0, 6);
  })();
  const vendidoProductos = r.productos;

  return (
    <div className="space-y-5 max-w-[1040px]">
      <PageHeader eyebrow="Analíticas" title="Cómo viene el negocio" />
      <NavReportes activa="analiticas" />
      <div className="lg:max-w-[520px]"><ElegirPeriodo opciones={PERIODOS} value={periodo} onChange={setPeriodo} rango={propio} onRango={setPropio} /></div>

      {!m || !d ? (
        <div className="space-y-5" aria-busy="true"><Skeleton className="h-[330px] !rounded-[22px]" /><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[108px] !rounded-[22px]" />)}</div></div>
      ) : (
        <div className="space-y-5 animate-aparece">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden lg:col-span-4 flex flex-col" aria-label="Ingresos del período">
              <Icon3D src={ICONO.grafico} size={72} className="absolute -top-1 right-2 rotate-6 animate-flota" />
              <p className="text-[13px] text-white/60 num">Ingresos · {rangoTexto(rango)}</p>
              <Money value={m.a.ingresos} className="block text-[46px] mt-2" />
              <p className="mt-3 text-[13px] text-white/60 flex items-center gap-2">
                <span className="inline-flex items-center h-[24px] px-2 rounded-full bg-white/10"><Delta ahora={m.a.ingresos} antes={m.p.ingresos} className="!text-white" /></span>
                <span className="num truncate">antes {money(m.p.ingresos)}</span>
              </p>
              <dl className="grid grid-cols-2 gap-3 mt-auto pt-4 border-t border-white/10 max-lg:mt-5">
                <div><dt className="text-[12px] text-white/60">Por día</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(m.a.ingresos / n)}</dd></div>
                <div><dt className="text-[12px] text-white/60">Cobros</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{m.a.cobros}</dd></div>
              </dl>
            </section>
            <Card className="p-5 lg:col-span-8 min-w-0">
              <h2 className="subtitulo">Ingresos por día</h2>
              <p className="text-[13px] text-tinta-3 mb-4 num">Contra los {n} días anteriores ({rangoTexto(antes)})</p>
              <Tendencia etiquetas={etiquetas} actual={m.a.porDia} previo={m.p.porDia} />
            </Card>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Dato l="Turnos" v={m.a.turnos} nota={`${m.a.atendidos} atendidos`}><Delta ahora={m.a.turnos} antes={m.p.turnos} /></Dato>
            <Dato l="Ticket promedio" v={money(m.a.ticket)} nota="por cobro"><Delta ahora={m.a.ticket} antes={m.p.ticket} /></Dato>
            <Dato l="Clientes nuevos" v={nuevos} nota={`${recurrentes} que volvieron`}><Delta ahora={nuevos} antes={nuevosAntes} /></Dato>
            <Dato l="No vinieron" v={m.a.faltaron} nota={`${Math.round(m.a.tasaFaltas)}% de los turnos`}><Delta ahora={m.a.faltaron} antes={m.p.faltaron} invertido /></Dato>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <Card className="p-5">
              <h2 className="subtitulo">Agenda</h2>
              <p className="text-[13px] text-tinta-3 mb-4">Cuánto de tu horario estuvo ocupado y quiénes vinieron.</p>
              <div className="flex items-center gap-4">
                <Aro pct={m.a.ocupacion} />
                <div className="min-w-0">
                  <p className="font-semibold tracking-[-0.01em]">Ocupación</p>
                  <p className="text-[13px] text-tinta-3 flex items-center gap-1.5 flex-wrap"><Delta ahora={Math.round(m.a.ocupacion)} antes={Math.round(m.p.ocupacion)} /> <span className="num">antes {Math.round(m.p.ocupacion)}%</span></p>
                </div>
              </div>
              <div className="mt-5 pt-4 border-t border-linea">
                <p className="text-[13px] font-medium text-tinta-2 mb-2">Clientes atendidos · {m.a.clientes.size}</p>
                {m.a.clientes.size === 0 ? <p className="text-[14px] text-tinta-3">Todavía nadie con ficha en este período.</p> : (
                  <>
                    <div className="flex gap-[2px] h-3.5 rounded-[5px] overflow-hidden" aria-hidden>
                      {recurrentes > 0 && <span className="bg-tinta h-full" style={{ width: `${(recurrentes / m.a.clientes.size) * 100}%` }} />}
                      {nuevos > 0 && <span className="bg-tinta-3 h-full" style={{ width: `${(nuevos / m.a.clientes.size) * 100}%` }} />}
                    </div>
                    <dl className="flex gap-5 mt-2.5 text-[13px]">
                      <div className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-tinta" /><dt className="text-tinta-3">Recurrentes</dt><dd className="num font-semibold">{recurrentes}</dd></div>
                      <div className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-tinta-3" /><dt className="text-tinta-3">Nuevos</dt><dd className="num font-semibold">{nuevos}</dd></div>
                    </dl>
                  </>
                )}
              </div>
            </Card>
            <Card className="p-5">
              <h2 className="subtitulo">Reparto de lo producido</h2>
              <p className="text-[13px] text-tinta-3 mb-4 num">De {money(r.produccion)} en servicios atendidos y productos vendidos.</p>
              <Reparto vacio="Todavía no hay turnos atendidos en este período." partes={[
                { nombre: "Para el local", valor: r.produccion - r.comision - r.insumos, nota: "Lo que queda después de comisiones e insumos" },
                { nombre: "Comisiones", valor: r.comision, nota: "Lo que se lleva el equipo" },
                { nombre: "Insumos", valor: r.insumos, nota: "Costo interno de servicios y productos" },
              ]} />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <Card className="p-5">
              <h2 className="subtitulo">Producción por profesional</h2>
              <p className="text-[13px] text-tinta-3 mb-4">Servicios atendidos y productos que vendió cada uno.</p>
              <BarrasH filas={porPersona} vacio="Todavía no hay producción en este período." />
            </Card>
            <Card className="p-5">
              <h2 className="subtitulo">Servicios que más dejan</h2>
              <p className="text-[13px] text-tinta-3 mb-4 num">Por plata producida.{vendidoProductos > 0 ? ` Además, ${money(vendidoProductos)} en productos.` : ""}</p>
              <BarrasH filas={porServicio} vacio="Todavía no hay servicios atendidos en este período." />
            </Card>
          </div>
          <p className={cx("text-[12.5px] text-tinta-3 px-1")}>Ingresos = lo cobrado (sin anulados). Producción = turnos atendidos y productos vendidos, se hayan cobrado o no.</p>
        </div>
      )}
    </div>
  );
}
