import { supabase } from "./supabase";
import { TZ } from "./format";

/* ---------- Color de marca ---------- */
export const MARCA_DEFECTO = "#121212";

/** Paleta curada: todos funcionan sobre hueso y blanco */
export const PALETA = [
  { hex: "#121212", nombre: "Negro" },
  { hex: "#7d1f33", nombre: "Bordó" },
  { hex: "#c2255c", nombre: "Frambuesa" },
  { hex: "#f2a7c3", nombre: "Rosa" },
  { hex: "#ff6a13", nombre: "Naranja" },
  { hex: "#c8a04b", nombre: "Dorado" },
  { hex: "#1f6b4a", nombre: "Bosque" },
  { hex: "#0f5c63", nombre: "Petróleo" },
  { hex: "#2b59c3", nombre: "Azul" },
  { hex: "#6f5fb8", nombre: "Lila" },
] as const;

export const esHex = (s: string | null | undefined): s is string => /^#[0-9a-f]{6}$/i.test(s ?? "");

function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contraste(a: string, b: string) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Texto que va arriba del color de marca: blanco si se lee bien (AA), si no tinta */
export function textoSobre(hex: string) {
  const blanco = contraste(hex, "#ffffff");
  return blanco >= 4.5 || blanco > contraste(hex, "#121212") ? "#ffffff" : "#121212";
}
/** Muy claro: sobre blanco casi no se ve */
export const muyClaro = (hex: string) => contraste(hex, "#ffffff") < 1.35;

/** Variables CSS para pintar la web pública con el color del negocio.
 *  Si el color se pierde contra el fondo del tema (negro sobre el tema oscuro), se da vuelta. */
export function marcaVars(hex: string | null | undefined, tema: Tema = "claro") {
  let c = esHex(hex) ? hex.toLowerCase() : MARCA_DEFECTO;
  if (tema === "oscuro" && contraste(c, "#0f0f0e") < 1.6) c = "#f5f5f0";
  return { "--color-marca": c, "--color-marca-texto": textoSobre(c) } as React.CSSProperties;
}

/* ---------- Sitio: tema, orden de secciones, composición, textos y qué se muestra (businesses.site) ---------- */
export type Tema = "claro" | "oscuro" | "clasico";
export type SeccionId = "servicios" | "galeria" | "equipo" | "ubicacion" | "contacto";
export type ParteId = "portada" | SeccionId;
export type CampoTexto = "superior" | "titulo" | "descripcion" | "boton";
export type TextosSeccion = Partial<Record<CampoTexto, string>>;
export type Sitio = {
  theme: Tema;
  order: SeccionId[];
  hidden: SeccionId[];
  layouts: Record<ParteId, string>;
  textos: Partial<Record<ParteId, TextosSeccion>>;
  /** elementos apagados ("servicios.precios", "ubicacion.mapa"…): todo lo que no está acá se muestra */
  off: string[];
  /** servicios en la web: en qué orden van y cuáles no se muestran (los nuevos aparecen solos, al final) */
  servicios: { orden: string[]; ocultos: string[] };
  /** punto de la foto de portada que no se tiene que cortar, en % */
  encuadre: { x: number; y: number };
};

