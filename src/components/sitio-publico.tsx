"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, AtSign, CalendarCheck, ChevronLeft, ChevronRight, Clock, MapPin, Navigation, X } from "lucide-react";
import { duration, money, waLink } from "@/lib/format";
import { RUBROS, rubroIcon } from "@/lib/rubros";
import { APP_NAME } from "@/lib/brand";
import {
  PARTES, botonDe, comoLlegar, estadoAhora, horariosAgrupados, mapaEmbed, normalizarSitio, porCategoria, serviciosDelSitio, tituloDe, ve,
  type Preseleccion, type Publico, type SeccionId, type Sitio,
} from "@/lib/sitio";
import { Icon3D, Img, WhatsAppButton, WhatsAppIcon, cx } from "./ui";
import { MarcaLink } from "./marca";

type Reservar = (pre?: Preseleccion) => void;
/** Con las reservas online apagadas, los botones de reservar pasan a ser un chat de WhatsApp */
const consulta = (data: Publico, que?: string) =>
  waLink(data.business.whatsapp, `Hola! Quiero sacar un turno${que ? ` para ${que}` : ""} en ${data.business.name}.`);
export const reservaOnline = (data: Publico) => data.business.online_booking !== false;
const ANCHO = "mx-auto w-full max-w-[1120px] px-5";
/** Entrada al hacer scroll: `{...rev(i)}` en lo que tiene que aparecer (i = orden, para escalonar). Ver globals.css. */
const rev = (i = 0, tipo = "") => ({ "data-rev": tipo, style: { "--i": Math.min(i, 8) } as React.CSSProperties });
const heroIn = (i: number) => ({ style: { "--i": i } as React.CSSProperties });
const btnMarca = "inline-flex items-center justify-center gap-2 rounded-[var(--radius-boton)] bg-marca text-marca-texto font-semibold tracking-[-0.01em] whitespace-nowrap transition-[transform,filter] duration-150 hover:brightness-110 active:scale-[0.97]";
const chip = "inline-flex items-center justify-center gap-2 h-11 px-3.5 rounded-[var(--radius-boton)] border text-[14px] font-medium whitespace-nowrap transition-[border-color,background-color] duration-150";

/** Secciones que tienen algo para mostrar, en el orden que eligió el negocio */
export function seccionesVisibles(data: Publico, sitio: Sitio): SeccionId[] {
  const b = data.business;
  const hay: Record<SeccionId, boolean> = {
    servicios: true,
    galeria: (b.gallery ?? []).length > 0,
    equipo: data.professionals.length > 1 || data.professionals.some((p) => p.photo_url),
    ubicacion: Boolean(b.address) || (data.hours.length > 0 && ve(sitio, "ubicacion", "horarios")),
    contacto: (Boolean(waLink(b.whatsapp)) && ve(sitio, "contacto", "whatsapp")) || (Boolean(b.instagram) && ve(sitio, "contacto", "instagram")),
  };
  return sitio.order.filter((s) => hay[s] && !sitio.hidden.includes(s));
}

/* ---------- Logo chico (barra y pasos de la reserva) ---------- */
export function LogoMini({ logo, name, size = 36 }: { logo?: string | null; name: string; size?: number }) {
  return logo
    ? <Img src={logo} alt="" className="shrink-0 rounded-[11px] object-cover border border-linea bg-tarjeta" style={{ width: size, height: size }} />
    : <span aria-hidden className="shrink-0 rounded-[11px] bg-marca text-marca-texto grid place-items-center font-semibold" style={{ width: size, height: size, fontSize: size * 0.44 }}>{name.trim()[0]?.toUpperCase() ?? "·"}</span>;
}

