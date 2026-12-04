"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { waLink } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { marcaVars, normalizarSitio, schemaTipo, type Hora, type NegocioPublico, type Preseleccion, type Publico } from "@/lib/sitio";
import { FullMessage, Skeleton } from "@/components/ui";
import { SitioPublico } from "@/components/sitio-publico";
import { MisTurnos, Reserva } from "@/components/reserva";

/** Lo que manda el editor "Mi sitio" a la vista previa (cambios todavía sin guardar) */
type Borrador = { type: "sitio:borrador"; business?: Partial<NegocioPublico>; fotos?: Record<string, string | null>; foco?: string };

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

  useEffect(() => {
    const s = window.location.pathname.split("/").filter(Boolean)[1] ?? new URLSearchParams(location.search).get("n");
    if (!s) { setNotFound(true); return; }
    const enVista = new URLSearchParams(location.search).has("vista") && window.parent !== window;
    setVista(enVista);
    supabase.rpc("public_business", { p_slug: s }).then(({ data }) => {
      if (!data) { setNotFound(true); return; }
      const d = data as NegocioPublico & { services: Publico["services"]; professionals: Publico["professionals"]; hours?: Hora[] };
      setBase({ business: d, services: d.services ?? [], professionals: d.professionals ?? [], hours: d.hours ?? [] });
      if (!enVista && location.hash === "#reservar") setReserva({});
    });
  }, []);

  // Vista previa: el editor manda el borrador por postMessage (mismo origen)
  useEffect(() => {
    if (!vista) return;
    const m = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return;
      const d = e.data as Borrador;
      if (d?.type !== "sitio:borrador") return;
      setBorrador(d);
      if (d.foco) requestAnimationFrame(() => document.getElementById(d.foco!)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    };
    window.addEventListener("message", m);
    window.parent.postMessage({ type: "sitio:listo" }, location.origin);
    return () => window.removeEventListener("message", m);
  }, [vista]);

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
    <main className="min-h-dvh max-w-[1120px] mx-auto px-5 pt-5 space-y-4" aria-busy="true">
      <div className="flex items-center gap-3 h-11"><Skeleton className="size-9 !rounded-[11px]" /><Skeleton className="h-5 w-36" /></div>
      <Skeleton className="h-[230px] !rounded-[24px]" />
      <Skeleton className="h-10 w-64 !mt-7" /><Skeleton className="h-5 w-48" />
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[76px] !rounded-[18px]" />)}
      <span className="sr-only" role="status">Cargando…</span>
    </main>
  );

  return (
    <div className={`tema-${tema} min-h-dvh`} style={marcaVars(data.business.brand_color, tema)}>
      <main><SitioPublico data={data} onReservar={abrir} onMisTurnos={() => setMisTurnos(true)} /></main>
      {reserva && <Reserva data={data} pre={reserva} vista={vista} onClose={cerrar} />}
      <MisTurnos open={misTurnos} onClose={() => setMisTurnos(false)} slug={data.business.slug} />
    </div>
  );
}
