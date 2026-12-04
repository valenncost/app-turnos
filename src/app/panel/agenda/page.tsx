"use client";
import { useCallback, useEffect, useState } from "react";
import { Ban, CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { loadAppointments, loadCatalog, type Appointment, type Professional, type Service } from "@/lib/data";
import { addDays, dayNum, dayRange, localDate, timeOf, weekdayShort, dayLong, toISO } from "@/lib/format";
import { Button, Card, Empty, StatusPill, cx } from "@/components/ui";
import { AppointmentSheet, BlockSheet, CobrarSheet, NewAppointmentSheet } from "@/components/sheets";

type Block = { id: string; starts_at: string; ends_at: string; reason: string | null };

export default function Agenda() {
  const { business } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [dia, setDia] = useState(hoy);
  const [inicioSemana, setInicioSemana] = useState(hoy);
  const [turnos, setTurnos] = useState<Appointment[]>([]);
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
  useEffect(() => { load(); }, [load]);

  const semana = Array.from({ length: 7 }, (_, i) => addDays(inicioSemana, i));
  const visibles = turnos.filter((t) => verCancelados || (t.status !== "cancelado"));
  const items = [
    ...visibles.map((t) => ({ k: "t" as const, at: t.starts_at, t })),
    ...bloqueos.map((x) => ({ k: "b" as const, at: x.starts_at, x })),
  ].sort((a, z) => a.at.localeCompare(z.at));

  async function borrarBloqueo(id: string) {
    const { error } = await supabase.from("blocks").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Bloqueo quitado"); load();
  }

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between">
        <div>
          <p className="text-[13px] text-gris">Agenda</p>
          <h1 className="text-[26px] font-semibold tracking-tight capitalize">{dayLong(toISO(dia, "12:00"))}</h1>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secundario" onClick={() => setBloquear(true)} aria-label="Bloquear horario"><Ban className="size-4" /></Button>
          <Button size="sm" onClick={() => setNuevo(true)}><Plus className="size-4" /> Turno</Button>
        </div>
      </header>

      <div className="flex items-center gap-1">
        <button onClick={() => setInicioSemana(addDays(inicioSemana, -7))} className="size-9 grid place-items-center rounded-full hover:bg-white" aria-label="Semana anterior"><ChevronLeft className="size-5" /></button>
        <div className="flex-1 grid grid-cols-7 gap-1">
          {semana.map((d) => (
            <button key={d} onClick={() => setDia(d)}
              className={cx("h-16 rounded-2xl flex flex-col items-center justify-center",
                d === dia ? "bg-tinta text-white" : "bg-white border border-linea", d === hoy && d !== dia && "border-acento")}>
              <span className={cx("text-[11px] capitalize", d === dia ? "text-white/70" : "text-gris")}>{weekdayShort(d)}</span>
              <span className="num text-[17px] font-semibold">{dayNum(d)}</span>
            </button>
          ))}
        </div>
        <button onClick={() => setInicioSemana(addDays(inicioSemana, 7))} className="size-9 grid place-items-center rounded-full hover:bg-white" aria-label="Semana siguiente"><ChevronRight className="size-5" /></button>
      </div>
      {dia !== hoy && <button onClick={() => { setDia(hoy); setInicioSemana(hoy); }} className="text-[13px] underline text-tinta-2">Volver a hoy</button>}

      {items.length === 0 ? (
        <Card><Empty icon={<CalendarDays className="size-5" />} title="Agenda despejada" text="No hay turnos ni bloqueos este día." /></Card>
      ) : (
        <Card className="divide-y divide-linea">
          {items.map((it) => it.k === "t" ? (
            <button key={it.t.id} onClick={() => setSel(it.t)} className={cx("w-full flex items-center gap-4 p-4 text-left", it.t.status === "cancelado" && "opacity-50")}>
              <span className="w-14">
                <span className="num block font-semibold">{timeOf(it.t.starts_at)}</span>
                <span className="num block text-[12px] text-gris">{timeOf(it.t.ends_at)}</span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium truncate">{it.t.clients?.name ?? "Ocasional"}</span>
                <span className="block text-[13px] text-gris truncate">{it.t.service_name}{cat.professionals.length > 1 && it.t.professionals?.name ? ` · ${it.t.professionals.name}` : ""}</span>
              </span>
              <StatusPill status={it.t.status} />
            </button>
          ) : (
            <div key={it.x.id} className="flex items-center gap-4 p-4 bg-[repeating-linear-gradient(135deg,#fafaf7,#fafaf7_8px,#f1f1ec_8px,#f1f1ec_16px)]">
              <span className="w-14 num text-[13px] text-gris">{timeOf(it.x.starts_at)}<br />{timeOf(it.x.ends_at)}</span>
              <span className="flex-1 text-tinta-2">Bloqueado{it.x.reason ? ` · ${it.x.reason}` : ""}</span>
              <button onClick={() => borrarBloqueo(it.x.id)} className="text-[13px] underline text-tinta-2">Quitar</button>
            </div>
          ))}
        </Card>
      )}
      {turnos.some((t) => t.status === "cancelado") && (
        <button onClick={() => setVerCancelados(!verCancelados)} className="text-[13px] text-tinta-2 underline">
          {verCancelados ? "Ocultar cancelados" : "Ver cancelados"}
        </button>
      )}

      <NewAppointmentSheet open={nuevo} onClose={() => setNuevo(false)} businessId={b.id} professionals={cat.professionals} services={cat.services} defaultDate={dia} onSaved={load} />
      <BlockSheet open={bloquear} onClose={() => setBloquear(false)} businessId={b.id} defaultDate={dia} onSaved={load} />
      <AppointmentSheet appointment={sel} onClose={() => setSel(null)} onCobrar={(a) => { setSel(null); setCobrar(a); }} onSaved={load} />
      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={b.id} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={load} />
    </div>
  );
}