/* ---------- Sitio completo ---------- */
export function SitioPublico({ data, onReservar, onMisTurnos }: { data: Publico; onReservar: Reservar; onMisTurnos: () => void }) {
  const b = data.business;
  const sitio = normalizarSitio(b.site);
  const visibles = seccionesVisibles(data, sitio);
  const anclas = visibles.filter((s) => s !== "contacto");
  const online = reservaOnline(data);
  const wa = consulta(data);

  // Entradas al hacer scroll: lo que tiene data-rev aparece cuando entra en pantalla (una sola vez).
  // Corre después de cada render para tomar también lo que se monta después (cambios desde el editor).
  const mirador = useRef<IntersectionObserver | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { (e.target as HTMLElement).dataset.visto = "si"; io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    mirador.current = io;
    return () => { io.disconnect(); mirador.current = null; };
  }, []);
  useEffect(() => {
    document.querySelectorAll<HTMLElement>("[data-rev]:not([data-visto])").forEach((el) => mirador.current?.observe(el));
  });

  return (
    <>
      <header className="sticky top-0 z-30 bg-hueso/85 backdrop-blur-xl border-b border-linea">
        <div className={cx(ANCHO, "h-16 flex items-center gap-2")}>
          {/* Arriba a la izquierda va la marca de la plataforma; el negocio (logo, nombre, fotos) va en la portada */}
          <MarcaLink className="mr-auto shrink-0" nuevaPestana />
          <nav aria-label="Secciones" className="hidden lg:flex items-center mr-2">
            {anclas.map((s) => <a key={s} href={`#${s}`} className="h-11 px-3.5 grid place-items-center rounded-[var(--radius-boton)] text-[14px] font-medium text-tinta-2 hover:text-tinta hover:bg-hueso-2 transition-colors">{PARTES[s].nombre}</a>)}
          </nav>
          <button type="button" onClick={onMisTurnos} aria-label="Mis turnos" title="Mis turnos"
            className="h-11 px-3 inline-flex items-center gap-2 rounded-[var(--radius-boton)] text-[14px] font-medium text-tinta-2 hover:text-tinta hover:bg-hueso-2 transition-colors shrink-0">
            <CalendarCheck className="size-[18px]" /><span className="hidden sm:inline">Mis turnos</span>
          </button>
          {online ? <button type="button" onClick={() => onReservar()} className={cx(btnMarca, "h-11 px-4 text-[14px] shrink-0")}>Reservar</button>
            : wa && <WhatsAppButton href={wa} size="sm" className="shrink-0">Escribinos</WhatsAppButton>}
        </div>
      </header>

      <Portada data={data} sitio={sitio} onReservar={onReservar} ubicacionVisible={visibles.includes("ubicacion")} />

      {visibles.map((s) => {
        const titulo = tituloDe(sitio, s), desc = sitio.textos[s]?.descripcion, sup = sitio.textos[s]?.superior, forma = sitio.layouts[s];
        if (s === "contacto") return <Contacto key={s} data={data} sitio={sitio} titulo={titulo} desc={desc} sup={sup} forma={forma} />;
        return (
          <section key={s} id={s} data-parte={s} className={cx(ANCHO, "scroll-mt-24 mt-16 lg:mt-24")}>
            <div className="mb-5 lg:mb-7" {...rev()}>
              {sup && <p className="uppercase tracking-[0.12em] text-[12px] font-semibold text-tinta-3 mb-2">{sup}</p>}
              <h2 className="titular text-[28px] lg:text-[36px] leading-[1.1]">{titulo}</h2>
              {desc && <p className="text-tinta-2 mt-2 max-w-[560px]">{desc}</p>}
            </div>
            {s === "servicios" && <Servicios data={data} sitio={sitio} forma={forma} onReservar={onReservar} />}
            {s === "galeria" && <Galeria fotos={b.gallery ?? []} forma={forma} />}
            {s === "equipo" && <Equipo data={data} sitio={sitio} forma={forma} onReservar={onReservar} />}
            {s === "ubicacion" && <Ubicacion data={data} sitio={sitio} forma={forma} />}
          </section>
        );
      })}

      <footer className={cx(ANCHO, "mt-16 lg:mt-24")}>
        <div className="border-t border-linea py-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px] text-tinta-3">
          <p>© {new Date().getFullYear()} {b.name}</p>
          <p>Reservas con <span className="font-semibold text-tinta tracking-[-0.03em]">{APP_NAME}<span className="text-acento">.</span></span></p>
        </div>
      </footer>
    </>
  );
}

