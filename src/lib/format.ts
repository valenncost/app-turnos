export const TZ = "America/Argentina/Buenos_Aires";
const OFFSET = "-03:00"; // Argentina no tiene horario de verano

export const money = (n: number | string | null | undefined) =>
  "$" + Math.round(Number(n || 0)).toLocaleString("es-AR");

export const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: TZ, hour12: false });

export const dayLong = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });

/** fecha local (YYYY-MM-DD) de un instante */
export const localDate = (d: Date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** instante ISO a partir de fecha y hora locales */
export const toISO = (date: string, time: string) => new Date(`${date}T${time}:00${OFFSET}`).toISOString();

/** rango [inicio, fin) del día local */
export const dayRange = (date: string) => ({
  from: new Date(`${date}T00:00:00${OFFSET}`).toISOString(),
  to: new Date(new Date(`${date}T00:00:00${OFFSET}`).getTime() + 86400000).toISOString(),
});

export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00${OFFSET}`);
  d.setUTCDate(d.getUTCDate() + n);
  return localDate(d);
};

export const weekdayShort = (date: string) =>
  new Date(`${date}T12:00:00${OFFSET}`).toLocaleDateString("es-AR", { weekday: "short", timeZone: TZ }).replace(".", "");
export const dayNum = (date: string) => Number(date.slice(8, 10));

export const duration = (min: number) =>
  min < 60 ? `${min} min` : min % 60 === 0 ? `${min / 60} h` : `${Math.floor(min / 60)} h ${min % 60} min`;

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);

export const STATUS_LABEL: Record<string, string> = {
  reservado: "A confirmar",
  confirmado: "Confirmado",
  completado: "Atendido",
  cancelado: "Cancelado",
  no_asistio: "No vino",
};

/** Link de WhatsApp a partir de un teléfono argentino escrito de cualquier forma */
export const waLink = (phone: string | null | undefined, text?: string) => {
  let d = (phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length < 8) return null;
  if (!d.startsWith("54")) d = "549" + d;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};

export const dayShort = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: TZ }).replace(".", "");

export const monthShort = (date: string) =>
  new Date(`${date}T12:00:00${OFFSET}`).toLocaleDateString("es-AR", { month: "long", timeZone: TZ });

export const plural = (n: number, uno: string, muchos: string) => `${n} ${n === 1 ? uno : muchos}`;
