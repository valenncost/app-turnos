"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { waLink } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { marcaVars, normalizarSitio, schemaTipo, type Hora, type NegocioPublico, type Preseleccion, type Publico } from "@/lib/sitio";
import { FullMessage, Skeleton } from "@/components/ui";
import { SitioPublico } from "@/components/sitio-publico";
import { MarcaLink } from "@/components/marca";
import { MisTurnos, Reserva } from "@/components/reserva";

/** Lo que manda el editor "Mi sitio" a la vista previa (cambios todavía sin guardar) */
type Borrador = {
  type: "sitio:borrador"; business?: Partial<NegocioPublico>; fotos?: Record<string, string | null>;
  /** sección a la que hay que ir */
  foco?: string;
  /** sección abierta en el editor (se marca con un borde) */
  parte?: string;
  /** tocar una sección la elige en el editor, en vez de usar la página */
  elegir?: boolean;
};

// Solo en la vista previa del editor: las secciones se pueden elegir tocándolas
const CSS_VISTA = `
[data-parte] { cursor: pointer; position: relative; }
[data-parte]::after { content: ""; position: absolute; inset: -12px 6px; border-radius: 16px; border: 2px solid transparent; pointer-events: none; z-index: 5; transition: border-color .15s; }
[data-parte="portada"]::after { inset: 4px; }
[data-parte]:hover::after { border: 2px dashed rgb(255 106 19 / 0.7); }
[data-parte][data-elegida]::after { border: 2px solid #ff6a13; }
`;

const DIA = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** title, description y datos estructurados (schema.org) del negocio, puestos desde el navegador */
function ponerSeo(d: Publico) {
  const b = d.business;
  const url = `${location.origin}/r/${b.slug}`;
  const desc = b.description?.trim() || `Reservá tu turno online en ${b.name}${b.address ? `, ${b.address}` : ""}.`;
  document.title = `${b.name} · Reservá tu turno`;
  const meta = (attr: "name" | "property", k: string, v: string) => {
    let m = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${k}"]`);
    if (!m) { m = document.createElement("meta"); m.setAttribute(attr, k); document.head.appendChild(m); }
    m.content = v;
  };
  meta("name", "description", desc);
  meta("property", "og:title", b.name);
  meta("property", "og:description", desc);
  if (b.cover_url || b.logo_url) meta("property", "og:image", (b.cover_url || b.logo_url)!);
  const wa = waLink(b.whatsapp);
  const ld = {
    "@context": "https://schema.org", "@type": schemaTipo(b.rubro), name: b.name, description: desc, url,
    image: [b.cover_url, ...(b.gallery ?? [])].filter(Boolean), logo: b.logo_url || undefined,
    telephone: wa ? `+${wa.split("wa.me/")[1]}` : undefined,
    address: b.address ? { "@type": "PostalAddress", streetAddress: b.address, addressCountry: "AR" } : undefined,
    geo: b.lat != null && b.lng != null ? { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lng } : undefined,
    sameAs: b.instagram ? [`https://instagram.com/${b.instagram}`] : undefined,
    priceRange: "$$", currenciesAccepted: "ARS",
    openingHoursSpecification: d.hours.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: DIA[h.weekday], opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) })),
    makesOffer: d.services.map((s) => ({ "@type": "Offer", price: Number(s.price), priceCurrency: "ARS", itemOffered: { "@type": "Service", name: s.name } })),
    potentialAction: { "@type": "ReserveAction", target: `${url}#reservar` },
  };
  let s = document.getElementById("ld-negocio");
  if (!s) { s = document.createElement("script"); s.id = "ld-negocio"; (s as HTMLScriptElement).type = "application/ld+json"; document.head.appendChild(s); }
  s.textContent = JSON.stringify(ld);
}

