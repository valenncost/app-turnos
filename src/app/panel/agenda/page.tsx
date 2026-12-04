"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { useLive } from "@/lib/useLive";
import { loadAppointments, loadBlocks, loadCatalog, loadHorarios, type Appointment, type Block, type Horarios, type Professional, type Service } from "@/lib/data";
import { aHora, tramosDe } from "@/lib/agenda";
import { addDays, dayNum, dayRange, localDate, timeOf, weekdayShort, dayLong, toISO, monthShort, plural } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Button, Card, Empty, Icon3D, IconButton, PageHeader, Segmented, Skeleton, SkeletonRows, cx, useAncho, useRecordado } from "@/components/ui";
import { BlockSheet, BloqueoSheet, NewAppointmentSheet, TurnoAcciones, TurnoRow } from "@/components/sheets";
import { AgendaGrilla, LEYENDA, type Columna } from "@/components/agenda-grilla";

const VIVO = ["appointments", "blocks", "clients"] as const;
const VISTAS = ["grilla", "lista"] as const;
const ALCANCES = ["dia", "semana"] as const;

export default function Agenda() {
  const { business, gestor, proId } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const ancho = useAncho(768);
  const [dia, setDia] = useState(hoy);
  const [inicioSemana, setInicioSemana] = useState(hoy);
  const [turnos, setTurnos] = useState<Appointment[] | null>(null);
  const [bloqueos, setBloqueos] = useState<Block[]>([]);
  const [cat, setCat] = useState<{ professionals: Professional[]; services: Service[] }>({ professionals: [], services: [] });
  const [horarios, setHorarios] = useState<Horarios>({ local: [], pros: {} });
  const [nuevo, setNuevo] = useState<{ hora?: string; pro?: string | null; dia?: string } | null>(null);
  const [bloquear, setBloquear] = useState(false);
  const [sel, setSel] = useState<Appointment | null>(null);
  const [bloqueo, setBloqueo] = useState<Block | null>(null);
  const [verCancelados, setVerCancelados] = useState(false);
  const [vista, setVista] = useRecordado("agenda:vista", "grilla", VISTAS);
  const [alcance, setAlcance] = useRecordado("agenda:alcance", "dia", ALCANCES);
  const [quien, setQuien] = useState("todos"); // "todos" o el id de un profesional
  const soloPro = gestor ? null : proId;

  const load = useCallback(async () => {
    const from = dayRange(inicioSemana).from, to = dayRange(addDays(inicioSemana, 6)).to;
    const [t, c, bl, h] = await Promise.all([loadAppointments(b.id, from, to, soloPro), loadCatalog(b.id), loadBlocks(b.id, from, to), loadHorarios(b.id)]);
    setTurnos(t); setCat(c); setBloqueos(bl); setHorarios(h);
  }, [b.id, inicioSemana, soloPro]);
  useEffect(() => { setTurnos(null); load(); }, [load]);
  useLive(b.id, VIVO, load);
  // /panel/agenda/?dia=2026-12-05 (desde el buscador) abre ese día
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("dia");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) { setDia(d); setInicioSemana(d); }
    try { const q = localStorage.getItem("agenda:quien"); if (q) setQuien(q); } catch {}
  }, []);
  const elegirQuien = (q: string) => { setQuien(q); try { localStorage.setItem("agenda:quien", q); } catch {} };
  // la línea de "ahora" avanza sola
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 60000); return () => clearInterval(t); }, []);

  const pros = useMemo(() => cat.professionals.filter((p) => p.active && (!soloPro || p.id === soloPro)), [cat.professionals, soloPro]);
  const varios = pros.length > 1;
  const semana = Array.from({ length: 7 }, (_, i) => addDays(inicioSemana, i));
  const grilla = vista === "grilla";
  const porSemana = grilla && alcance === "semana" && ancho;
  // en el celu la grilla muestra a una persona por vez
  const uno = pros.find((p) => p.id === quien) ?? (!varios || (grilla && !ancho) ? pros[0] : undefined);
  const filtro = uno?.id ?? null;

  const delDia = useCallback((d: string) => {
    const r = dayRange(d);
    return {
      turnos: (turnos ?? []).filter((t) => t.starts_at >= r.from && t.starts_at < r.to && (verCancelados || t.status !== "cancelado")),
      bloqueos: bloqueos.filter((k) => k.starts_at < r.to && k.ends_at > r.from),
    };
  }, [turnos, bloqueos, verCancelados]);
  const hoyDia = delDia(dia);
  const visibles = hoyDia.turnos.filter((t) => !filtro || t.professional_id === filtro);
  const bloqueosVisibles = hoyDia.bloqueos.filter((k) => !filtro || k.professional_id === null || k.professional_id === filtro);
  const cancelados = (turnos ?? []).filter((t) => t.status === "cancelado" && localDate(new Date(t.starts_at)) === dia && (!filtro || t.professional_id === filtro)).length;
  const items = [
    ...visibles.map((t) => ({ k: "t" as const, at: t.starts_at, t })),
    ...bloqueosVisibles.map((x) => ({ k: "b" as const, at: x.starts_at, x })),
  ].sort((a, z) => a.at.localeCompare(z.at));

  const columnas: Columna[] = useMemo(() => {
    if (porSemana) {
      return semana.map((d) => {
        const x = delDia(d);
        const t = x.turnos.filter((y) => !filtro || y.professional_id === filtro);
        return {
          id: d, titulo: `${weekdayShort(d)} ${dayNum(d)}`, sub: t.length ? plural(t.filter((y) => y.status !== "cancelado").length, "turno", "turnos") : "Libre",
          fecha: d, proId: filtro, esHoy: d === hoy, tramos: tramosDe(horarios, filtro, d), turnos: t,
          bloqueos: x.bloqueos.filter((k) => !filtro || k.professional_id === null || k.professional_id === filtro),
        };
      });
    }
    return (uno ? [uno] : pros).map((p) => {
      const t = hoyDia.turnos.filter((y) => y.professional_id === p.id);
      return {
        id: p.id, titulo: p.name, sub: t.length ? plural(t.filter((y) => y.status !== "cancelado").length, "turno", "turnos") : "Sin turnos", foto: p.photo_url, conAvatar: true,
        fecha: dia, proId: p.id, esHoy: dia === hoy, tramos: tramosDe(horarios, p.id, dia), turnos: t,
        bloqueos: hoyDia.bloqueos.filter((k) => k.professional_id === null || k.professional_id === p.id),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porSemana, inicioSemana, delDia, filtro, horarios, uno, pros, dia, hoy]);

  // en el celu, deslizar la grilla cambia de persona
  const toque = useRef<{ x: number; y: number } | null>(null);
  const deslizar = (dx: number) => {
    if (!varios || !uno) return;
    const i = pros.findIndex((p) => p.id === uno.id) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < pros.length) elegirQuien(pros[i].id);
  };

  async function borrarBloqueo(id: string) {
    const { error } = await supabase.from("blocks").delete().eq("id", id);
    if (error) return toast.error(errorMsg(error));
    toast.success("Bloqueo quitado"); load();
  }
  const moverSemana = (k: number) => { setInicioSemana(addDays(inicioSemana, k)); setDia(addDays(dia, k)); };
  const nombrePro = (id: string | null) => (id ? cat.professionals.find((p) => p.id === id)?.name : undefined);

  const activos = visibles.filter((t) => t.status !== "cancelado").length;
  return (
    <div className={cx("space-y-5", !grilla && "max-w-[680px]")}>
      <PageHeader eyebrow={`Agenda · ${monthShort(dia)}`} title={dia === hoy ? "Hoy" : dayLong(toISO(dia, "12:00"))}>
        <Button variant="secundario" onClick={() => setBloquear(true)} aria-label="Bloquear horario" title="Bloquear horario" className="!px-0 w-12"><Lock className="size-[18px]" /></Button>
        <Button onClick={() => setNuevo({})}><Plus className="size-4" /> Turno</Button>
      </PageHeader>

      <div className={cx("flex items-center gap-0.5 -mx-2", grilla && "md:max-w-[680px]")}>
        <IconButton label="Semana anterior" onClick={() => moverSemana(-7)} className="!w-8"><ChevronLeft className="size-5" /></IconButton>
        <div className="flex-1 grid grid-cols-7 gap-1.5">
          {semana.map((d) => {
            const on = d === dia;
            return (
              <button key={d} type="button" onClick={() => setDia(d)} aria-pressed={on} aria-label={dayLong(toISO(d, "12:00"))}
                className={cx("relative h-[68px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 border transition-[background-color,border-color,transform] duration-200 ease-[var(--ease-salida)] active:scale-90",
                  on ? "bg-tinta text-sobre border-tinta shadow-flota" : "bg-tarjeta border-linea hover:border-gris")}>
                <span className={cx("text-[11px] font-medium capitalize", on ? "text-sobre/60" : "text-tinta-3")}>{weekdayShort(d)}</span>
                <span className="num text-[18px] font-semibold tracking-[-0.02em]">{dayNum(d)}</span>
                {d === hoy && <span className="absolute bottom-1.5 size-1 rounded-full bg-acento" aria-hidden />}
              </button>
            );
          })}
        </div>
        <IconButton label="Semana siguiente" onClick={() => moverSemana(7)} className="!w-8"><ChevronRight className="size-5" /></IconButton>
      </div>

      {/* Vista y a quién se mira */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <div className="w-[176px] shrink-0"><Segmented label="Vista" value={vista} onChange={setVista} options={[{ value: "grilla", label: "Grilla" }, { value: "lista", label: "Lista" }]} /></div>
        {grilla && <div className="w-[176px] shrink-0 hidden md:block"><Segmented label="Cuánto ver" value={alcance} onChange={setAlcance} options={[{ value: "dia", label: "Día" }, { value: "semana", label: "Semana" }]} /></div>}
        {varios && (
          <div role="radiogroup" aria-label="De quién" className="flex gap-1.5 overflow-x-auto sin-scrollbar max-md:-mx-5 max-md:px-5 max-md:w-screen md:ml-auto">
            {[...(grilla && !ancho ? [] : [{ id: "todos", name: "Todo el equipo" }]), ...pros].map((p) => {
              const on = p.id === "todos" ? !uno : uno?.id === p.id;
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => elegirQuien(p.id)}
                  className={cx("shrink-0 h-11 px-3.5 rounded-[var(--radius-boton)] border text-[14px] font-medium transition-colors duration-150",
                    on ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta border-linea text-tinta hover:border-gris")}>{p.name}</button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 min-h-6 !mt-3">
        <p className="text-[14px] text-tinta-3 num">
          {turnos === null ? "Cargando…" : porSemana ? plural(columnas.reduce((n, c) => n + c.turnos.filter((t) => t.status !== "cancelado").length, 0), "turno en la semana", "turnos en la semana")
            : activos === 0 ? "Sin turnos" : plural(activos, "turno", "turnos")}
          {!porSemana && bloqueosVisibles.length > 0 && ` · ${plural(bloqueosVisibles.length, "bloqueo", "bloqueos")}`}
        </p>
        {grilla && (
          <ul className="hidden sm:flex items-center gap-3.5 text-[12px] text-tinta-3" aria-label="Colores">
            {LEYENDA.map((x) => <li key={x.l} className="flex items-center gap-1.5"><span className={cx("size-2 rounded-full", x.c)} />{x.l}</li>)}
          </ul>
        )}
        {dia !== hoy && <Button size="sm" variant="fantasma" className="-my-2.5" onClick={() => { setDia(hoy); setInicioSemana(hoy); }}>Volver a hoy</Button>}
      </div>

      {turnos === null ? (grilla ? <Skeleton className="h-[440px] !rounded-[22px]" /> : <SkeletonRows n={4} />) : grilla ? (
        pros.length === 0 ? <Card><Empty img={ICONO.equipo} title="No hay nadie atendiendo" text="Activá a alguien del equipo en Ajustes para ver su agenda." /></Card> : (
          <div className="animate-aparece"
            onTouchStart={(e) => { toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
            onTouchEnd={(e) => {
              const t = toque.current; toque.current = null;
              if (!t || ancho) return;
              const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
              if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) deslizar(dx);
            }}>
            <AgendaGrilla columnas={columnas} paso={b.slot_step_minutes ?? 15} ahora={ahora} enCaja={ancho} verPro={porSemana && !filtro && varios}
              onTurno={setSel} onBloqueo={setBloqueo}
              onHueco={(c, min) => setNuevo({ hora: aHora(min), pro: c.proId, dia: c.fecha })} />
            {!ancho && varios && uno && <p className="text-[13px] text-tinta-3 text-center mt-3">Deslizá para ver a {pros.filter((p) => p.id !== uno.id).map((p) => p.name).slice(0, 2).join(" o ")}.</p>}
          </div>
        )
      ) : items.length === 0 ? (
        <Card>
          <Empty img={ICONO.zzz} title="Día libre por ahora" text="No hay turnos ni bloqueos. Cuando te reserven, aparecen acá.">
            <Button size="sm" onClick={() => setNuevo({})}><Plus className="size-4" /> Cargar turno</Button>
          </Empty>
        </Card>
      ) : (
        <Card className="divide-y divide-linea animate-aparece overflow-hidden">
          {items.map((it) => it.k === "t" ? (
            <TurnoRow key={it.t.id} t={it.t} onClick={() => setSel(it.t)}
              sub={`${it.t.service_name}${varios && !filtro && it.t.professionals?.name ? ` · ${it.t.professionals.name}` : ""}`} />
          ) : (
            <div key={it.x.id} className="flex items-center gap-4 px-4 min-h-[76px] py-3 bg-[repeating-linear-gradient(135deg,#fafaf6,#fafaf6_8px,#f1f1ea_8px,#f1f1ea_16px)]">
              <span className="w-12 shrink-0">
                <span className="num block font-semibold text-[17px] tracking-[-0.02em] text-tinta-2">{timeOf(it.x.starts_at)}</span>
                <span className="num block text-[12px] text-tinta-3">{timeOf(it.x.ends_at)}</span>
              </span>
              <span className="w-px self-stretch bg-linea" aria-hidden />
              <Icon3D src={ICONO.candado} size={28} className="!drop-shadow-none" />
              <span className="flex-1 min-w-0">
                <span className="block font-medium">Bloqueado{varios && it.x.professional_id ? ` · ${nombrePro(it.x.professional_id)}` : ""}</span>
                {it.x.reason && <span className="block text-[13px] text-tinta-3 truncate">{it.x.reason}</span>}
              </span>
              {(gestor || it.x.professional_id === proId) && <Button size="sm" variant="fantasma" onClick={() => borrarBloqueo(it.x.id)}>Quitar</Button>}
            </div>
          ))}
        </Card>
      )}
      {cancelados > 0 && !porSemana && (
        <Button size="sm" variant="fantasma" onClick={() => setVerCancelados(!verCancelados)}>
          {verCancelados ? "Ocultar cancelados" : `Ver ${plural(cancelados, "cancelado", "cancelados")}`}
        </Button>
      )}

      <NewAppointmentSheet open={!!nuevo} onClose={() => setNuevo(null)} businessId={b.id} professionals={cat.professionals} services={cat.services}
        defaultDate={nuevo?.dia ?? dia} defaultTime={nuevo?.hora} defaultProId={nuevo?.pro ?? filtro} soloPro={soloPro} allowPast={b.allow_past} onSaved={load} />
      <BlockSheet open={bloquear} onClose={() => setBloquear(false)} businessId={b.id} defaultDate={dia} professionals={cat.professionals} defaultProId={filtro} soloPro={soloPro} onSaved={load} />
      <BloqueoSheet bloqueo={bloqueo} onClose={() => setBloqueo(null)} quien={nombrePro(bloqueo?.professional_id ?? null)} puede={gestor || (!!bloqueo?.professional_id && bloqueo.professional_id === proId)} onSaved={load} />
      <TurnoAcciones turno={sel} onClose={() => setSel(null)} businessId={b.id} professionals={cat.professionals} soloPro={soloPro} allowPast={b.allow_past} paso={b.slot_step_minutes} onSaved={load} />
    </div>
  );
}
