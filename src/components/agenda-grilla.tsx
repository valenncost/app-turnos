"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Lock, Plus } from "lucide-react";
import type { Appointment, Block } from "@/lib/data";
import { horaCorta, minDelDia, type Tramo } from "@/lib/agenda";
import { timeOf } from "@/lib/format";
import { Avatar, Img, cx } from "./ui";

/** Una columna de la grilla: un profesional (vista Día) o un día (vista Semana) */
export type Columna = {
  id: string; titulo: string; sub?: string; foto?: string | null; conAvatar?: boolean;
  fecha: string; proId: string | null; esHoy: boolean;
  /** cuándo se atiende; fuera de eso va apagado */
  tramos: Tramo[];
  turnos: Appointment[]; bloqueos: Block[];
};

const HORA = 80; // px por hora: 15 min = 20 px
const PPM = HORA / 60;
const CANAL = 52; // columna de las horas

const ESTILO: Record<string, string> = {
  reservado: "bg-alerta-suave border-acento hover:brightness-[0.98]",
  confirmado: "bg-ok-suave border-ok hover:brightness-[0.98]",
  completado: "bg-hueso-2 border-tinta-3 text-tinta-2 hover:brightness-[0.98]",
  no_asistio: "bg-hueso border-gris text-tinta-3",
  cancelado: "bg-tarjeta border-mal text-mal border-dashed opacity-70",
};
export const LEYENDA = [
  { c: "bg-acento", l: "A confirmar" }, { c: "bg-ok", l: "Confirmado" }, { c: "bg-tinta-3", l: "Atendido" },
];

/** Reparte en carriles los turnos que se pisan (un cancelado que quedó abajo de otro, o varios profesionales en la semana) */
function carriles(turnos: Appointment[], fecha: string) {
  const items = turnos.map((t) => ({ t, a: minDelDia(t.starts_at, fecha), b: minDelDia(t.ends_at, fecha), carril: 0, de: 1 }))
    .sort((x, y) => x.a - y.a || y.b - x.b);
  let grupo: typeof items = [], fin = -1;
  const cerrar = () => { const n = Math.max(0, ...grupo.map((g) => g.carril)) + 1; grupo.forEach((g) => { g.de = n; }); grupo = []; };
  for (const it of items) {
    if (it.a >= fin && grupo.length) cerrar();
    const usados = new Set(grupo.filter((g) => g.b > it.a).map((g) => g.carril));
    let c = 0; while (usados.has(c)) c++;
    it.carril = c; grupo.push(it); fin = Math.max(fin, it.b);
  }
  if (grupo.length) cerrar();
  return items;
}