/* ---------- Portada ---------- */
function Portada({ data, sitio, onReservar, ubicacionVisible }: { data: Publico; sitio: Sitio; onReservar: Reservar; ubicacionVisible: boolean }) {
  const b = data.business;
  const forma = sitio.layouts.portada;
  const estado = ve(sitio, "portada", "estado") ? estadoAhora(data.hours) : null;
  const rubro = RUBROS.find((r) => r.id === b.rubro && r.id !== "otro")?.label;
  const superior = sitio.textos.portada?.superior?.trim() || rubro;
  const online = reservaOnline(data);
  const wa = ve(sitio, "portada", "whatsapp") && online ? waLink(b.whatsapp) : null;
  const waReserva = consulta(data);
  const sobre = forma === "fondo"; // el texto va arriba de la foto (o del color de marca)
  const centro = forma === "centrada";
  const claro = sobre ? (b.cover_url ? "text-white" : "text-marca-texto") : "";

  const logo = ve(sitio, "portada", "logo") ? b.logo_url : null;
  // la foto entra con un zoom suave y se mueve apenas más lento que la página (parallax, solo con CSS)
  const arte = b.cover_url
    ? <div className="size-full overflow-hidden"><div className="size-full portada-capa"><Img src={b.cover_url} alt={`Foto de ${b.name}`} className="size-full object-cover hero-foto" style={{ objectPosition: `${sitio.encuadre.x}% ${sitio.encuadre.y}%` }} /></div></div>
    : (
      <div className="relative size-full bg-marca grid place-items-center overflow-hidden hero-foto">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(90%_70%_at_100%_0%,rgb(255_255_255/0.16),transparent_60%)]" />
        {!sobre && (logo
          ? <Img src={logo} alt={`Logo de ${b.name}`} className="relative size-24 lg:size-32 rounded-[28px] object-cover border-4 border-white/20" />
          : <Icon3D src={rubroIcon(b.rubro)} size={132} className="relative animate-flota max-lg:!size-[104px]" />)}
      </div>
    );

  const texto = (
    <div className={cx(centro && "text-center flex flex-col items-center", claro)}>
      {logo && (centro || sobre || b.cover_url) && (
        <Img src={logo} alt={`Logo de ${b.name}`} {...heroIn(0)}
          className={cx("hero-in object-cover bg-tarjeta", centro ? "size-20 rounded-[24px] border border-linea mb-5" : "size-14 lg:size-16 rounded-[18px] mb-4 lg:mb-5", !centro && (sobre ? "border-2 border-white/25" : "border border-linea"))} />
      )}
      {(superior || estado) && (
        <p {...heroIn(1)} className={cx("hero-in flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-medium", centro && "justify-center")}>
          {superior && <span className={cx("uppercase tracking-[0.12em] text-[12px] font-semibold", sobre ? "opacity-80" : "text-tinta-3")}>{superior}</span>}
          {superior && estado && <span aria-hidden className={sobre ? "opacity-50" : "text-gris"}>·</span>}
          {estado && <span className={cx("inline-flex items-center gap-1.5 num", sobre ? "opacity-90" : "text-tinta-2")}><span className={cx("size-2 rounded-full", estado.abierto ? "bg-[#2fa866]" : "bg-gris")} />{estado.texto}</span>}
        </p>
      )}
      <h1 {...heroIn(2)} className="hero-in titular text-[42px] leading-[1.02] lg:text-[68px] mt-3 lg:mt-4 break-words">{b.name}</h1>
      {b.description && <p {...heroIn(3)} className={cx("hero-in text-[17px] lg:text-[19px] leading-snug mt-3 lg:mt-5 max-w-[520px]", sobre ? "opacity-85" : "text-tinta-2")}>{b.description}</p>}
      {!online && (
        <p {...heroIn(4)} className={cx("hero-in inline-flex items-center gap-2 min-h-9 px-3 py-1.5 rounded-full text-[13.5px] font-medium mt-5 lg:mt-7", sobre ? "bg-white/15 backdrop-blur" : "bg-hueso-2 text-tinta-2")}>
          <span className="size-2 rounded-full bg-gris shrink-0" />No está tomando reservas online
        </p>
      )}
      <div {...heroIn(5)} className={cx("hero-in flex flex-wrap gap-2", online ? "mt-6 lg:mt-8" : "mt-3", centro && "justify-center")}>
        {online ? (
          <button type="button" onClick={() => onReservar()} className={cx(btnMarca, "h-14 px-6 text-[16px] max-sm:w-full", sobre && !b.cover_url && "!bg-marca-texto !text-marca")}>
            {botonDe(sitio, "portada")} <ArrowRight className="size-[18px]" />
          </button>
        ) : waReserva && <WhatsAppButton href={waReserva} size="lg" className="max-sm:w-full">Escribinos por WhatsApp</WhatsAppButton>}
        {wa && <WhatsAppButton href={wa} size="sm" className="!h-11 sm:!h-14 sm:px-5">WhatsApp</WhatsAppButton>}
        {b.address && ve(sitio, "portada", "ubicacion") && (
          <a href={ubicacionVisible ? "#ubicacion" : comoLlegar(b.address, b.lat, b.lng)} {...(ubicacionVisible ? {} : { target: "_blank", rel: "noreferrer" })}
            className={cx(chip, "sm:h-14 sm:px-5", sobre ? "border-current/25 bg-white/10 backdrop-blur hover:bg-white/20" : "border-linea bg-tarjeta hover:border-gris")}>
            <MapPin className="size-4" />Ubicación
          </a>
        )}
        {b.instagram && ve(sitio, "portada", "instagram") && (
          <a href={`https://instagram.com/${b.instagram}`} target="_blank" rel="noreferrer"
            className={cx(chip, "sm:h-14 sm:px-5", sobre ? "border-current/25 bg-white/10 backdrop-blur hover:bg-white/20" : "border-linea bg-tarjeta hover:border-gris")}>
            <AtSign className="size-4" />{b.instagram}
          </a>
        )}
      </div>
    </div>
  );

  if (sobre) return (
    <section id="inicio" data-parte="portada" className="relative isolate scroll-mt-16 lg:mx-auto lg:max-w-[1120px] lg:px-5 lg:pt-6">
      <div className="relative min-h-[520px] lg:min-h-[560px] flex items-end lg:rounded-[32px] overflow-hidden">
        <div className="absolute inset-0 -z-10">{arte}</div>
        {b.cover_url && <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />}
        <div className="w-full px-5 pb-7 pt-24 lg:px-12 lg:pb-12">{texto}</div>
      </div>
    </section>
  );
  if (centro) return (
    <section id="inicio" data-parte="portada" className={cx(ANCHO, "scroll-mt-16 pt-10 lg:pt-16")}>
      {texto}
      <div className="mt-9 lg:mt-12 rounded-[24px] lg:rounded-[32px] overflow-hidden aspect-[16/10] lg:aspect-[21/9] border border-linea">{arte}</div>
    </section>
  );
  return (
    <section id="inicio" data-parte="portada" className="scroll-mt-16 lg:mx-auto lg:max-w-[1120px] lg:px-5 lg:py-14 lg:grid lg:grid-cols-2 lg:gap-14 lg:items-center">
      <div className={cx("lg:order-2 lg:rounded-[32px] overflow-hidden lg:aspect-[5/4]", b.cover_url ? "h-[250px] lg:h-auto" : "h-[168px] lg:h-auto")}>{arte}</div>
      <div className="px-5 lg:px-0 pt-7 lg:pt-0">{texto}</div>
    </section>
  );
}

