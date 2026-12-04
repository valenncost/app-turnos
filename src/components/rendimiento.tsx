"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadAppointments, loadPayments, vigentes, type Appointment, type Payment } from "@/lib/data";
import { addDays, dayNum, dayRange, localDate, money, plural, weekdayShort } from "@/lib/format";
import { useLive } from "@/lib/useLive";
import { Card, Money, Segmented, Skeleton, cx } from "./ui";

const VIVO = ["appointments", "payments"] as const;
type Vista = "ingresos" | "turnos" | "servicios";

/** Tope "redondo" para el eje (1, 2 o 5 × 10ⁿ) */
function tope(max: number) {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((k) => k * p).find((v) => v >= max)!;
}

/** Barras por día: una sola serie, con el valor al pasar el mouse o hacer foco */
function Barras({ dias, valores, fmt }: { dias: string[]; valores: number[]; fmt: (n: number) => string }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = tope(Math.max(...valores, 0));
  const hoy = localDate();
  const cada = dias.length > 10 ? 5 : 1;
  const corto = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} mil` : String(n));
  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between h-[168px] text-[11px] text-tinta-3 num text-right w-11 shrink-0 -mt-1.5" aria-hidden>
        <span>{corto(max)}</span><span>{corto(max / 2)}</span><span>0</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="relative h-[168px] border-b border-linea">
          <div aria-hidden className="absolute inset-x-0 top-0 border-t border-dashed border-linea" />
          <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-linea" />
          <ul className="absolute inset-0 flex gap-[2px]" aria-label="Valores por día" onMouseLeave={() => setSel(null)}>
            {dias.map((d, i) => {
              const v = valores[i], borde = i < 2 ? "left-0" : i > dias.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <li key={d} tabIndex={0} aria-label={`${weekdayShort(d)} ${dayNum(d)}: ${fmt(v)}`} onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onBlur={() => setSel(null)}
                  className={cx("relative flex-1 flex items-end justify-center rounded-t-[6px] outline-none transition-colors", sel === i && "bg-hueso")}>
                  <span className={cx("w-full max-w-[30px] rounded-t-[4px] bg-tinta transition-[height,opacity] duration-500 ease-[var(--ease-salida)]", sel !== null && sel !== i && "opacity-35", v === 0 && "!h-[2px] opacity-25")}
                    style={{ height: `${(v / max) * 100}%` }} />
                  {sel === i && (
                    <span role="tooltip" className={cx("absolute z-10 bottom-full mb-1.5 px-2.5 py-1.5 rounded-[10px] bg-tinta text-sobre text-[12px] leading-tight whitespace-nowrap shadow-flota pointer-events-none", borde)}>
                      <span className="block opacity-70 capitalize">{d === hoy ? "Hoy" : `${weekdayShort(d)} ${dayNum(d)}`}</span>
                      <span className="block num font-semibold text-[13px]">{fmt(v)}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex gap-[2px] mt-2 text-[11px] text-tinta-3 num" aria-hidden>
          {dias.map((d, i) => (
            <span key={d} className={cx("flex-1 text-center whitespace-nowrap overflow-visible", d === hoy && "text-tinta font-semibold")}>
              {(dias.length - 1 - i) % cada === 0 ? (dias.length > 10 ? dayNum(d) : `${weekdayShort(d)} ${dayNum(d)}`) : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Rendimiento({ businessId }: { businessId: string }) {
  const [n, setN] = useState<"7" | "30">("7");
  const [vista, setVista] = useState<Vista>("ingresos");
  const [datos, setDatos] = useState<{ pagos: Payment[]; turnos: Appointment[] } | null>(null);
  const hoy = localDate();
  const dias = useMemo(() => Array.from({ length: Number(n) }, (_, i) => addDays(hoy, i - Number(n) + 1)), [n, hoy]);

  const load = useCallback(async () => {
    const from = dayRange(dias[0]).from, to = dayRange(hoy).to;
    const [pagos, turnos] = await Promise.all([loadPayments(businessId, from, to), loadAppointments(businessId, from, to)]);
    setDatos({ pagos: vigentes(pagos), turnos });
  }, [businessId, dias, hoy]);
  useEffect(() => { load(); }, [load]);
  useLive(businessId, VIVO, load);

  const c = useMemo(() => {
    const porDia = (f: (d: string) => number) => dias.map(f);
    const pagos = datos?.pagos ?? [], turnos = (datos?.turnos ?? []).filter((t) => t.status !== "cancelado");
    const atendidos = turnos.filter((t) => t.status === "completado");
    const ingresos = porDia((d) => pagos.filter((p) => localDate(new Date(p.created_at)) === d).reduce((s, p) => s + Number(p.amount), 0));
    const cuenta = porDia((d) => turnos.filter((t) => localDate(new Date(t.starts_at)) === d).length);
    const m = new Map<string, { n: number; plata: number }>();
    atendidos.forEach((t) => { const x = m.get(t.service_name) ?? { n: 0, plata: 0 }; m.set(t.service_name, { n: x.n + 1, plata: x.plata + Number(t.price) }); });
    const total = ingresos.reduce((s, v) => s + v, 0);
    return { ingresos, cuenta, total, promedio: total / dias.length, atendidos: atendidos.length, servicios: [...m.entries()].sort((a, z) => z[1].n - a[1].n).slice(0, 5) };
  }, [datos, dias]);

  const kpi = "text-[12px] text-tinta-3";
  return (
    <Card className="p-5 lg:p-6 h-full">
      <div className="flex items-center justify-between gap-3">
        <h2 className="subtitulo">Rendimiento</h2>
        <div className="w-[230px]"><Segmented label="Período" value={n} onChange={setN} options={[{ value: "7", label: "Últimos 7 días" }, { value: "30", label: "30 días" }]} /></div>
      </div>
      <dl className="grid grid-cols-3 gap-4 mt-5">
        <div><dt className={kpi}>Ingresos</dt><dd className="mt-1.5"><Money value={c.total} className="text-[34px]" /></dd></div>
        <div><dt className={kpi}>Promedio por día</dt><dd className="mt-1.5"><Money value={c.promedio} className="text-[34px]" /></dd></div>
        <div><dt className={kpi}>Servicios atendidos</dt><dd className="num text-[34px] font-semibold tracking-[-0.04em] leading-none mt-1.5">{c.atendidos}</dd></div>
      </dl>
      <div className="mt-6 mb-5 max-w-[340px]">
        <Segmented label="Qué ver" value={vista} onChange={setVista} options={[{ value: "ingresos", label: "Ingresos" }, { value: "turnos", label: "Turnos" }, { value: "servicios", label: "Servicios" }]} />
      </div>
      {!datos ? <Skeleton className="h-[196px] !rounded-[14px]" />
        : vista === "ingresos" ? <Barras dias={dias} valores={c.ingresos} fmt={money} />
        : vista === "turnos" ? <Barras dias={dias} valores={c.cuenta} fmt={(v) => plural(v, "turno", "turnos")} />
        : c.servicios.length === 0 ? <p className="h-[196px] grid place-items-center text-[14px] text-tinta-3">Todavía no atendiste turnos en este período.</p>
        : (
          <ol className="space-y-3.5 min-h-[196px]">
            {c.servicios.map(([nombre, s]) => (
              <li key={nombre}>
                <div className="flex justify-between gap-3 text-[14px]"><span className="font-medium truncate">{nombre}</span><span className="num text-tinta-3 shrink-0">{plural(s.n, "vez", "veces")} · <span className="text-tinta font-semibold">{money(s.plata)}</span></span></div>
                <div className="h-2 mt-1.5 rounded-full bg-hueso-2"><div className="h-full rounded-full bg-tinta transition-[width] duration-500 ease-[var(--ease-salida)]" style={{ width: `${(s.n / c.servicios[0][1].n) * 100}%` }} /></div>
              </li>
            ))}
          </ol>
        )}
    </Card>
  );
}