export const TEMAS: { id: Tema; nombre: string; texto: string }[] = [
  { id: "claro", nombre: "Claro", texto: "Fondo claro y letras limpias" },
  { id: "oscuro", nombre: "Noche", texto: "Fondo oscuro, las fotos resaltan" },
  { id: "clasico", nombre: "Clásico", texto: "Tonos cálidos y títulos con serif" },
];
export const ORDEN_DEFECTO: SeccionId[] = ["servicios", "galeria", "equipo", "ubicacion", "contacto"];
type Parte = {
  nombre: string; titulo: string;
  /** texto del botón si el negocio no escribe otro */
  boton: string;
  composiciones: { id: string; nombre: string }[];
  /** elementos que se pueden apagar */
  opciones: { id: string; nombre: string; ayuda?: string }[];
};
export const PARTES: Record<ParteId, Parte> = {
  portada: {
    nombre: "Portada", titulo: "", boton: "Reservar turno",
    composiciones: [{ id: "lado", nombre: "Foto al costado" }, { id: "fondo", nombre: "Foto de fondo" }, { id: "centrada", nombre: "Centrada" }],
    opciones: [{ id: "logo", nombre: "Tu logo", ayuda: "Aparece en la portada, junto al nombre." }, { id: "estado", nombre: "Abierto o cerrado ahora" }, { id: "whatsapp", nombre: "Botón de WhatsApp" }, { id: "ubicacion", nombre: "Chip de ubicación" }, { id: "instagram", nombre: "Chip de Instagram" }],
  },
  servicios: {
    nombre: "Servicios", titulo: "Servicios", boton: "Reservar",
    composiciones: [{ id: "lista", nombre: "Lista" }, { id: "tarjetas", nombre: "Tarjetas" }, { id: "carta", nombre: "Carta" }],
    opciones: [{ id: "precios", nombre: "Precios" }, { id: "duracion", nombre: "Duración" }, { id: "categorias", nombre: "Agrupar por categoría", ayuda: "Si tus servicios tienen más de una." }],
  },
  galeria: {
    nombre: "Galería", titulo: "Trabajos", boton: "",
    composiciones: [{ id: "mosaico", nombre: "Mosaico" }, { id: "grilla", nombre: "Grilla" }, { id: "carrusel", nombre: "Carrusel" }],
    opciones: [],
  },
  equipo: {
    nombre: "Equipo", titulo: "Equipo", boton: "Reservar",
    composiciones: [{ id: "tarjetas", nombre: "Retratos" }, { id: "lista", nombre: "Lista" }, { id: "circulos", nombre: "Círculos" }],
    opciones: [{ id: "fotos", nombre: "Fotos", ayuda: "Apagado, va la inicial de cada uno." }, { id: "boton", nombre: "Botón para reservar con cada uno" }],
  },
  ubicacion: {
    nombre: "Ubicación", titulo: "Dónde estamos", boton: "Cómo llegar",
    composiciones: [{ id: "lado", nombre: "Mapa al costado" }, { id: "arriba", nombre: "Mapa arriba" }],
    opciones: [{ id: "mapa", nombre: "Mapa" }, { id: "horarios", nombre: "Horarios" }, { id: "estado", nombre: "Abierto o cerrado ahora" }],
  },
  contacto: {
    nombre: "Contacto", titulo: "¿Tenés alguna duda?", boton: "Escribinos",
    composiciones: [{ id: "banda", nombre: "Destacado" }, { id: "simple", nombre: "Simple" }],
    opciones: [{ id: "whatsapp", nombre: "Botón de WhatsApp" }, { id: "instagram", nombre: "Instagram" }],
  },
};
const PARTE_IDS = Object.keys(PARTES) as ParteId[];
const CAMPOS: CampoTexto[] = ["superior", "titulo", "descripcion", "boton"];
const OPCIONES = PARTE_IDS.flatMap((p) => PARTES[p].opciones.map((o) => `${p}.${o.id}`));
const pct = (v: unknown, defecto: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : defecto);

/** Lee businesses.site tolerando que falte todo o venga cualquier cosa */
export function normalizarSitio(raw: unknown): Sitio {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Sitio>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is SeccionId => ORDEN_DEFECTO.includes(x as SeccionId)) : []);
  const textosDe = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length <= 64))] : []);
  const orden = [...new Set(lista(r.order))];
  const layouts = {} as Record<ParteId, string>;
  const textos: Sitio["textos"] = {};
  for (const id of PARTE_IDS) {
    const pedido = (r.layouts as Record<string, unknown> | undefined)?.[id];
    layouts[id] = PARTES[id].composiciones.some((c) => c.id === pedido) ? String(pedido) : PARTES[id].composiciones[0].id;
    const t = (r.textos as Record<string, TextosSeccion> | undefined)?.[id];
    if (t && typeof t === "object") {
      const limpio: TextosSeccion = {};
      for (const k of CAMPOS) if (typeof t[k] === "string" && t[k]!.trim()) limpio[k] = t[k]!.slice(0, 200);
      if (Object.keys(limpio).length) textos[id] = limpio;
    }
  }
  const sv = (r.servicios && typeof r.servicios === "object" ? r.servicios : {}) as Partial<Sitio["servicios"]>;
  const enc = (r.encuadre && typeof r.encuadre === "object" ? r.encuadre : {}) as Partial<Sitio["encuadre"]>;
  return {
    theme: TEMAS.some((t) => t.id === r.theme) ? (r.theme as Tema) : "claro",
    order: [...orden, ...ORDEN_DEFECTO.filter((s) => !orden.includes(s))],
    hidden: [...new Set(lista(r.hidden))],
    layouts, textos,
    off: textosDe(r.off).filter((x) => OPCIONES.includes(x)),
    servicios: { orden: textosDe(sv.orden).slice(0, 200), ocultos: textosDe(sv.ocultos).slice(0, 200) },
    encuadre: { x: pct(enc.x, 50), y: pct(enc.y, 50) },
  };
}
export const tituloDe = (s: Sitio, id: SeccionId) => s.textos[id]?.titulo?.trim() || PARTES[id].titulo;
export const botonDe = (s: Sitio, id: ParteId) => s.textos[id]?.boton?.trim() || PARTES[id].boton;
/** ¿se muestra ese elemento? (`ve(sitio, "servicios", "precios")`) */
export const ve = (s: Sitio, parte: ParteId, opcion: string) => !s.off.includes(`${parte}.${opcion}`);