/* ---------- Servicios ---------- */
type Svc = Publico["services"][number];
/** Cada servicio es un botón que abre la reserva; con las reservas apagadas, un link a WhatsApp (o nada) */
function Fila({ s, data, onReservar, className, children, i }: { s: Svc; data: Publico; onReservar: Reservar; className: string; children: React.ReactNode; i?: number }) {
  const r = i === undefined ? {} : rev(i);
  if (reservaOnline(data)) return <button type="button" onClick={() => onReservar({ serviceId: s.id })} className={cx("text-left", className)} {...r}>{children}</button>;
  const wa = consulta(data, s.name);
  return wa ? <a href={wa} target="_blank" rel="noreferrer" className={className} {...r}>{children}</a> : <div className={className} {...r}>{children}</div>;
}
function Servicios({ data, sitio, forma, onReservar }: { data: Publico; sitio: Sitio; forma: string; onReservar: Reservar }) {
  const lista = serviciosDelSitio(data.services, sitio);
  if (lista.length === 0) return <p className="rounded-[var(--radius-card)] border border-dashed border-gris/60 p-6 text-tinta-3">Todavía no hay servicios cargados. Volvé a probar en un rato.</p>;
  const precios = ve(sitio, "servicios", "precios"), dur = ve(sitio, "servicios", "duracion");
  const online = reservaOnline(data);
  const boton = botonDe(sitio, "servicios");
  const cats = porCategoria(lista);
  const grupos = ve(sitio, "servicios", "categorias") && cats.filter((g) => g.cat).length > 1 ? cats : [{ cat: null, items: lista }];

  const accion = (cls: string) => online ? <span className={cx(btnMarca, cls)}>{boton}</span>
    : consulta(data) ? <span className={cx("inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-boton)] bg-whatsapp text-white font-semibold whitespace-nowrap", cls)}><WhatsAppIcon className="!size-4" />Consultar</span> : null;
  const duracion = (s: Svc) => dur && <span className="text-[13px] text-tinta-3 flex items-center gap-1 mt-0.5"><Clock className="size-3.5" />{duration(s.duration_min)}</span>;

  return (
    <div className="space-y-8">
      {grupos.map((g) => (
        <div key={g.cat ?? "resto"}>
          {grupos.length > 1 && <h3 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-tinta-3 mb-3">{g.cat ?? "Otros"}</h3>}
          {forma === "tarjetas" ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              {g.items.map((s, i) => (
                <Fila key={s.id} s={s} i={i} data={data} onReservar={onReservar} className="group flex flex-col bg-tarjeta border border-linea shadow-card rounded-[20px] p-4 transition-[border-color,box-shadow,transform] duration-300 ease-[var(--ease-salida)] hover:border-gris hover:shadow-flota hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]">
                  <span className="font-semibold tracking-[-0.01em] leading-snug">{s.name}</span>
                  {duracion(s)}
                  {precios && <span className="num text-[22px] font-semibold tracking-[-0.03em] mt-auto pt-5">{money(s.price)}</span>}
                  {accion(cx("h-10 text-[14px] w-full", precios ? "mt-3" : "mt-auto !mt-5"))}
                </Fila>
              ))}
            </div>
          ) : forma === "carta" ? (
            <div className="grid lg:grid-cols-2 gap-x-14">
              {g.items.map((s, i) => (
                <Fila key={s.id} s={s} i={i} data={data} onReservar={onReservar} className="group w-full flex items-baseline gap-3 py-3.5 min-h-[56px] border-b border-linea transition-[border-color,opacity] duration-200 hover:border-tinta active:opacity-60">
                  <span className="min-w-0">
                    <span className="block font-semibold tracking-[-0.01em] text-[17px] leading-snug">{s.name}</span>
                    {dur && <span className="block text-[13px] text-tinta-3 mt-0.5">{duration(s.duration_min)}</span>}
                  </span>
                  <span aria-hidden className="flex-1 border-b border-dotted border-gris/70 translate-y-[-4px] min-w-6" />
                  {precios ? <span className="num font-semibold text-[17px] tracking-[-0.02em] transition-transform duration-300 ease-[var(--ease-salida)] group-hover:-translate-x-0.5">{money(s.price)}</span>
                    : <ArrowRight className="size-4 text-tinta-3 self-center transition-transform group-hover:translate-x-0.5" />}
                </Fila>
              ))}
            </div>
          ) : (
            <div className="bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] divide-y divide-linea overflow-hidden" {...rev(1)}>
              {g.items.map((s) => (
                <Fila key={s.id} s={s} data={data} onReservar={onReservar} className="group w-full flex items-center gap-3 sm:gap-5 px-4 sm:px-6 py-4 min-h-[76px] transition-colors duration-200 hover:bg-hueso/60 active:bg-hueso">
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold tracking-[-0.01em] text-[16px] sm:text-[17px] leading-snug">{s.name}</span>
                    {duracion(s)}
                  </span>
                  {precios && <span className="num font-semibold text-[16px] sm:text-[18px] tracking-[-0.02em]">{money(s.price)}</span>}
                  {accion("h-9 px-3.5 text-[13px] transition-transform duration-300 ease-[var(--ease-salida)] group-hover:brightness-110 group-hover:translate-x-0.5 group-active:scale-95")}
                </Fila>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- Galería ---------- */
// Mosaico: cómo se acomoda cada foto según cuántas hay (celu / escritorio)
function mosaico(n: number, i: number) {
  if (n === 1) return "col-span-full aspect-[3/2] lg:aspect-[21/9]";
  if (n === 2) return "aspect-square lg:aspect-[4/3]";
  if (n === 3) return i === 0 ? "col-span-2 aspect-[3/2] lg:col-span-1 lg:aspect-[4/5]" : "aspect-square lg:aspect-[4/5]";
  if (n === 4) return "aspect-square lg:aspect-[4/5]";
  if (n === 5) return i === 0 ? "col-span-3 aspect-[4/3] lg:col-span-2 lg:row-span-2 lg:aspect-auto" : i === 1 ? "col-span-3 aspect-[4/3] lg:col-span-1 lg:aspect-square" : "col-span-2 aspect-square lg:col-span-1";
  return i === 0 ? "col-span-2 row-span-2" : cx("aspect-square", i === 5 && "lg:hidden");
}
const GRILLA: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-2 lg:grid-cols-3", 4: "grid-cols-2 lg:grid-cols-4", 5: "grid-cols-6 lg:grid-cols-4" };

function Galeria({ fotos, forma }: { fotos: string[]; forma: string }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const n = fotos.length;
  const foto = (u: string, i: number, cls: string, resto?: React.ReactNode) => (
    <button key={u + i} type="button" onClick={() => setAbierta(i)} aria-label={`Ver foto ${i + 1} de ${n}`} {...rev(i, "zoom")}
      className={cx("group relative overflow-hidden rounded-[16px] lg:rounded-[20px] bg-hueso-2 transition-transform duration-300 ease-[var(--ease-salida)] active:scale-[0.97]", cls)}>
      <Img src={u} loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-[var(--ease-salida)] group-hover:scale-[1.05]" />
      <span aria-hidden className="absolute inset-0 bg-black/0 transition-colors duration-300 group-hover:bg-black/10" />
      {resto}
    </button>
  );
  const mas = (k: number, cls: string) => k > 0 && <span className={cx("absolute inset-0 bg-black/55 text-white place-items-center num text-[22px] font-semibold", cls)}>+{k}</span>;
  return (
    <>
      {forma === "carrusel" ? (
        <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory sin-scrollbar -mx-5 px-5 scroll-px-5">
          {fotos.map((u, i) => foto(u, i, "snap-start shrink-0 w-[68%] sm:w-[300px] aspect-[4/5]"))}
        </div>
      ) : forma === "grilla" ? (
        <div className="grid grid-cols-3 lg:grid-cols-4 gap-2 lg:gap-3">{fotos.map((u, i) => foto(u, i, "aspect-square"))}</div>
      ) : (
        <div className={cx("grid gap-2 lg:gap-3", GRILLA[n] ?? "grid-cols-3 lg:grid-cols-4")}>
          {fotos.slice(0, 6).map((u, i) => foto(u, i, mosaico(n, i), n > 5 && (i === 4 ? mas(n - 5, "hidden lg:grid") : i === 5 ? mas(n - 6, "grid lg:hidden") : null)))}
        </div>
      )}
      {abierta !== null && <Lightbox fotos={fotos} inicio={abierta} onClose={() => setAbierta(null)} />}
    </>
  );
}

function Lightbox({ fotos, inicio, onClose }: { fotos: string[]; inicio: number; onClose: () => void }) {
  const tira = useRef<HTMLDivElement>(null);
  const cerrar = useRef<HTMLButtonElement>(null);
  const [i, setI] = useState(inicio);
  const ir = (k: number) => tira.current?.scrollTo({ left: Math.max(0, Math.min(fotos.length - 1, k)) * tira.current.clientWidth, behavior: "smooth" });

  useEffect(() => {
    const el = tira.current, prev = document.activeElement as HTMLElement | null;
    if (el) el.scrollLeft = inicio * el.clientWidth;
    cerrar.current?.focus();
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; prev?.focus?.(); };
  }, [inicio]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") ir(i + 1);
      if (e.key === "ArrowLeft") ir(i - 1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const flecha = "hidden sm:grid absolute top-1/2 -translate-y-1/2 size-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-0 transition-[background-color,opacity]";
  return (
    <div role="dialog" aria-modal="true" aria-label="Fotos" className="fixed inset-0 z-[60] bg-black/95 text-white flex flex-col animate-aparece">
      <div className="flex items-center justify-between h-16 pl-5 pr-3 shrink-0">
        <p className="num text-[14px] font-medium text-white/80">{i + 1} de {fotos.length}</p>
        <button ref={cerrar} type="button" onClick={onClose} aria-label="Cerrar fotos" className="size-11 grid place-items-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:outline-white"><X className="size-5" /></button>
      </div>
      <div ref={tira} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex-1 min-h-0 flex overflow-x-auto snap-x snap-mandatory sin-scrollbar">
        {fotos.map((u, k) => (
          <div key={u + k} className="w-full h-full shrink-0 snap-center grid place-items-center px-3 sm:px-20 pb-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <Img src={u} alt={`Foto ${k + 1}`} className="max-w-full max-h-full object-contain rounded-[14px]" />
          </div>
        ))}
      </div>
      <button type="button" aria-label="Foto anterior" disabled={i === 0} onClick={() => ir(i - 1)} className={cx(flecha, "left-4")}><ChevronLeft className="size-6" /></button>
      <button type="button" aria-label="Foto siguiente" disabled={i === fotos.length - 1} onClick={() => ir(i + 1)} className={cx(flecha, "right-4")}><ChevronRight className="size-6" /></button>
    </div>
  );
}

/* ---------- Equipo ---------- */
function Equipo({ data, sitio, forma, onReservar }: { data: Publico; sitio: Sitio; forma: string; onReservar: Reservar }) {
  const btn = "inline-flex items-center justify-center h-11 px-4 rounded-[var(--radius-boton)] border border-linea bg-tarjeta text-[14px] font-semibold tracking-[-0.01em] transition-[border-color,transform] duration-150 hover:border-tinta active:scale-[0.97]";
  const inicial = (name: string, cls: string) => <span aria-hidden className={cx("grid place-items-center bg-hueso-2 text-tinta-3 titular", cls)}>{name.trim()[0]?.toUpperCase()}</span>;
  const fotos = ve(sitio, "equipo", "fotos");
  const conBoton = ve(sitio, "equipo", "boton") && reservaOnline(data);
  const boton = botonDe(sitio, "equipo");
  const foto = (p: Publico["professionals"][number]) => (fotos ? p.photo_url : null);
  if (forma === "lista") return (
    <div className="bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] divide-y divide-linea overflow-hidden" {...rev(1)}>
      {data.professionals.map((p) => (
        <div key={p.id} className="flex items-center gap-4 px-4 sm:px-6 py-3.5 transition-colors duration-200 hover:bg-hueso/60">
          {foto(p) ? <Img src={foto(p)!} alt="" loading="lazy" className="size-14 rounded-full object-cover" /> : inicial(p.name, "size-14 rounded-full text-[22px]")}
          <p className="flex-1 min-w-0 font-semibold text-[17px] tracking-[-0.01em] truncate">{p.name}</p>
          {conBoton && <button type="button" onClick={() => onReservar({ proId: p.id })} className={btn} aria-label={`${boton} con ${p.name}`}>{boton}</button>}
        </div>
      ))}
    </div>
  );
  if (forma === "circulos") return (
    <div className="flex flex-wrap gap-x-6 gap-y-7 lg:gap-x-10">
      {data.professionals.map((p, i) => {
        const dentro = <>
          {foto(p) ? <Img src={foto(p)!} alt="" loading="lazy" className="size-24 lg:size-28 rounded-full object-cover bg-hueso-2 transition-transform duration-300 ease-[var(--ease-salida)] group-hover:scale-[1.04]" /> : inicial(p.name, "size-24 lg:size-28 rounded-full text-[36px]")}
          <span className="block font-semibold tracking-[-0.01em] mt-3 truncate max-w-28">{p.name}</span>
          {conBoton && <span className="block text-[13px] text-tinta-3 underline underline-offset-4 decoration-linea group-hover:decoration-tinta group-hover:text-tinta transition-colors">{boton}</span>}
        </>;
        return conBoton
          ? <button key={p.id} type="button" onClick={() => onReservar({ proId: p.id })} aria-label={`${boton} con ${p.name}`} {...rev(i)} className="group flex flex-col items-center text-center transition-transform duration-200 active:scale-95">{dentro}</button>
          : <div key={p.id} {...rev(i)} className="group flex flex-col items-center text-center">{dentro}</div>;
      })}
    </div>
  );
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-7 lg:gap-5">
      {data.professionals.map((p, i) => (
        <div key={p.id} className="group" {...rev(i)}>
          {foto(p)
            ? <div className="overflow-hidden rounded-[20px] bg-hueso-2"><Img src={foto(p)!} alt={p.name} loading="lazy" className="w-full aspect-[4/5] object-cover transition-transform duration-700 ease-[var(--ease-salida)] group-hover:scale-[1.04]" /></div>
            : inicial(p.name, "w-full aspect-[4/5] rounded-[20px] text-[64px]")}
          <p className="font-semibold text-[17px] tracking-[-0.01em] mt-3 truncate">{p.name}</p>
          {conBoton && <button type="button" onClick={() => onReservar({ proId: p.id })} className={cx(btn, "w-full mt-2.5")}><span className="truncate">{boton} con {p.name.split(" ")[0]}</span></button>}
        </div>
      ))}
    </div>
  );
}

/* ---------- Ubicación y horarios ---------- */
function Ubicacion({ data, sitio, forma }: { data: Publico; sitio: Sitio; forma: string }) {
  const b = data.business;
  const grupos = ve(sitio, "ubicacion", "horarios") ? horariosAgrupados(data.hours) : [];
  const estado = ve(sitio, "ubicacion", "estado") ? estadoAhora(data.hours) : null;
  const conMapa = b.lat != null && b.lng != null && ve(sitio, "ubicacion", "mapa");
  const lado = forma !== "arriba" && conMapa;
  const mapa = conMapa && (
    <div {...rev(0)} className={cx("rounded-[var(--radius-card)] overflow-hidden border border-linea bg-hueso-2", lado ? "h-[260px] lg:h-auto lg:min-h-[340px]" : "h-[260px] lg:h-[340px]")}>
      <iframe title={`Mapa de ${b.name}`} src={mapaEmbed(b.lat!, b.lng!)} loading="lazy" className="size-full border-0" />
    </div>
  );
  return (
    <div className={cx("grid gap-3 lg:gap-5", lado && "lg:grid-cols-[1.25fr_1fr]")}>
      {mapa}
      <div {...rev(1)} className={cx("bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] p-5 lg:p-7 grid gap-6", !lado && b.address && grupos.length > 0 && "lg:grid-cols-2 lg:gap-12")}>
        {b.address && (
          <div>
            <p className="eyebrow">Dirección</p>
            <p className="text-[19px] font-semibold tracking-[-0.02em] mt-1.5">{b.address}</p>
            <a href={comoLlegar(b.address, b.lat, b.lng)} target="_blank" rel="noreferrer" className={cx(chip, "border-linea bg-tarjeta hover:border-tinta mt-4 font-semibold")}>
              <Navigation className="size-4" />{botonDe(sitio, "ubicacion")}
            </a>
          </div>
        )}
        {grupos.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="eyebrow">Horarios</p>
              {estado && <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-tinta-2 num"><span className={cx("size-2 rounded-full", estado.abierto ? "bg-[#2fa866]" : "bg-gris")} />{estado.texto}</p>}
            </div>
            <dl className="mt-3 text-[15px] divide-y divide-linea">
              {grupos.map((g) => (
                <div key={g.dias} className={cx("flex justify-between gap-4 py-2.5", g.hoy && "font-semibold")}>
                  <dt>{g.dias}</dt>
                  <dd className={cx("num text-right", !g.hoy && "text-tinta-2", g.rangos.length === 0 && "text-tinta-3")}>{g.rangos.length ? g.rangos.map((r) => <span key={r} className="block">{r}</span>) : "Cerrado"}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Contacto ---------- */
function Contacto({ data, sitio, titulo, desc, sup, forma }: { data: Publico; sitio: Sitio; titulo: string; desc?: string; sup?: string; forma: string }) {
  const b = data.business;
  const wa = ve(sitio, "contacto", "whatsapp") ? waLink(b.whatsapp, `Hola! Te escribo desde la web de ${b.name}.`) : null;
  const ig = ve(sitio, "contacto", "instagram") ? b.instagram : null;
  const banda = forma !== "simple";
  const botones = (
    <div className="flex flex-wrap gap-2 shrink-0">
      {wa && <WhatsAppButton href={wa} size="lg">{botonDe(sitio, "contacto")}</WhatsAppButton>}
      {ig && (
        <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer"
          className={cx(chip, "!h-14 px-5 font-semibold", banda ? "border-current/25 hover:bg-white/10" : "border-linea bg-tarjeta hover:border-tinta")}>
          <AtSign className="size-[18px]" />{ig}
        </a>
      )}
    </div>
  );
  return (
    <section id="contacto" data-parte="contacto" className={cx(ANCHO, "scroll-mt-24 mt-16 lg:mt-24")}>
      <div {...rev(0, banda ? "zoom" : "")} className={cx("flex flex-col lg:flex-row lg:items-center justify-between gap-6",
        banda ? "rounded-[28px] bg-marca text-marca-texto p-7 lg:p-12" : "border-t border-linea pt-10")}>
        <div>
          {sup && <p className={cx("uppercase tracking-[0.12em] text-[12px] font-semibold mb-2", banda ? "opacity-70" : "text-tinta-3")}>{sup}</p>}
          <h2 className="titular text-[28px] lg:text-[36px] leading-[1.1]">{titulo}</h2>
          {desc && <p className={cx("mt-2 max-w-[480px]", banda ? "opacity-80" : "text-tinta-2")}>{desc}</p>}
        </div>
        {botones}
      </div>
    </section>
  );
}
