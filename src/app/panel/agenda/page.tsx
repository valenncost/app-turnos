"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { useLive } from "@/lib/useLive";
import { loadAppointments, loadCatalog, type Appointment, type Professional, type Service } from "@/lib/data";
import { addDays, dayNum, dayRange, localDate, timeOf, weekdayShort, dayLong, toISO, monthShort, plural } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Button, Card, Empty, Icon3D, IconButton, PageHeader, SkeletonRows, cx } from "@/components/ui";
import { AppointmentSheet, BlockSheet, CobrarSheet, NewAppointmentSheet, TurnoRow } from "@/components/sheets";

type Block = { id: string; starts_at: string; ends_at: string; reason: string | null };
const VIVO = ["appointments", "blocks", "clients"] as const;

export default function Agenda() {
  const { business } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [dia, setDia] = useState(hoy);
  const [inicioSemana, setInicioSemana] = useState(hoy);
  const [turnos, setTurnos] = useState<Appointment[] | null>(null);
  const [bloqueos, setBloqueos] = useState<Block[]>([]);
  const [cat, setCat] = useState<{ professionals: Professional[]; services: Service[] }>({ professionals: [], services: [] });
  const [nuevo, setNuevo] = useState(false);
  const [bloquear, setBloquear] = useState(false);
  const [sel, setSel] = useState<Appointment | null>(null);
  const [cobrar, setCobrar] = useState<Appointment | null>(null);
  const [verCancelados, setVerCancelados] = useState(false);

  const load = useCallback(async () => {
    const r = dayRange(dia);
    const [t, c, bl] = await Promise.all([
      loadAppointments(b.id, r.from, r.to), loadCatalog(b.id),
      supabase.from("blocks").select("id,starts_at,ends_at,reason").eq("business_id", b.id).lt("starts_at", r.to).gt("ends_at", r.from).order("starts_at"),
    ]);
    setTurnos(t); setCat(c); setBloqueos((bl.data ?? []) as Block[]);
  }, [b.id, dia]);
  useEffect(() => { setTurnos(null); load(); }, [load]);
  useLive(b.id, VIVO, load);
  // /panel/agenda/?dia=2026-12-05 (desde el buscador) abre ese día
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("dia");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) { setDia(d); setInicioSemana(d); }
  }, []);

  const semana = Array.from({ length: 7 }, (_, i) => addDays(inicioSemana, i));
  const lista = turnos ?? [];
  const cancelados = lista.filter((t) => t.status === "cancelado").length;
  const visibles = lista.filter((t) => verCancelados || t.status !== "cancelado");
  const items = [
    ...visibles.map((t) => ({ k: "t" as const, at: t.starts_at, t })),
    ...bloqueos.map((x) => ({ k: "b" as const, at: x.starts_at, x })),
  ].sort((a, z) => a.at.localeCompare(z.at));
  const varios = cat.professionals.filter((p) => p.active).length > 1;

  async function borrarBloqueo(id: string) {
    const { error } = await supabase.from("blocks").delete().eq("id", id);
    if (error) return toast.error(errorMsg(error));
    toast.success("Bloqueo quitado"); load();
  }

  return (
    <div className="space-y-5 max-w-[680px]">
      <PageHeader eyebrow={`Agenda · ${monthShort(dia)}`} title={dia === hoy ? "Hoy" : dayLong(toISO(dia, "12:00"))}>
        <Button variant="secundario" onClick={() => setBloquear(true)} aria-label="Bloquear horario" title="Bloquear horario" className="!px-0 w-12"><Lock className="size-[18px]" /></Button>
        <Button onClick={() => setNuevo(true)}><Plus className="size-4" /> Turno</Button>
      </PageHeader>

      <div className="flex items-center gap-0.5 -mx-2">
        <IconButton label="Semana anterior" onClick={() => setInicioSemana(addDays(inicioSemana, -7))} className="!w-8"><ChevronLeft className="size-5" /></IconButton>
        <div className="flex-1 grid grid-cols-7 gap-1.5">
          {semana.map((d) => {
            const on = d === dia;
            return (
              <button key={d} type="button" onClick={() => setDia(d)} aria-pressed={on} aria-label={dayLong(toISO(d, "12:00"))}
                className={cx("relative h-[68px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 border transition-[background-color,border-color,transform] duration-200 ease-[var(--ease-salida)] active:scale-90",
                  on ? "bg-tinta text-white border-tinta shadow-flota" : "bg-white border-linea hover:border-gris")}>
                <span className={cx("text-[11px] font-medium capitalize", on ? "text-white/60" : "text-tinta-3")}>{weekdayShort(d)}</span>
                <span className="num text-[18px] font-semibold tracking-[-0.02em]">{dayNum(d)}</span>
                {d === hoy && <span className="absolute bottom-1.5 size-1 rounded-full bg-acento" aria-hidden />}
              </button>
            );
          })}
        </div>
        <IconButton label="Semana siguiente" onClick={() => setInicioSemana(addDays(inicioSemana, 7))} className="!w-8"><ChevronRight className="size-5" /></IconButton>
      </div>

      <div className="flex items-center justify-between min-h-11">
        <p className="text-[14px] text-tinta-3 num">
          {turnos === null ? "Cargando…" : visibles.length === 0 ? "Sin turnos" : plural(visibles.filter((t) => t.status !== "cancelado").length, "turno", "turnos")}
          {bloqueos.length > 0 && ` · ${plural(bloqueos.length, "bloqueo", "bloqueos")}`}
        </p>
        {dia !== hoy && <Button size="sm" variant="fantasma" onClick={() => { setDia(hoy); setInicioSemana(hoy); }}>Volver a hoy</Button>}
      </div>

      {turnos === null ? <SkeletonRows n={4} /> : items.length === 0 ? (
        <Card>
          <Empty img={ICONO.zzz} title="Día libre por ahora" text="No hay turnos ni bloqueos. Cuando te reserven, aparecen acá.">
            <Button size="sm" onClick={() => setNuevo(true)}><Plus className="size-4" /> Cargar turno</Button>
          </Empty>
        </Card>
      ) : (
        <Card className="divide-y divide-linea animate-aparece overflow-hidden">
          {items.map((it) => it.k === "t" ? (
            <TurnoRow key={it.t.id} t={it.t} onClick={() => setSel(it.t)}
              sub={`${it.t.service_name}${varios && it.t.professionals?.name ? ` · ${it.t.professionals.name}` : ""}`} />
          ) : (
            <div key={it.x.id} className="flex items-center gap-4 px-4 min-h-[76px] py-3 bg-[repeating-linear-gradient(135deg,#fafaf6,#fafaf6_8px,#f1f1ea_8px,#f1f1ea_16px)]">
              <span className="w-12 shrink-0">
                <span className="num block font-semibold text-[17px] tracking-[-0.02em] text-tinta-2">{timeOf(it.x.starts_at)}</span>
                <span className="num block text-[12px] text-tinta-3">{timeOf(it.x.ends_at)}</span>
              </span>
              <span className="w-px self-stretch bg-linea" aria-hidden />
              <Icon3D src={ICONO.candado} size={28} className="!drop-shadow-none" />
              <span className="flex-1 min-w-0">
                <span className="block font-medium">Bloqueado</span>
                {it.x.reason && <span className="block text-[13px] text-tinta-3 truncate">{it.x.reason}</span>}
              </span>
              <Button size="sm" variant="fantasma" onClick={() => borrarBloqueo(it.x.id)}>Quitar</Button>
            </div>
          ))}
        </Card>
      )}
      {cancelados > 0 && (
        <Button size="sm" variant="fantasma" onClick={() => setVerCancelados(!verCancelados)}>
          {verCancelados ? "Ocultar cancelados" : `Ver ${plural(cancelados, "cancelado", "cancelados")}`}
        </Button>
      )}

      <NewAppointmentSheet open={nuevo} onClose={() => setNuevo(false)} businessId={b.id} professionals={cat.professionals} services={cat.services} defaultDate={dia} onSaved={load} />
      <BlockSheet open={bloquear} onClose={() => setBloquear(false)} businessId={b.id} defaultDate={dia} onSaved={load} />
      <AppointmentSheet appointment={sel} onClose={() => setSel(null)} onCobrar={(a) => { setSel(null); setCobrar(a); }} onSaved={load} />
      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={b.id} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={load} />
    </div>
  );
}