/** Los servicios como van en la web: en el orden elegido y sin los ocultos */
export function serviciosDelSitio<T extends { id: string }>(servicios: T[], s: Sitio, conOcultos = false): T[] {
  const pos = new Map(s.servicios.orden.map((id, i) => [id, i]));
  return servicios
    .map((x, i) => ({ x, k: pos.get(x.id) ?? 10000 + i }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.x)
    .filter((x) => conOcultos || !s.servicios.ocultos.includes(x.id));
}

/** Agrupa por categoría en el orden en que aparecen; sin categoría va al final */
export function porCategoria<T extends { category?: string | null }>(items: T[]) {
  const grupos: { cat: string | null; items: T[] }[] = [];
  for (const x of items) {
    const c = x.category?.trim() || null;
    const g = grupos.find((y) => y.cat === c);
    if (g) g.items.push(x); else grupos.push({ cat: c, items: [x] });
  }
  return [...grupos.filter((g) => g.cat), ...grupos.filter((g) => !g.cat)];
}

/* ---------- Fotos ---------- */
export const BUCKET = "sitios";
export const MAX_GALERIA = 12;
export type TipoFoto = "logo" | "portada" | "galeria" | "equipo" | "productos" | "clientes";
/** url: lo que se muestra. blob: si está, todavía no se subió */
export type Foto = { url: string; blob?: Blob };

const LADO: Record<TipoFoto, number> = { logo: 512, portada: 1600, galeria: 1200, equipo: 512, productos: 720, clientes: 1280 };

function cargar(file: File) {
  return new Promise<HTMLImageElement>((ok, mal) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("No pudimos abrir esa foto. Probá con otra (JPG o PNG)")); };
    img.src = url;
  });
}
const aBlob = (c: HTMLCanvasElement, tipo: string, q: number) => new Promise<Blob | null>((ok) => c.toBlob(ok, tipo, q));