export default function WebDelNegocio() {
  const [base, setBase] = useState<Publico | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [vista, setVista] = useState(false); // adentro de la vista previa del editor
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [reserva, setReserva] = useState<Preseleccion | null>(null);
  const [misTurnos, setMisTurnos] = useState(false);
  const [motion, setMotion] = useState(false); // animaciones: solo si el visitante no pidió "reducir movimiento"

  useEffect(() => {
    const s = window.location.pathname.split("/").filter(Boolean)[1] ?? new URLSearchParams(location.search).get("n");
    if (!s) { setNotFound(true); return; }
    const enVista = new URLSearchParams(location.search).has("vista") && window.parent !== window;
    setVista(enVista);
    setMotion(!window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof IntersectionObserver !== "undefined");
    supabase.rpc("public_business", { p_slug: s }).then(({ data }) => {
      if (!data) { setNotFound(true); return; }
      const d = data as NegocioPublico & { services: Publico["services"]; professionals: Publico["professionals"]; hours?: Hora[] };
      setBase({ business: d, services: d.services ?? [], professionals: d.professionals ?? [], hours: d.hours ?? [] });
      if (!enVista && location.hash === "#reservar" && d.online_booking !== false) setReserva({});
    });
  }, []);

  // Vista previa: avisa "listo" (y lo repite hasta que el editor conteste) y recibe el borrador por postMessage (mismo origen)
  const elegir = useRef(false);
  useEffect(() => {
    if (!vista) return;
    let recibido = false;
    const avisar = () => window.parent.postMessage({ type: "sitio:listo" }, location.origin);
    const m = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return;
      const d = e.data as Borrador | { type: "sitio:ping" };
      if (d?.type === "sitio:ping") return avisar();
      if (d?.type !== "sitio:borrador") return;
      recibido = true;
      elegir.current = Boolean(d.elegir);
      setBorrador(d);
      if (d.foco) requestAnimationFrame(() => document.getElementById(d.foco!)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    };
    window.addEventListener("message", m);
    avisar();
    const t = setInterval(() => { if (recibido) clearInterval(t); else avisar(); }, 500);
    // tocar una sección la abre en el editor (y no dispara lo que haya abajo)
    const clic = (e: MouseEvent) => {
      const el = elegir.current ? (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-parte]") : null;
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      window.parent.postMessage({ type: "sitio:elegir", parte: el.dataset.parte }, location.origin);
    };
    document.addEventListener("click", clic, true);
    return () => { window.removeEventListener("message", m); clearInterval(t); document.removeEventListener("click", clic, true); };
  }, [vista]);
  // marca la sección que está abierta en el editor
  const parteElegida = borrador?.elegir ? borrador.parte : undefined;
  useEffect(() => {
    document.querySelectorAll("[data-elegida]").forEach((el) => el.removeAttribute("data-elegida"));
    if (parteElegida) document.querySelector(`[data-parte="${parteElegida}"]`)?.setAttribute("data-elegida", "");
  });

  const data = useMemo<Publico | null>(() => {
    if (!base) return null;
    if (!borrador) return base;
    return {
      ...base,
      business: { ...base.business, ...borrador.business },
      professionals: base.professionals.map((p) => (borrador.fotos && p.id in borrador.fotos ? { ...p, photo_url: borrador.fotos[p.id] } : p)),
    };
  }, [base, borrador]);

  useEffect(() => { if (base && !vista) ponerSeo(base); }, [base, vista]);

  // El botón "atrás" del celu cierra la reserva en vez de salir del sitio
  useEffect(() => {
    const pop = () => setReserva(null);
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const abrir = useCallback((pre: Preseleccion = {}) => {
    setReserva(pre);
    if (location.hash !== "#reservar") window.history.pushState({ reserva: true }, "", "#reservar");
  }, []);
  const cerrar = useCallback(() => {
    if (window.history.state?.reserva) window.history.back();
    else { setReserva(null); if (location.hash === "#reservar") window.history.replaceState(null, "", location.pathname + location.search); }
  }, []);

  const tema = normalizarSitio(data?.business.site).theme;
  useEffect(() => {
    // que el rebote del scroll no muestre otro color
    const fondo = { claro: "#f5f5f0", oscuro: "#0f0f0e", clasico: "#f7f2e9" }[tema];
    document.documentElement.style.background = fondo;
    document.body.style.background = fondo;
    return () => { document.documentElement.style.background = ""; document.body.style.background = ""; };
  }, [tema]);

  if (notFound) return <FullMessage img={ICONO.lupa} title="No encontramos este negocio" text="Revisá el link que te pasaron: puede que le falte o le sobre una letra." />;
  if (!data) return (
    <main className="min-h-dvh max-w-[1120px] mx-auto px-5 pt-2.5 space-y-4" aria-busy="true">
      <div className="flex items-center h-11"><MarcaLink /></div>
      <Skeleton className="h-[230px] !rounded-[24px]" />
      <Skeleton className="h-10 w-64 !mt-7" /><Skeleton className="h-5 w-48" />
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[76px] !rounded-[18px]" />)}
      <span className="sr-only" role="status">Cargando…</span>
    </main>
  );

  return (
    <div className={`tema-${tema} min-h-dvh${motion ? " con-motion" : ""}`} style={marcaVars(data.business.brand_color, tema)}>
      {vista && borrador?.elegir && <style>{CSS_VISTA}</style>}
      <main><SitioPublico data={data} onReservar={abrir} onMisTurnos={() => setMisTurnos(true)} /></main>
      {reserva && <Reserva data={data} pre={reserva} vista={vista} onClose={cerrar} />}
      <MisTurnos open={misTurnos} onClose={() => setMisTurnos(false)} slug={data.business.slug} />
    </div>
  );
}
