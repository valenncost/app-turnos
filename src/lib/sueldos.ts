import { addDays } from "./format";
import type { Ciclo, PayLine, PaySettings } from "./data";

export const CICLO: Record<Ciclo, { nombre: string; cada: string }> = {
  semanal: { nombre: "Semanal", cada: "por semana" },
  quincenal: { nombre: "Quincenal", cada: "por quincena" },
  mensual: { nombre: "Mensual", cada: "por mes" },
};
export const SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
/** Lo que vale para quien todavía no tiene nada configurado */
export const SIN_AJUSTE: Omit<PaySettings, "professional_id"> = { service_pct: 0, product_pct: 0, cycle: "mensual", close_day: 0 };

const OFFSET = "-03:00";
const partes = (d: string) => ({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)), dia: Number(d.slice(8, 10)) });
const fecha = (y: number, m: number, dia: number) => {
  const f = new Date(Date.UTC(y, m - 1, 1));
  const ult = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
  return `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(dia, ult)).padStart(2, "0")}`;
};
const diaSemana = (d: string) => new Date(`${d}T12:00:00${OFFSET}`).getUTCDay();

/** Días en los que cierra el ciclo, alrededor de una fecha (ordenados) */
function cierres(ciclo: Ciclo, cierre: number, hoy: string): string[] {
  const { y, m } = partes(hoy);
  if (ciclo === "semanal") {
    const falta = (cierre - diaSemana(hoy) + 7) % 7;
    return [-7, 0, 7].map((k) => addDays(hoy, falta + k));
  }
  const out: string[] = [];
  for (const k of [-1, 0, 1]) {
    if (ciclo === "quincenal") {
      const d = Math.min(Math.max(cierre || 15, 1), 15);
      out.push(fecha(y, m + k, d), fecha(y, m + k, d + 15));
    } else out.push(fecha(y, m + k, cierre === 0 ? 31 : cierre));
  }
  return [...new Set(out)].sort();
}

/** Período en curso: desde el día siguiente al último cierre hasta el próximo cierre (incluido) */
export function periodoActual(ciclo: Ciclo, cierre: number, hoy: string) {
  const c = cierres(ciclo, cierre, hoy);
  const hasta = c.find((d) => d >= hoy)!;
  const antes = [...c].reverse().find((d) => d < hoy)!;
  return { desde: addDays(antes, 1), hasta };
}

/** "Cierra los sábados", "Cierra el 15 y el 30", "Cierra el último día del mes" */
export function cierreTexto(ciclo: Ciclo, cierre: number) {
  if (ciclo === "semanal") return `Cierra los ${SEMANA[cierre]?.toLowerCase() ?? "domingo"}${cierre === 0 || cierre === 6 ? "s" : ""}`;
  if (ciclo === "quincenal") { const d = Math.min(Math.max(cierre || 15, 1), 15); return `Cierra el ${d} y el ${d + 15}`; }
  return cierre === 0 ? "Cierra el último día del mes" : `Cierra el ${cierre} de cada mes`;
}

export type Resumen = { produccion: number; servicios: number; productos: number; comision: number; adelantos: number; descuentos: number; total: number; insumos: number; n: number };
export function resumir(lineas: PayLine[]): Resumen {
  const r: Resumen = { produccion: 0, servicios: 0, productos: 0, comision: 0, adelantos: 0, descuentos: 0, total: 0, insumos: 0, n: 0 };
  for (const l of lineas) {
    if (l.kind === "servicio") { r.servicios += l.amount; r.insumos += l.cost; r.comision += l.commission; r.n++; }
    else if (l.kind === "producto") { r.productos += l.amount; r.insumos += l.cost; r.comision += l.commission; }
    else if (l.kind === "adelanto") r.adelantos += l.amount;
    else r.descuentos += l.amount;
  }
  r.produccion = r.servicios + r.productos;
  r.total = r.comision - r.adelantos - r.descuentos;
  return r;
}