/** Achica (y recorta en cuadrado si es logo o foto del equipo) en el navegador y devuelve un webp liviano */
export async function prepararFoto(file: File, tipo: TipoFoto): Promise<Foto> {
  if (!file.type.startsWith("image/")) throw new Error("Ese archivo no es una foto");
  const img = await cargar(file);
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (!sw || !sh) throw new Error("No pudimos abrir esa foto. Probá con otra");
  if (tipo === "logo" || tipo === "equipo" || tipo === "productos") {
    const l = Math.min(sw, sh);
    sx = (sw - l) / 2; sy = (sh - l) / 2; sw = sh = l;
  }
  const k = Math.min(1, LADO[tipo] / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const lienzo = document.createElement("canvas");
  lienzo.width = w; lienzo.height = h;
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no pudo procesar la foto");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  let blob = await aBlob(lienzo, "image/webp", 0.82);
  if (!blob || blob.type !== "image/webp") {
    // Navegadores que no exportan webp (Safari viejo): va en jpg, con fondo blanco por si tenía transparencia
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    blob = await aBlob(lienzo, "image/jpeg", 0.85);
  }
  if (!blob) throw new Error("Tu navegador no pudo procesar la foto");
  return { url: URL.createObjectURL(blob), blob };
}

/** Sube una foto ya preparada a <negocio>/<carpeta>/… y devuelve su link público */
export async function subirFoto(businessId: string, blob: Blob, tipo: TipoFoto) {
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const ruta = `${businessId}/${tipo}/${id}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
}

/** Borra del bucket las fotos que ya no se usan (si falla no pasa nada: quedan huérfanas) */
export async function borrarFotos(urls: (string | null | undefined)[]) {
  const marca = `/object/public/${BUCKET}/`;
  const rutas = urls.flatMap((u) => (u && u.includes(marca) ? [decodeURIComponent(u.split(marca)[1].split("?")[0])] : []));
  if (rutas.length) await supabase.storage.from(BUCKET).remove(rutas);
}

/* ---------- Horarios ---------- */
export type Hora = { weekday: number; opens: string; closes: string };
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const ORDEN = [1, 2, 3, 4, 5, 6, 0];
const hhmm = (t: string) => t.slice(0, 5).replace(/^0/, "");
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);

function ahoraLocal(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(v("weekday")), hora: `${v("hour")}:${v("minute")}` };
}

/** Días seguidos con el mismo horario van juntos: "Lunes a viernes · 9:00 a 13:00" */
export function horariosAgrupados(hours: Hora[]) {
  const { dia: hoy } = ahoraLocal();
  const porDia = ORDEN.map((wd) => ({
    wd,
    rangos: hours.filter((h) => h.weekday === wd).sort((a, b) => a.opens.localeCompare(b.opens)).map((h) => `${hhmm(h.opens)} a ${hhmm(h.closes)}`),
  }));
  const grupos: { dias: number[]; rangos: string[] }[] = [];
  for (const d of porDia) {
    const ult = grupos[grupos.length - 1];
    if (ult && ult.rangos.join() === d.rangos.join()) ult.dias.push(d.wd);
    else grupos.push({ dias: [d.wd], rangos: d.rangos });
  }
  return grupos.map((g) => ({
    dias: mayus(g.dias.length === 1 ? DIAS[g.dias[0]] : `${DIAS[g.dias[0]]} ${g.dias.length === 2 ? "y" : "a"} ${DIAS[g.dias[g.dias.length - 1]]}`),
    rangos: g.rangos,
    hoy: g.dias.includes(hoy),
  }));
}

/** "Abierto · cierra 20:00" / "Cerrado · abre 16:00" / "Cerrado · abre el lunes 9:00" */
export function estadoAhora(hours: Hora[]): { abierto: boolean; texto: string } | null {
  if (!hours.length) return null;
  const { dia, hora } = ahoraLocal();
  const de = (wd: number) => hours.filter((h) => h.weekday === wd).sort((a, b) => a.opens.localeCompare(b.opens));
  const actual = de(dia).find((h) => h.opens.slice(0, 5) <= hora && hora < h.closes.slice(0, 5));
  if (actual) return { abierto: true, texto: `Abierto · cierra ${hhmm(actual.closes)}` };
  const luego = de(dia).find((h) => h.opens.slice(0, 5) > hora);
  if (luego) return { abierto: false, texto: `Cerrado · abre ${hhmm(luego.opens)}` };
  for (let i = 1; i <= 7; i++) {
    const wd = (dia + i) % 7;
    const h = de(wd)[0];
    if (h) return { abierto: false, texto: `Cerrado · abre ${i === 1 ? "mañana" : `el ${DIAS[wd]}`} ${hhmm(h.opens)}` };
  }
  return null;
}

/* ---------- Mapa ---------- */
/** Busca la dirección en OpenStreetMap (Nominatim, sin clave). Devuelve null si no la encuentra. */
export async function ubicar(direccion: string): Promise<{ lat: number; lng: number; texto: string } | null> {
  const q = direccion.trim();
  if (q.length < 5) return null;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ar&accept-language=es&q=${encodeURIComponent(q)}`);
    if (!r.ok) return null;
    const [x] = (await r.json()) as { lat: string; lon: string; display_name: string }[];
    if (!x) return null;
    const lat = Number(x.lat), lng = Number(x.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng, texto: x.display_name.split(", ").slice(0, 4).join(", ") };
  } catch { return null; }
}

export function mapaEmbed(lat: number, lng: number) {
  const dx = 0.0045, dy = 0.0028;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - dx}%2C${lat - dy}%2C${lng + dx}%2C${lat + dy}&layer=mapnik&marker=${lat}%2C${lng}`;
}
export const comoLlegar = (direccion: string, lat?: number | null, lng?: number | null) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat != null && lng != null ? `${lat},${lng}` : direccion)}`;

/* ---------- SEO ---------- */
const SCHEMA: Record<string, string> = {
  barberia: "HairSalon", peluqueria: "HairSalon", unas: "NailSalon", estetica: "BeautySalon", depilacion: "BeautySalon", masajes: "DaySpa",
};
export const schemaTipo = (rubro: string) => SCHEMA[rubro] ?? "LocalBusiness";

/* ---------- Lo que devuelve public_business ---------- */
export type NegocioPublico = {
  id: string; name: string; slug: string; rubro: string; description: string | null; address: string | null; whatsapp: string | null;
  instagram: string | null; days_ahead: number; require_email: boolean;
  online_booking?: boolean; cancel_limit_hours?: number; reschedule_limit_hours?: number;
  logo_url?: string | null; cover_url?: string | null; brand_color?: string | null; gallery?: string[] | null;
  transfer_alias?: string | null; lat?: number | null; lng?: number | null; site?: unknown;
};
export type Publico = {
  business: NegocioPublico;
  services: { id: string; name: string; price: number; duration_min: number; category?: string | null }[];
  professionals: { id: string; name: string; photo_url?: string | null }[];
  hours: Hora[];
};
export type Preseleccion = { serviceId?: string; proId?: string };
