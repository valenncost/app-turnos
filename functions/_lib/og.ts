// Vista previa al compartir un link (WhatsApp, Instagram, iMessage): se escribe en el HTML antes de mandarlo.
// Son funciones puras para poder probarlas sin Cloudflare.

export type Meta = {
  titulo: string; descripcion: string; url: string; sitio: string;
  imagen?: string | null;
  /** la imagen es apaisada (portada): tarjeta grande. Si no (logo cuadrado), tarjeta chica */
  grande?: boolean;
  /** links personales (la tarjeta de sellos): que no los indexe Google */
  noIndexar?: boolean;
};

export const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const corto = (s: string, n: number) => { const t = s.replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };

export function etiquetas(m: Meta) {
  const t = escapar(corto(m.titulo, 90)), d = escapar(corto(m.descripcion, 200)), u = escapar(m.url);
  const img = m.imagen && /^https:\/\//.test(m.imagen) ? escapar(m.imagen) : null;
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}"/>`,
    `<link rel="canonical" href="${u}"/>`,
    m.noIndexar ? `<meta name="robots" content="noindex"/>` : "",
    `<meta property="og:type" content="website"/>`,
    `<meta property="og:site_name" content="${escapar(m.sitio)}"/>`,
    `<meta property="og:locale" content="es_AR"/>`,
    `<meta property="og:title" content="${t}"/>`,
    `<meta property="og:description" content="${d}"/>`,
    `<meta property="og:url" content="${u}"/>`,
    img ? `<meta property="og:image" content="${img}"/>` : "",
    `<meta name="twitter:card" content="${img && m.grande ? "summary_large_image" : "summary"}"/>`,
    `<meta name="twitter:title" content="${t}"/>`,
    `<meta name="twitter:description" content="${d}"/>`,
    img ? `<meta name="twitter:image" content="${img}"/>` : "",
  ].filter(Boolean).join("");
}

/** Saca el título y la descripción genéricos de la app y pone los del negocio. Si el HTML no tiene <head>, lo devuelve igual. */
export function reescribir(html: string, m: Meta) {
  if (!/<head[^>]*>/i.test(html)) return html;
  const limpio = html
    .replace(/<title>[^<]*<\/title>/i, "")
    .replace(/<meta\s+name="description"[^>]*>/gi, "")
    .replace(/<meta\s+(?:property|name)="(?:og|twitter):[^"]*"[^>]*>/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>/gi, "")
    .replace(/<meta\s+name="robots"[^>]*>/gi, "");
  // después del charset (o apenas abre <head>), para que quede entre lo primero que lee quien arma la vista previa
  const ancla = limpio.match(/<meta\s+charset="[^"]*"\s*\/?>/i) ?? limpio.match(/<head[^>]*>/i);
  if (!ancla || ancla.index === undefined) return html;
  const en = ancla.index + ancla[0].length;
  return limpio.slice(0, en) + etiquetas(m) + limpio.slice(en);
}

/* ---------- Qué se muestra de cada cosa ---------- */
export type NegocioOg = { name: string; slug: string; description?: string | null; address?: string | null; cover_url?: string | null; logo_url?: string | null };
export function metaNegocio(b: NegocioOg, origen: string, sitio: string): Meta {
  return {
    titulo: `${b.name} · Reservá tu turno`,
    descripcion: b.description?.trim() || `Reservá tu turno online en ${b.name}${b.address ? `, ${b.address}` : ""}. Elegí día y horario en un minuto.`,
    url: `${origen}/r/${b.slug}`, sitio, imagen: b.cover_url || b.logo_url, grande: Boolean(b.cover_url),
  };
}
export type TarjetaOg = { business: string; reward?: string | null; visits_required?: number; logo_url?: string | null };
export function metaTarjeta(t: TarjetaOg, url: string, sitio: string): Meta {
  return {
    titulo: `Tu tarjeta de sellos en ${t.business}`,
    descripcion: t.reward ? `Sumá un sello en cada visita${t.visits_required ? ` y al llegar a ${t.visits_required}` : ""}: ${t.reward}.` : `Sumá un sello cada vez que venís a ${t.business}.`,
    url, sitio, imagen: t.logo_url, grande: false, noIndexar: true,
  };
}

/** La respuesta con el HTML reescrito. Se revalida siempre (el HTML apunta a archivos del último deploy). */
export function respuesta(html: string, base: Response) {
  const h = new Headers(base.headers);
  h.set("content-type", "text/html; charset=utf-8");
  h.set("cache-control", "public, max-age=0, must-revalidate");
  h.delete("content-length"); h.delete("etag");
  return new Response(html, { status: 200, headers: h });
}
