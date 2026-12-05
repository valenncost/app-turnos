"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { money } from "@/lib/format";
import { cx } from "./ui";

/* Gráficos del panel (ver style.md → Gráficos). SVG propio, sin librerías:
   una serie en tinta; si se compara, el período anterior va punteado y en gris. */

/** Ancho en px de un elemento (los SVG se dibujan a tamaño real para que el texto no se deforme) */
function useAnchoDe<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Tope "redondo" para el eje (1, 2, 2.5 o 5 × 10ⁿ) */
export function tope(max: number) {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= max)!;
}
export const cortoNum = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M` : n >= 1000 ? `${(n / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} mil` : String(Math.round(n)));

/* ---------- Cambio contra el período anterior ---------- */
export function Delta({ ahora, antes, invertido, className }: { ahora: number; antes: number; invertido?: boolean; className?: string }) {
  if (!antes && !ahora) return <span className={cx("inline-flex items-center gap-0.5 text-[12px] font-medium text-tinta-3", className)}><Minus className="size-3" /> sin datos</span>;
  if (!antes) return <span className={cx("inline-flex items-center text-[12px] font-semibold text-tinta-3", className)}>nuevo</span>;
  const pct = Math.round(((ahora - antes) / antes) * 100);
  const sube = pct > 0, igual = pct === 0;
  const bien = igual ? null : sube !== !!invertido;
  const I = igual ? Minus : sube ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx("inline-flex items-center gap-0.5 text-[12px] font-semibold num whitespace-nowrap", bien === null ? "text-tinta-3" : bien ? "text-ok" : "text-mal", className)}
      aria-label={`${igual ? "Igual" : sube ? "Subió" : "Bajó"} ${Math.abs(pct)}% contra el período anterior`}>
      <I className="size-3.5" strokeWidth={2.4} />{Math.abs(pct)}%
    </span>
  );
}

/* ---------- Tendencia: línea del período contra el anterior ---------- */
export function Tendencia({ etiquetas, actual, previo, fmt = money, alto = 208 }: {
  etiquetas: string[]; actual: number[]; previo?: number[]; fmt?: (n: number) => string; alto?: number;
}) {
  const [ref, w] = useAnchoDe<HTMLDivElement>();
  const [sel, setSel] = useState<number | null>(null);
  const id = useId();
  const n = actual.length;
  const izq = 44, der = 10, arriba = 10, abajo = 24;
  const max = tope(Math.max(...actual, ...(previo ?? []), 0));
  const W = Math.max(0, w - izq - der), H = alto - arriba - abajo;
  const x = (i: number) => izq + (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v: number) => arriba + H - (v / max) * H;
  const linea = (vs: number[]) => vs.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const cada = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 56))));
  function mover(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left - izq;
    setSel(Math.max(0, Math.min(n - 1, Math.round(n <= 1 ? 0 : (px / W) * (n - 1)))));
  }
  const tipX = sel === null ? 0 : x(sel);
  return (
    <div>
      {previo && (
        <ul className="flex items-center gap-4 text-[12px] text-tinta-3 mb-3">
          <li className="inline-flex items-center gap-1.5"><span className="w-4 h-[2px] rounded-full bg-tinta" />Este período</li>
          <li className="inline-flex items-center gap-1.5"><span className="w-4 border-t-[1.5px] border-dashed border-gris" />El anterior</li>
        </ul>
      )}
      <div ref={ref} className="relative select-none touch-pan-y" style={{ height: alto }} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setSel(null)}>
        {w > 0 && (
          <svg width={w} height={alto} role="img" aria-label="Evolución por día" className="block overflow-visible">
            <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--color-tinta)" stopOpacity="0.10" /><stop offset="1" stopColor="var(--color-tinta)" stopOpacity="0" /></linearGradient></defs>
            {[0, 0.5, 1].map((k) => (
              <g key={k}>
                <line x1={izq} x2={w - der} y1={y(max * k)} y2={y(max * k)} stroke="var(--color-linea)" strokeDasharray={k === 0 ? undefined : "3 4"} />
                <text x={izq - 8} y={y(max * k) + 4} textAnchor="end" className="num" fontSize="11" fill="var(--color-tinta-3)">{cortoNum(max * k)}</text>
              </g>
            ))}
            {etiquetas.map((t, i) => ((n - 1 - i) % cada === 0 ? <text key={i} x={x(i)} y={alto - 6} textAnchor={i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle"} className="num" fontSize="11" fill="var(--color-tinta-3)">{t}</text> : null))}
            {previo && n > 1 && <path d={linea(previo)} fill="none" stroke="var(--color-gris)" strokeWidth="1.5" strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />}
            {n > 1 && <path d={`${linea(actual)} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${id})`} />}
            {n > 1 ? <path d={linea(actual)} fill="none" stroke="var(--color-tinta)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              : <circle cx={x(0)} cy={y(actual[0] ?? 0)} r="5" fill="var(--color-tinta)" />}
            {sel !== null && (
              <g>
                <line x1={tipX} x2={tipX} y1={arriba} y2={arriba + H} stroke="var(--color-gris)" strokeWidth="1" />
                {previo && <circle cx={tipX} cy={y(previo[sel] ?? 0)} r="4" fill="var(--color-tarjeta)" stroke="var(--color-gris)" strokeWidth="1.5" />}
                <circle cx={tipX} cy={y(actual[sel])} r="5" fill="var(--color-tinta)" stroke="var(--color-tarjeta)" strokeWidth="2" />
              </g>
            )}
          </svg>
        )}
        {sel !== null && w > 0 && (
          <div role="tooltip" className="absolute z-10 top-0 px-2.5 py-1.5 rounded-[10px] bg-tinta text-sobre text-[12px] leading-tight whitespace-nowrap shadow-flota pointer-events-none"
            style={tipX > w / 2 ? { right: w - tipX + 10 } : { left: tipX + 10 }}>
            <span className="block opacity-70 capitalize">{etiquetas[sel]}</span>
            <span className="block num font-semibold text-[13px]">{fmt(actual[sel])}</span>
            {previo && <span className="block num opacity-70">antes {fmt(previo[sel] ?? 0)}</span>}
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>Valores por día</caption>
        <thead><tr><th>Día</th><th>Este período</th>{previo && <th>El anterior</th>}</tr></thead>
        <tbody>{etiquetas.map((t, i) => <tr key={i}><td>{t}</td><td>{fmt(actual[i])}</td>{previo && <td>{fmt(previo[i] ?? 0)}</td>}</tr>)}</tbody>
      </table>
    </div>
  );
}

/* ---------- Barras horizontales: ranking (por persona, por servicio) ---------- */
export type FilaBarra = { id: string; nombre: string; valor: number; nota?: string; extra?: React.ReactNode };
export function BarrasH({ filas, fmt = money, vacio }: { filas: FilaBarra[]; fmt?: (n: number) => string; vacio: string }) {
  const max = Math.max(...filas.map((f) => f.valor), 0);
  if (!filas.length || max <= 0) return <p className="text-[14px] text-tinta-3 py-6">{vacio}</p>;
  return (
    <ul className="space-y-3.5">
      {filas.map((f) => (
        <li key={f.id}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 flex items-center gap-2 text-[14.5px] font-medium">{f.extra}<span className="truncate">{f.nombre}</span></span>
            <span className="shrink-0 text-right"><span className="num text-[14.5px] font-semibold tracking-[-0.01em]">{fmt(f.valor)}</span>{f.nota && <span className="num text-[12px] text-tinta-3 ml-2">{f.nota}</span>}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-[4px] bg-hueso-2/80 overflow-hidden" aria-hidden>
            <div className="h-full rounded-r-[4px] bg-tinta transition-[width] duration-700 ease-[var(--ease-salida)]" style={{ width: `${Math.max(1.5, (f.valor / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Reparto: una barra partida, con su leyenda ---------- */
const TONOS = ["bg-tinta", "bg-tinta-3", "bg-gris/60", "bg-linea"];
export function Reparto({ partes, vacio, fmt = money }: { partes: { nombre: string; valor: number; nota?: string }[]; vacio: string; fmt?: (n: number) => string }) {
  const total = partes.reduce((s, p) => s + Math.max(0, p.valor), 0);
  if (total <= 0) return <p className="text-[14px] text-tinta-3 py-6">{vacio}</p>;
  return (
    <div>
      <div className="flex gap-[2px] h-3.5 rounded-[5px] overflow-hidden" role="img" aria-label={partes.map((p) => `${p.nombre}: ${Math.round((Math.max(0, p.valor) / total) * 100)}%`).join(", ")}>
        {partes.map((p, i) => (p.valor > 0 ? <span key={p.nombre} className={cx("h-full first:rounded-l-[5px] last:rounded-r-[5px] transition-[width] duration-700 ease-[var(--ease-salida)]", TONOS[i % TONOS.length])} style={{ width: `${(p.valor / total) * 100}%` }} /> : null))}
      </div>
      <dl className="mt-4 divide-y divide-linea">
        {partes.map((p, i) => (
          <div key={p.nombre} className="flex items-center gap-3 py-2.5">
            <span className={cx("size-2.5 rounded-[3px] shrink-0", TONOS[i % TONOS.length])} aria-hidden />
            <dt className="flex-1 min-w-0"><span className="block text-[14.5px] font-medium truncate">{p.nombre}</span>{p.nota && <span className="block text-[12px] text-tinta-3 truncate">{p.nota}</span>}</dt>
            <dd className="text-right shrink-0"><span className="num block text-[14.5px] font-semibold tracking-[-0.01em]">{fmt(p.valor)}</span><span className="num block text-[12px] text-tinta-3">{Math.round((Math.max(0, p.valor) / total) * 100)}%</span></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ---------- Aro: un porcentaje (ocupación) ---------- */
export function Aro({ pct, size = 76, children }: { pct: number; size?: number; children?: React.ReactNode }) {
  const r = (size - 9) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return (
    <span className="relative inline-grid place-items-center shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(p)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-hueso-2)" strokeWidth="7" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-tinta)" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} className="transition-[stroke-dasharray] duration-700 ease-[var(--ease-salida)]" />
      </svg>
      <span className="absolute num text-[15px] font-semibold tracking-[-0.02em]">{children ?? `${Math.round(p)}%`}</span>
    </span>
  );
}

/* ---------- Reportes ↔ Analíticas ---------- */
export function NavReportes({ activa }: { activa: "reportes" | "analiticas" }) {
  const items = [{ k: "reportes", href: "/panel/reportes/", l: "Ventas" }, { k: "analiticas", href: "/panel/analiticas/", l: "Analíticas" }] as const;
  return (
    <nav aria-label="Reportes" className="flex p-1 rounded-[14px] bg-hueso-2 w-full sm:w-[320px]">
      {items.map((x) => (
        <Link key={x.k} href={x.href} aria-current={activa === x.k ? "page" : undefined}
          className={cx("flex-1 h-10 grid place-items-center rounded-[10px] text-[14px] font-medium transition-[background-color,color,box-shadow] duration-200",
            activa === x.k ? "bg-tarjeta text-tinta shadow-[0_1px_3px_rgba(18,18,18,0.12)]" : "text-tinta-3 hover:text-tinta")}>{x.l}</Link>
      ))}
    </nav>
  );
}
