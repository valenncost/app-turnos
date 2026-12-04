import { addDays, dayRange, localDate } from "./format";

/** Períodos de Reportes y Analíticas: fechas locales, las dos incluidas */
export type Periodo = "hoy" | "semana" | "treinta" | "mes" | "rango";
export const PERIODO: Record<Periodo, string> = { hoy: "Hoy", semana: "7 días", treinta: "30 días", mes: "Este mes", rango: "Rango" };
export type Rango = { desde: string; hasta: string };

export function rangoDe(p: Periodo, propio?: Rango | null, hoy = localDate()): Rango {
  if (p === "rango" && propio && propio.desde && propio.hasta) return propio.desde <= propio.hasta ? propio : { desde: propio.hasta, hasta: propio.desde };
  if (p === "semana") return { desde: addDays(hoy, -6), hasta: hoy };
  if (p === "treinta") return { desde: addDays(hoy, -29), hasta: hoy };
  if (p === "mes") return { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
  return { desde: hoy, hasta: hoy };
}
export const diasDe = (r: Rango) => Math.round((new Date(`${r.hasta}T12:00:00Z`).getTime() - new Date(`${r.desde}T12:00:00Z`).getTime()) / 86400000) + 1;
/** El período de la misma cantidad de días, justo antes */
export function anterior(r: Rango): Rango {
  const n = diasDe(r);
  return { desde: addDays(r.desde, -n), hasta: addDays(r.desde, -1) };
}
export const listaDias = (r: Rango) => Array.from({ length: diasDe(r) }, (_, i) => addDays(r.desde, i));
/** Instantes [from, to) que cubren el rango */
export const instantes = (r: Rango) => ({ from: dayRange(r.desde).from, to: dayRange(r.hasta).to });
/** "4 dic" o "28 nov – 4 dic" */
export function rangoTexto(r: Rango) {
  const f = (d: string) => new Date(`${d}T12:00:00-03:00`).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" }).replace(".", "");
  return r.desde === r.hasta ? f(r.desde) : `${f(r.desde)} – ${f(r.hasta)}`;
}
