"use client";
import { localDate } from "@/lib/format";
import { PERIODO, type Periodo, type Rango } from "@/lib/periodos";
import { Input, Segmented } from "./ui";

/** Selector de período: opciones rápidas y, en "Rango", las dos fechas */
export function ElegirPeriodo<T extends Periodo>({ opciones, value, onChange, rango, onRango }: {
  opciones: readonly T[]; value: T; onChange: (p: T) => void; rango: Rango; onRango: (r: Rango) => void;
}) {
  const hoy = localDate();
  return (
    <div className="space-y-2.5">
      <Segmented label="Período" value={value} onChange={onChange} options={opciones.map((o) => ({ value: o, label: PERIODO[o] }))} />
      {value === "rango" && (
        <div className="grid grid-cols-2 gap-2.5 animate-aparece">
          <label className="block"><span className="sr-only">Desde</span><Input type="date" className="!h-11" value={rango.desde} max={rango.hasta || hoy} onChange={(e) => onRango({ ...rango, desde: e.target.value })} aria-label="Desde" /></label>
          <label className="block"><span className="sr-only">Hasta</span><Input type="date" className="!h-11" value={rango.hasta} min={rango.desde} max={hoy} onChange={(e) => onRango({ ...rango, hasta: e.target.value })} aria-label="Hasta" /></label>
        </div>
      )}
    </div>
  );
}