export function AgendaGrilla({ columnas, paso = 15, ahora, enCaja, verPro, onHueco, onTurno, onBloqueo }: {
  columnas: Columna[]; paso?: number; ahora: Date;
  /** con alto fijo y scroll propio (escritorio); si no, crece con la página (celu) */
  enCaja?: boolean;
  /** en cada turno, con quién es (semana de todo el equipo) */
  verPro?: boolean;
  onHueco: (col: Columna, min: number) => void; onTurno: (t: Appointment) => void; onBloqueo: (k: Block) => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [fantasma, setFantasma] = useState<{ col: string; min: number } | null>(null);

  // De qué hora a qué hora se dibuja: el horario del día, estirado si hay turnos por fuera
  const [desde, hasta] = useMemo(() => {
    let a = Infinity, b = -Infinity;
    for (const c of columnas) {
      for (const [x, y] of c.tramos) { a = Math.min(a, x); b = Math.max(b, y); }
      for (const t of c.turnos) { a = Math.min(a, minDelDia(t.starts_at, c.fecha)); b = Math.max(b, minDelDia(t.ends_at, c.fecha)); }
    }
    if (a === Infinity) { a = 9 * 60; b = 18 * 60; }
    return [Math.max(0, Math.floor(a / 60) * 60), Math.min(1440, Math.ceil(b / 60) * 60)];
  }, [columnas]);
  const alto = (hasta - desde) * PPM;
  const horas = Array.from({ length: (hasta - desde) / 60 + 1 }, (_, i) => desde + i * 60);
  const y = (min: number) => (Math.max(desde, Math.min(hasta, min)) - desde) * PPM;

  const hayHoy = columnas.some((c) => c.esHoy);
  const minAhora = hayHoy ? minDelDia(ahora.toISOString(), columnas.find((c) => c.esHoy)!.fecha) : -1;
  const lineaAhora = minAhora >= desde && minAhora <= hasta;

  // Al abrir o cambiar de día, la caja arranca cerca de "ahora" (o del primer turno)
  const clave = columnas.map((c) => c.id + c.fecha).join();
  useEffect(() => {
    if (!enCaja || !caja.current) return;
    const primero = Math.min(...columnas.flatMap((c) => c.turnos.map((t) => minDelDia(t.starts_at, c.fecha))), Infinity);
    const foco = lineaAhora ? minAhora - 90 : primero === Infinity ? desde : primero - 30;
    caja.current.scrollTop = Math.max(0, (foco - desde) * PPM);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, enCaja]);

  const minDe = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const m = desde + Math.floor((e.clientY - r.top) / PPM / paso) * paso;
    return Math.max(desde, Math.min(hasta - paso, m));
  };

  return (
    <div ref={caja} className={cx("relative bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] overflow-auto overscroll-contain", enCaja && "max-h-[max(440px,calc(100dvh-316px))]")}>
      <div className="grid min-w-fit" style={{ gridTemplateColumns: `${CANAL}px repeat(${columnas.length}, minmax(${columnas.length > 4 ? 132 : 150}px, 1fr))` }}>
        {/* Encabezado */}
        <div className="sticky top-0 left-0 z-30 bg-tarjeta border-b border-linea" />
        {columnas.map((c) => (
          <div key={c.id} className={cx("sticky top-0 z-20 border-b border-l border-linea px-3 h-[60px] flex items-center gap-2.5 min-w-0", c.esHoy && !c.conAvatar ? "bg-acento-suave" : "bg-tarjeta")}>
            {c.conAvatar && (c.foto ? <Img src={c.foto} className="size-8 rounded-full object-cover shrink-0" /> : <Avatar name={c.titulo} size={32} />)}
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold tracking-[-0.01em] truncate first-letter:uppercase">{c.titulo}</span>
              {c.sub && <span className="block text-[12px] text-tinta-3 truncate num">{c.sub}</span>}
            </span>
          </div>
        ))}

        {/* Horas */}
        <div className="sticky left-0 z-10 bg-tarjeta relative" style={{ height: alto + 24 }} aria-hidden>
          {horas.map((h) => (lineaAhora && Math.abs(h - minAhora) < 14 ? null : <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] text-tinta-3 num" style={{ top: y(h) + 12 }}>{horaCorta(h)}</span>))}
          {lineaAhora && <span className="absolute right-1 -translate-y-1/2 h-[18px] px-1.5 rounded-full bg-acento text-tinta text-[11px] font-semibold num grid place-items-center" style={{ top: y(minAhora) + 12 }}>{horaCorta(minAhora)}</span>}
        </div>

        {/* Columnas */}
        {columnas.map((c) => {
          const fuera: Tramo[] = [];
          let t = desde;
          for (const [a, b] of c.tramos) { if (a > t) fuera.push([t, a]); t = Math.max(t, b); }
          if (t < hasta) fuera.push([t, hasta]);
          return (
            <div key={c.id} className="relative border-l border-linea pt-3 pb-3" style={{ height: alto + 24 }}>
              <div className="relative h-full cursor-pointer" role="presentation"
                style={{ backgroundImage: "linear-gradient(to bottom, var(--color-linea) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-linea) 45%, transparent) 1px, transparent 1px)", backgroundSize: `100% ${HORA}px, 100% ${HORA}px`, backgroundPosition: `0 0, 0 ${HORA / 2}px` }}
                onClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.fondo) onHueco(c, minDe(e)); }}
                onMouseMove={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.fondo) setFantasma({ col: c.id, min: minDe(e) }); else setFantasma(null); }}
                onMouseLeave={() => setFantasma(null)}>
                <div aria-hidden className="absolute inset-x-0 bottom-0 border-b border-linea" />
                {/* fuera de horario (y recesos): apagado, pero se puede cargar igual */}
                {fuera.map(([a, b]) => <div key={a} data-fondo="1" className="absolute inset-x-0 bg-hueso-2/60" style={{ top: y(a), height: y(b) - y(a) }} />)}

                {fantasma?.col === c.id && (
                  <div aria-hidden className="absolute left-1 right-1 rounded-[8px] border border-dashed border-tinta/40 bg-tinta/[0.04] text-[11px] font-semibold text-tinta-2 num items-center gap-1 px-2 pointer-events-none hidden [@media(hover:hover)]:flex"
                    style={{ top: y(fantasma.min), height: paso * 2 * PPM }}>
                    <Plus className="size-3" />{horaCorta(fantasma.min)}
                  </div>
                )}

                {/* bloqueos: rayados */}
                {c.bloqueos.map((k) => {
                  const a = minDelDia(k.starts_at, c.fecha), b = minDelDia(k.ends_at, c.fecha);
                  if (b <= desde || a >= hasta) return null;
                  const h = y(b) - y(a);
                  return (
                    <button key={k.id} type="button" onClick={() => onBloqueo(k)} aria-label={`Bloqueo de ${timeOf(k.starts_at)} a ${timeOf(k.ends_at)}${k.reason ? `: ${k.reason}` : ""}`}
                      className="absolute left-0.5 right-0.5 rounded-[8px] border border-linea text-left px-2 flex items-start gap-1.5 text-[12px] font-medium text-tinta-3 overflow-hidden bg-[repeating-linear-gradient(135deg,var(--color-hueso),var(--color-hueso)_6px,var(--color-hueso-2)_6px,var(--color-hueso-2)_12px)] hover:border-gris transition-colors"
                      style={{ top: y(a), height: Math.max(h, 20), paddingTop: h >= 30 ? 6 : 2 }}>
                      <Lock className="size-3.5 shrink-0 mt-px" /><span className="truncate">{k.reason || "Bloqueado"}</span>
                    </button>
                  );
                })}

                {/* turnos */}
                {carriles(c.turnos, c.fecha).map(({ t, a, b, carril, de }) => {
                  const h = Math.max((b - a) * PPM - 2, 20);
                  const quien = t.clients?.name ?? "Cliente ocasional";
                  return (
                    <button key={t.id} type="button" onClick={() => onTurno(t)}
                      aria-label={`${timeOf(t.starts_at)}, ${quien}, ${t.service_name}`}
                      className={cx("absolute flex flex-col justify-start rounded-[8px] border-l-[3px] pl-2 pr-1.5 text-left overflow-hidden transition-[filter,box-shadow] duration-150 hover:shadow-flota hover:z-[5] focus-visible:z-[5]", ESTILO[t.status] ?? ESTILO.confirmado)}
                      style={{ top: y(a) + 1, height: h, left: `calc(${(carril / de) * 100}% + 2px)`, width: `calc(${100 / de}% - 4px)`, paddingTop: h >= 34 ? 4 : 1 }}>
                      <span className={cx("flex items-baseline gap-1.5 leading-[18px] min-w-0", t.status === "no_asistio" && "line-through decoration-1")}>
                        <span className="num text-[11px] font-semibold shrink-0">{timeOf(t.starts_at)}</span>
                        <span className="text-[13px] font-medium truncate">{quien}</span>
                      </span>
                      {h >= 34 && <span className="block text-[11.5px] leading-[15px] opacity-70 truncate">{t.service_name}{verPro && t.professionals?.name ? ` · ${t.professionals.name}` : ""}</span>}
                    </button>
                  );
                })}

                {c.esHoy && lineaAhora && (
                  <div aria-hidden className="absolute inset-x-0 z-[6] h-0 border-t-2 border-acento pointer-events-none" style={{ top: y(minAhora) - 1 }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
