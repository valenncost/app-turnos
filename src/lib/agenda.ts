import type { Hora } from "./sitio";
import type { Appointment, Block, Horarios } from "./data";

/* ---------- Minutos del día ---------- */
const OFFSET = "-03:00"; // Argentina no tiene horario de verano
export const aMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** 9:00, 13:30 (sin el cero de adelante) */
export const horaCorta = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
/** 0 = domingo … 6 = sábado, de una fecha local YYYY-MM-DD */
export const diaSemana = (date: string) => new Date(`${date}T12:00:00${OFFSET}`).getUTCDay();
/** minutos desde las 00:00 locales de `date` (negativo o más de 1440 si cae en otro día) */
export const minDelDia = (iso: string, date: string) => Math.round((new Date(iso).getTime() - new Date(`${date}T00:00:00${OFFSET}`).getTime()) / 60000);

export type Tramo = [number, number];

/** Ordena y junta tramos que se tocan o se pisan */
export function unir(tramos: Tramo[]): Tramo[] {
  const out: Tramo[] = [];
  for (const [a, b] of [...tramos].sort((x, y) => x[0] - y[0])) {
    const ult = out[out.length - 1];
    if (ult && a <= ult[1]) ult[1] = Math.max(ult[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** ¿Ese profesional tiene horario propio? */
export const conHorarioPropio = (h: Horarios, proId: string) => (h.pros[proId]?.length ?? 0) > 0;

/** Tramos en los que atiende ese profesional ese día: su horario si tiene uno propio; si no, el del local */
export function tramosDe(h: Horarios, proId: string | null, date: string): Tramo[] {
  const wd = diaSemana(date);
  const base = proId && conHorarioPropio(h, proId) ? h.pros[proId] : h.local;
  return unir(base.filter((x) => x.weekday === wd).map((x) => [aMin(x.opens), aMin(x.closes)]));
}

/** Lo que ya tiene ocupado ese profesional ese día (turnos activos y bloqueos) */
export function ocupadosDe(turnos: Appointment[], bloqueos: Block[], proId: string, date: string, exceptoId?: string): Tramo[] {
  return [
    ...turnos
      .filter((t) => t.professional_id === proId && t.id !== exceptoId && ["reservado", "confirmado", "completado"].includes(t.status))
      .map((t): Tramo => [minDelDia(t.starts_at, date), minDelDia(t.ends_at, date)]),
    ...bloqueos
      .filter((k) => k.professional_id === null || k.professional_id === proId)
      .map((k): Tramo => [minDelDia(k.starts_at, date), minDelDia(k.ends_at, date)]),
  ].filter(([a, b]) => b > 0 && a < 1440);
}

/** Horarios libres para un turno de `dur` minutos (misma lógica que public_slots en la base) */
export function libres({ tramos, dur, paso = 15, ocupados, desde = 0 }: { tramos: Tramo[]; dur: number; paso?: number; ocupados: Tramo[]; desde?: number }) {
  const out: number[] = [];
  for (const [a, b] of tramos) {
    for (let t = a; t + dur <= b; t += paso) {
      if (t >= desde && !ocupados.some(([x, y]) => t < y && t + dur > x)) out.push(t);
    }
  }
  return out;
}

/* ---------- Editor de horarios: un día = abre, cierra y recesos ---------- */
export type Receso = { desde: string; hasta: string };
export type DiaHorario = { abre: string; cierra: string; recesos: Receso[] };
export type Semana = Record<number, DiaHorario | null>;

/** De tramos (como se guardan) a días con recesos (como se editan) */
export function aSemana(hours: Hora[]): Semana {
  const s: Semana = {};
  for (let wd = 0; wd < 7; wd++) {
    const t = unir(hours.filter((h) => h.weekday === wd).map((h) => [aMin(h.opens), aMin(h.closes)]));
    s[wd] = t.length === 0 ? null : {
      abre: aHora(t[0][0]), cierra: aHora(t[t.length - 1][1]),
      recesos: t.slice(1).map((x, i) => ({ desde: aHora(t[i][1]), hasta: aHora(x[0]) })),
    };
  }
  return s;
}

/** Qué está mal en un día (o null si está bien) */
export function diaMal(d: DiaHorario): string | null {
  if (d.cierra <= d.abre) return "Cierra antes de abrir.";
  const r = [...d.recesos].sort((a, b) => a.desde.localeCompare(b.desde));
  for (let i = 0; i < r.length; i++) {
    if (r[i].hasta <= r[i].desde) return "Un receso termina antes de empezar.";
    if (r[i].desde <= d.abre || r[i].hasta >= d.cierra) return "El receso tiene que estar adentro del horario.";
    if (i > 0 && r[i].desde < r[i - 1].hasta) return "Hay dos recesos que se pisan.";
  }
  return null;
}

/** De días con recesos a tramos para guardar */
export function aTramos(s: Semana): Hora[] {
  const out: Hora[] = [];
  for (let wd = 0; wd < 7; wd++) {
    const d = s[wd];
    if (!d || diaMal(d)) continue;
    let desde = d.abre;
    for (const r of [...d.recesos].sort((a, b) => a.desde.localeCompare(b.desde))) {
      out.push({ weekday: wd, opens: desde, closes: r.desde });
      desde = r.hasta;
    }
    out.push({ weekday: wd, opens: desde, closes: d.cierra });
  }
  return out;
}

/** "9:00 a 20:00 · receso 13:00 a 16:00" */
export function resumenDia(d: DiaHorario | null) {
  if (!d) return "Cerrado";
  const c = (t: string) => t.replace(/^0/, "");
  return `${c(d.abre)} a ${c(d.cierra)}${d.recesos.map((r) => ` · receso ${c(r.desde)} a ${c(r.hasta)}`).join("")}`;
}

/* ---------- Agregar al calendario ---------- */
export type Evento = { titulo: string; inicio: string; fin: string; lugar?: string | null; detalle?: string | null; uid: string };
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** Archivo .ics (iCalendar) con un recordatorio 2 h antes */
export function ics(e: Evento) {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Turnos//Reservas//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${e.uid}@turnos`, `DTSTAMP:${utc(new Date().toISOString())}`, `DTSTART:${utc(e.inicio)}`, `DTEND:${utc(e.fin)}`,
    `SUMMARY:${esc(e.titulo)}`, e.lugar ? `LOCATION:${esc(e.lugar)}` : "", e.detalle ? `DESCRIPTION:${esc(e.detalle)}` : "",
    "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.titulo)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].filter(Boolean).join("\r\n");
}

/** Baja el .ics (en iPhone lo abre directo en Calendario) */
export function bajarIcs(e: Evento) {
  const texto = ics(e);
  if (/iP(hone|ad|od)/.test(navigator.userAgent)) {
    window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(texto)}`;
    return;
  }
  const url = URL.createObjectURL(new Blob([texto], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = "turno.ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const googleCalendar = (e: Evento) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.titulo)}&dates=${utc(e.inicio)}/${utc(e.fin)}`
  + (e.lugar ? `&location=${encodeURIComponent(e.lugar)}` : "") + (e.detalle ? `&details=${encodeURIComponent(e.detalle)}` : "");
