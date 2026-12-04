"use client";
import { Copy, Plus, Trash2 } from "lucide-react";
import { aHora, aMin, diaMal, type DiaHorario, type Semana } from "@/lib/agenda";
import { Button, IconButton, Toggle, cx } from "@/components/ui";

export const DIAS = [{ n: 1, l: "Lunes" }, { n: 2, l: "Martes" }, { n: 3, l: "Miércoles" }, { n: 4, l: "Jueves" }, { n: 5, l: "Viernes" }, { n: 6, l: "Sábado" }, { n: 0, l: "Domingo" }];
const OPCIONES = Array.from({ length: 96 }, (_, i) => aHora(i * 15));

/** Hora en 24 h, de a 15 minutos. Un select y no un input de hora: se ve igual en todos los navegadores (sin a. m. / p. m.). */
function Hora({ value, onChange, label, mal }: { value: string; onChange: (v: string) => void; label: string; mal?: boolean }) {
  const ops = OPCIONES.includes(value) ? OPCIONES : [...OPCIONES, value].sort();
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className={cx("h-11 w-[98px] pl-3 pr-1 rounded-xl border bg-tarjeta num font-medium outline-none transition-[border-color] hover:border-gris focus:border-tinta", mal ? "border-mal" : "border-linea")}>
      {ops.map((o) => <option key={o} value={o}>{o.replace(/^0/, "")}</option>)}
    </select>
  );
}

/** Un receso razonable para ese día: 13 a 14 si entra; si no, una hora después del último */
function recesoNuevo(d: DiaHorario) {
  const a = aMin(d.abre), b = aMin(d.cierra);
  if (d.recesos.length === 0 && a <= 12 * 60 && b >= 15 * 60) return { desde: "13:00", hasta: "14:00" };
  const ult = d.recesos.length ? Math.max(...d.recesos.map((r) => aMin(r.hasta))) : a;
  const desde = Math.max(a + 30, Math.min(Math.ceil((ult + 60) / 30) * 30, b - 90));
  return { desde: aHora(desde), hasta: aHora(Math.min(desde + 60, 23 * 60 + 59)) };
}

/** Horario de la semana: por día, de qué hora a qué hora y los recesos del medio */
export function EditorHorario({ value, onChange }: { value: Semana; onChange: (s: Semana) => void }) {
  const dia = (wd: number, d: DiaHorario | null) => onChange({ ...value, [wd]: d });
  const abiertos = DIAS.filter((x) => value[x.n]).length;
  const primero = DIAS.find((x) => value[x.n])?.n;
  return (
    <div className="divide-y divide-linea">
      {DIAS.map(({ n: wd, l }) => {
        const d = value[wd];
        const mal = d ? diaMal(d) : null;
        return (
          <div key={wd} className="px-4 py-1.5">
            <Toggle on={!!d} label={l} hint={d ? undefined : "Cerrado"} chico
              onChange={(v) => dia(wd, v ? { abre: "09:00", cierra: "18:00", recesos: [] } : null)} />
            {d && (
              <div className="pb-2.5 space-y-2 animate-aparece">
                <div className="flex items-center gap-2">
                  <span className="w-[54px] shrink-0 text-[13px] text-tinta-3">Atiende</span>
                  <Hora label={`${l}: abre`} value={d.abre} onChange={(v) => dia(wd, { ...d, abre: v })} />
                  <span className="text-tinta-3 text-[14px]">a</span>
                  <Hora label={`${l}: cierra`} value={d.cierra} onChange={(v) => dia(wd, { ...d, cierra: v })} mal={d.cierra <= d.abre} />
                </div>
                {d.recesos.map((r, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-[54px] shrink-0 text-[13px] text-tinta-3">Receso</span>
                    <Hora label={`${l}: el receso empieza`} value={r.desde}
                      onChange={(v) => dia(wd, { ...d, recesos: d.recesos.map((x, j) => (j === i ? { ...x, desde: v } : x)) })} />
                    <span className="text-tinta-3 text-[14px]">a</span>
                    <Hora label={`${l}: el receso termina`} value={r.hasta} mal={r.hasta <= r.desde}
                      onChange={(v) => dia(wd, { ...d, recesos: d.recesos.map((x, j) => (j === i ? { ...x, hasta: v } : x)) })} />
                    <IconButton label={`Quitar el receso del ${l.toLowerCase()}`} onClick={() => dia(wd, { ...d, recesos: d.recesos.filter((_, j) => j !== i) })} className="-ml-1"><Trash2 className="size-[18px]" /></IconButton>
                  </div>
                ))}
                {mal && <p role="alert" className="text-[13px] text-mal">{mal}</p>}
                <div className="flex flex-wrap gap-x-1 -ml-3">
                  <Button size="sm" variant="fantasma" onClick={() => dia(wd, { ...d, recesos: [...d.recesos, recesoNuevo(d)] })}><Plus className="size-4" /> Añadir receso</Button>
                  {abiertos > 1 && !mal && wd === primero && (
                    <Button size="sm" variant="fantasma" className="text-tinta-3"
                      onClick={() => onChange(Object.fromEntries(DIAS.map((x) => [x.n, value[x.n] ? { ...d, recesos: d.recesos.map((r) => ({ ...r })) } : null])))}>
                      <Copy className="size-4" /> Copiar a los otros días
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
