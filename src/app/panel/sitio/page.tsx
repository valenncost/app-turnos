"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Camera, Check, Copy, Eye, EyeOff, ImagePlus, Lock, Monitor, Move, Pencil, Pipette,
  Redo2, RotateCcw, Smartphone, Trash2, Undo2, X,
} from "lucide-react";
import { toast } from "sonner";
import { APP_NAME } from "@/lib/brand";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness, type Business } from "@/lib/useBusiness";
import { loadCatalog, type Professional, type Service } from "@/lib/data";
import { ICONO, RUBROS } from "@/lib/rubros";
import { money } from "@/lib/format";
import {
  MARCA_DEFECTO, MAX_GALERIA, ORDEN_DEFECTO, PALETA, PARTES, TEMAS, borrarFotos, esHex, marcaVars, muyClaro, normalizarSitio, prepararFoto,
  serviciosDelSitio, subirFoto, textoSobre, ubicar, type CampoTexto, type Foto, type ParteId, type SeccionId, type Sitio, type Tema, type TipoFoto,
} from "@/lib/sitio";
import { Button, Card, Empty, Field, IconButton, Img, Input, PageHeader, Segmented, Sheet, Textarea, Toggle, cx, useAncho, useEscritorio } from "@/components/ui";
import { VistaPrevia } from "@/components/editor/vista-previa";

type Borrador = {
  name: string; description: string; address: string; lat: number | null; lng: number | null; whatsapp: string; instagram: string;
  transfer_alias: string; brand_color: string; logo: Foto | null; cover: Foto | null; gallery: Foto[];
  fotos: Record<string, Foto | null>; site: Sitio;
};
type Modo = "editar" | "tema" | "organizar";

const foto = (u: string | null | undefined): Foto | null => (u ? { url: u } : null);
function desde(b: Business, pros: Professional[]): Borrador {
  return {
    name: b.name, description: b.description ?? "", address: b.address ?? "", lat: b.lat ?? null, lng: b.lng ?? null,
    whatsapp: b.whatsapp ?? "", instagram: b.instagram ?? "", transfer_alias: b.transfer_alias ?? "",
    brand_color: esHex(b.brand_color) ? b.brand_color.toLowerCase() : MARCA_DEFECTO,
    logo: foto(b.logo_url), cover: foto(b.cover_url), gallery: (b.gallery ?? []).map((u) => ({ url: u })),
    fotos: Object.fromEntries(pros.map((p) => [p.id, foto(p.photo_url)])), site: normalizarSitio(b.site),
  };
}
const firma = (d: Borrador) => JSON.stringify({
  ...d, logo: d.logo?.url, cover: d.cover?.url, gallery: d.gallery.map((f) => f.url),
  fotos: Object.fromEntries(Object.entries(d.fotos).map(([k, f]) => [k, f?.url ?? null])),
});
const limpioIg = (s: string) => s.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");

/* ---------- Miniaturas de composición ---------- */
function Mini({ parte, id }: { parte: ParteId; id: string }) {
  const b = "bg-current opacity-25 rounded-[3px]", l = "h-[3px] rounded-full bg-current opacity-60", f = "bg-current opacity-45 rounded-[3px]";
  const lineas = <div className="flex-1 flex flex-col justify-center gap-[3px]"><span className={cx(l, "w-3/4")} /><span className={cx(l, "w-1/2 !opacity-30")} /><span className={cx(f, "h-[5px] w-2/5 mt-0.5")} /></div>;
  const k = `${parte}.${id}`;
  return (
    <div aria-hidden className="h-12 w-full flex gap-1 p-1.5">
      {k === "portada.lado" && <>{lineas}<span className={cx(b, "w-2/5")} /></>}
      {k === "portada.fondo" && <div className={cx(b, "flex-1 flex flex-col justify-end gap-[3px] p-1 !opacity-100 !bg-current/25")}><span className={cx(l, "w-1/2")} /><span className={cx(f, "h-[5px] w-1/3")} /></div>}
      {k === "portada.centrada" && <div className="flex-1 flex flex-col items-center gap-[3px]"><span className={cx(l, "w-1/2")} /><span className={cx(l, "w-1/3 !opacity-30")} /><span className={cx(b, "flex-1 w-full mt-0.5")} /></div>}
      {(k === "servicios.lista" || k === "equipo.lista") && <div className="flex-1 flex flex-col gap-1">{[0, 1, 2].map((i) => <span key={i} className={cx(b, "flex-1 flex items-center gap-1 px-1")}>{parte === "equipo" && <span className="size-1.5 rounded-full bg-current" />}</span>)}</div>}
      {k === "servicios.tarjetas" && [0, 1, 2].map((i) => <span key={i} className={cx(b, "flex-1")} />)}
      {k === "servicios.carta" && <div className="flex-1 flex flex-col justify-center gap-[7px]">{[0, 1, 2].map((i) => <span key={i} className="flex items-center gap-1"><span className={cx(l, "w-1/3")} /><span className="flex-1 border-b border-dotted border-current opacity-50" /><span className={cx(l, "w-1/6")} /></span>)}</div>}
      {k === "equipo.circulos" && [0, 1, 2].map((i) => <div key={i} className="flex-1 flex flex-col items-center justify-center gap-[4px]"><span className="size-5 rounded-full bg-current opacity-25" /><span className={cx(l, "w-2/3")} /></div>)}
      {k === "galeria.mosaico" && <><span className={cx(b, "w-3/5")} /><div className="flex-1 flex flex-col gap-1"><span className={cx(b, "flex-1")} /><span className={cx(b, "flex-1")} /></div></>}
      {k === "galeria.grilla" && <div className="flex-1 grid grid-cols-3 gap-1">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={b} />)}</div>}
      {k === "galeria.carrusel" && <div className="flex-1 flex gap-1 overflow-hidden">{[0, 1, 2].map((i) => <span key={i} className={cx(b, "w-2/5 shrink-0")} />)}</div>}
      {k === "equipo.tarjetas" && [0, 1, 2].map((i) => <div key={i} className="flex-1 flex flex-col gap-[3px]"><span className={cx(b, "flex-1")} /><span className={cx(l, "w-2/3")} /></div>)}
      {k === "ubicacion.lado" && <><span className={cx(b, "w-3/5")} />{lineas}</>}
      {k === "ubicacion.arriba" && <div className="flex-1 flex flex-col gap-1"><span className={cx(b, "flex-1")} /><span className={cx(l, "w-2/3")} /></div>}
      {k === "contacto.banda" && <div className="flex-1 rounded-[5px] bg-current/80 flex items-center justify-between px-1.5"><span className="h-[3px] w-2/5 rounded-full bg-tarjeta" /><span className="h-[7px] w-1/4 rounded-[2px] bg-whatsapp" /></div>}
      {k === "contacto.simple" && <div className="flex-1 border-t border-current/40 flex items-center justify-between"><span className={cx(l, "w-2/5")} /><span className="h-[7px] w-1/4 rounded-[2px] bg-whatsapp" /></div>}
    </div>
  );
}

/* ---------- Subir una foto: baldosa vacía o foto con Cambiar / Quitar ---------- */
function Subidor({ valor, tipo, forma, texto, onChange }: { valor: Foto | null; tipo: TipoFoto; forma: string; texto: string; onChange: (f: Foto | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCargando(true);
    try { onChange(await prepararFoto(file, tipo)); } catch (err) { toast.error(errorMsg(err)); } finally { setCargando(false); }
  }
  const mini = "size-11 grid place-items-center rounded-[12px] bg-black/70 text-white backdrop-blur transition-colors hover:bg-black";
  return (
    <div className={cx("relative rounded-[18px] overflow-hidden bg-hueso-2", forma)}>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={elegir} aria-hidden />
      {valor ? (
        <>
          <Img src={valor.url} className="absolute inset-0 size-full object-cover" />
          <div className="absolute bottom-1.5 right-1.5 flex gap-1.5">
            <button type="button" className={mini} aria-label={`Cambiar ${texto}`} title="Cambiar" onClick={() => input.current?.click()}><Camera className="size-[18px]" /></button>
            <button type="button" className={mini} aria-label={`Quitar ${texto}`} title="Quitar" onClick={() => onChange(null)}><Trash2 className="size-[18px]" /></button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => input.current?.click()} aria-busy={cargando}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-[18px] border-[1.5px] border-dashed border-gris/70 text-tinta-3 text-[13px] font-medium transition-colors hover:border-tinta hover:text-tinta">
          {cargando ? <span className="size-5 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <ImagePlus className="size-5" />}
          <span className="px-2 text-center leading-tight">{cargando ? "Preparando…" : `Subir ${texto}`}</span>
        </button>
      )}
    </div>
  );
}

/* ---------- Encuadre de la portada: arrastrar la foto para elegir qué parte se ve ---------- */
function Encuadre({ url, valor, onChange }: { url: string; valor: { x: number; y: number }; onChange: (v: { x: number; y: number }) => void }) {
  const inicio = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const tope = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  return (
    <div>
      <div className="flex items-center justify-between"><Etiqueta>Encuadre</Etiqueta><span className="text-[12px] text-tinta-3 mb-1.5 inline-flex items-center gap-1"><Move className="size-3.5" />Arrastrá la foto</span></div>
      <div role="slider" tabIndex={0} aria-label="Encuadre de la portada" aria-valuemin={0} aria-valuemax={100} aria-valuenow={valor.y} aria-valuetext={`${valor.x} % horizontal, ${valor.y} % vertical`}
        className="relative h-[116px] rounded-[14px] overflow-hidden bg-hueso-2 cursor-grab active:cursor-grabbing touch-none select-none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); inicio.current = { px: e.clientX, py: e.clientY, x: valor.x, y: valor.y }; }}
        onPointerMove={(e) => {
          const i = inicio.current;
          if (!i) return;
          const r = e.currentTarget.getBoundingClientRect();
          // arrastrar la foto hacia abajo muestra lo de arriba
          onChange({ x: tope(i.x - ((e.clientX - i.px) / r.width) * 100), y: tope(i.y - ((e.clientY - i.py) / r.height) * 100) });
        }}
        onPointerUp={() => { inicio.current = null; }} onPointerCancel={() => { inicio.current = null; }}
        onKeyDown={(e) => {
          const d = { ArrowUp: [0, -5], ArrowDown: [0, 5], ArrowLeft: [-5, 0], ArrowRight: [5, 0] }[e.key];
          if (d) { e.preventDefault(); onChange({ x: tope(valor.x + d[0]), y: tope(valor.y + d[1]) }); }
        }}>
        <Img src={url} className="absolute inset-0 size-full object-cover pointer-events-none" style={{ objectPosition: `${valor.x}% ${valor.y}%` }} />
        <span aria-hidden className="absolute size-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.35),0_2px_6px_rgba(0,0,0,0.4)] pointer-events-none" style={{ left: `${valor.x}%`, top: `${valor.y}%` }} />
      </div>
      <div className="mt-2">
        <Segmented label="Encuadre rápido" value={valor.x === 50 && [0, 50, 100].includes(valor.y) ? String(valor.y) : "otro"} onChange={(v) => v !== "otro" && onChange({ x: 50, y: Number(v) })}
          options={[{ value: "0", label: "Arriba" }, { value: "50", label: "Centro" }, { value: "100", label: "Abajo" }]} />
      </div>
    </div>
  );
}

const Etiqueta = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] font-medium text-tinta-2 mb-1.5">{children}</p>;
/** Bloque del panel: una tarjeta con su título chico */
const Bloque = ({ titulo, extra, children }: { titulo: string; extra?: React.ReactNode; children: React.ReactNode }) => (
  <Card className="p-4">
    <div className="flex items-center justify-between gap-3 mb-3"><h3 className="eyebrow">{titulo}</h3>{extra}</div>
    <div className="space-y-3.5">{children}</div>
  </Card>
);
const chico = "!h-11 !px-3.5 text-[15px]";
const Nota = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] text-tinta-3 bg-hueso rounded-[12px] px-3.5 py-3">{children}</p>;

/** Mi sitio es del dueño y de los encargados */
export default function Page() {
  const { gestor } = useBusiness();
  if (!gestor) return (
    <div className="max-w-[680px]">
      <PageHeader eyebrow="Tu web de reservas" title="Mi sitio" />
      <Card className="mt-5"><Empty img={ICONO.candado} title="Esto lo maneja el dueño" text="La web del negocio la editan el dueño y los encargados. Vos tenés tu agenda, tus clientes y tus cobros." /></Card>
    </div>
  );
  return <MiSitio />;
}

function MiSitio() {
  const { business, reload } = useBusiness();
  const b = business!;
  const [pros, setPros] = useState<Professional[] | null>(null);
  const [servicios, setServicios] = useState<Service[]>([]);
  const [foco, setFoco] = useState({ id: "inicio", n: 0 });
  const [base, setBase] = useState<Borrador>(() => desde(b, []));
  const [h, setH] = useState<{ pasado: Borrador[]; d: Borrador; futuro: Borrador[] }>(() => ({ pasado: [], d: desde(b, []), futuro: [] }));
  const d = h.d;
  const [modo, setModo] = useState<Modo>("editar");
  const [parte, setParte] = useState<ParteId>("portada");
  const [compu, setCompu] = useState(false);
  const escritorio = useEscritorio();
  const alLado = useAncho(768); // desde acá la vista previa va al costado
  const [verPrevia, setVerPrevia] = useState(false);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [fotoSel, setFotoSel] = useState<number | null>(null);
  const [colorSheet, setColorSheet] = useState(false);
  const [linkSheet, setLinkSheet] = useState(false);
  const [geo, setGeo] = useState<{ estado: "nada" | "buscando" | "ok" | "no"; texto?: string }>({ estado: "nada" });
  const ubicada = useRef(b.address ?? "");
  const subidas = useRef(new Map<string, string>());
  const ultima = useRef({ clave: "", t: 0 });
  const galeriaInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadCatalog(b.id).then((c) => {
      const activos = c.professionals.filter((p) => p.active);
      setPros(activos); setServicios(c.services.filter((x) => x.active));
      const fotos = Object.fromEntries(activos.map((p) => [p.id, foto(p.photo_url)]));
      setBase((x) => ({ ...x, fotos }));
      setH((x) => ({ ...x, d: { ...x.d, fotos } }));
    });
  }, [b.id]);
  /** Cambia el borrador y lo anota para deshacer. Con la misma `clave` en menos de 1,2 s (tipeo) no suma otro paso. */
  const cambiar = useCallback((patch: Partial<Borrador> | ((d: Borrador) => Partial<Borrador>), clave = "") => {
    const ahora = Date.now();
    const junta = clave !== "" && ultima.current.clave === clave && ahora - ultima.current.t < 1200;
    ultima.current = { clave, t: ahora };
    setH((x) => {
      const nuevo = { ...x.d, ...(typeof patch === "function" ? patch(x.d) : patch) };
      return { pasado: junta ? x.pasado : [...x.pasado.slice(-60), x.d], d: nuevo, futuro: [] };
    });
  }, []);
  const sitio = useCallback((fn: (s: Sitio) => Partial<Sitio>, clave = "") => cambiar((x) => ({ site: { ...x.site, ...fn(x.site) } }), clave), [cambiar]);
  const texto = (p: ParteId, k: CampoTexto, v: string) =>
    sitio((s) => ({ textos: { ...s.textos, [p]: { ...s.textos[p], [k]: v } } }), `${p}.${k}`);
  const deshacer = () => { ultima.current.clave = ""; setH((x) => (x.pasado.length ? { pasado: x.pasado.slice(0, -1), d: x.pasado[x.pasado.length - 1], futuro: [x.d, ...x.futuro] } : x)); };
  const rehacer = () => { ultima.current.clave = ""; setH((x) => (x.futuro.length ? { pasado: [...x.pasado, x.d], d: x.futuro[0], futuro: x.futuro.slice(1) } : x)); };

  /** Abre una sección en el panel. Si se eligió desde el panel, la vista previa va hasta ahí. */
  const abrirParte = useCallback((p: ParteId, desdePrevia = false) => {
    setModo("editar"); setParte(p);
    if (!desdePrevia) setFoco((f) => ({ id: p === "portada" ? "inicio" : p, n: f.n + 1 }));
  }, []);
  const mostrar = (opcion: string, on: boolean) => sitio((x) => ({ off: on ? x.off.filter((o) => o !== `${parte}.${opcion}`) : [...x.off, `${parte}.${opcion}`] }));

  const sucio = useMemo(() => firma(d) !== firma(base), [d, base]);
  useEffect(() => {
    if (!sucio) return;
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [sucio]);

  const datosPrevia = useMemo(() => ({
    business: {
      name: d.name.trim() || b.name, description: d.description.trim() || null, address: d.address.trim() || null, lat: d.lat, lng: d.lng,
      whatsapp: d.whatsapp.trim() || null, instagram: limpioIg(d.instagram) || null, transfer_alias: d.transfer_alias.trim() || null,
      brand_color: d.brand_color, logo_url: d.logo?.url ?? null, cover_url: d.cover?.url ?? null, gallery: d.gallery.map((f) => f.url), site: d.site,
    },
    fotos: Object.fromEntries(Object.entries(d.fotos).map(([k, f]) => [k, f?.url ?? null])),
  }), [d, b.name]);

  const link = typeof window !== "undefined" ? `${window.location.origin}/r/${b.slug}` : `/r/${b.slug}`;
  async function copiar() {
    try { await navigator.clipboard.writeText(link); toast.success("Link copiado"); }
    catch { toast.error("No se pudo copiar. Mantené apretado el link para copiarlo"); }
  }

  async function buscarEnMapa(direccion: string) {
    const q = direccion.trim();
    if (q === ubicada.current) return { lat: d.lat, lng: d.lng };
    ubicada.current = q;
    if (!q) { setGeo({ estado: "nada" }); cambiar({ lat: null, lng: null }, "geo"); return { lat: null, lng: null }; }
    setGeo({ estado: "buscando" });
    const r = await ubicar(q);
    setGeo(r ? { estado: "ok", texto: r.texto } : { estado: "no" });
    cambiar({ lat: r?.lat ?? null, lng: r?.lng ?? null }, "geo");
    return { lat: r?.lat ?? null, lng: r?.lng ?? null };
  }

  async function sumarFotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    const lugar = MAX_GALERIA - d.gallery.length;
    if (files.length > lugar) toast.message(lugar > 0 ? `Entran ${lugar} más: sumamos las primeras` : `Ya tenés las ${MAX_GALERIA} fotos`);
    setGuardando("fotos");
    const nuevas: Foto[] = [];
    for (const f of files.slice(0, Math.max(0, lugar))) {
      try { nuevas.push(await prepararFoto(f, "galeria")); } catch (err) { toast.error(errorMsg(err)); }
    }
    setGuardando(null);
    if (nuevas.length) cambiar((x) => ({ gallery: [...x.gallery, ...nuevas].slice(0, MAX_GALERIA) }));
  }
  const moverFoto = (i: number, a: number) => {
    cambiar((x) => { const g = [...x.gallery]; const [f] = g.splice(i, 1); g.splice(a, 0, f); return { gallery: g }; });
    setFotoSel(a);
  };

  async function guardar() {
    if (d.name.trim().length < 2) { setModo("editar"); setParte("portada"); return toast.error("Poné el nombre de tu negocio"); }
    const alias = d.transfer_alias.trim();
    if (alias && alias.length < 3) { setModo("editar"); setParte("contacto"); return toast.error("Revisá el alias: es muy corto"); }
    setGuardando("todo");
    try {
      const subir = async (f: Foto | null, tipo: TipoFoto) => {
        if (!f) return null;
        if (!f.blob) return f.url;
        let u = subidas.current.get(f.url);
        if (!u) { u = await subirFoto(b.id, f.blob, tipo); subidas.current.set(f.url, u); }
        return u;
      };
      const coords = await buscarEnMapa(d.address);
      const logo = await subir(d.logo, "logo"), cover = await subir(d.cover, "portada");
      const gallery: string[] = [];
      for (const f of d.gallery) gallery.push((await subir(f, "galeria"))!);
      const fotos: Record<string, string | null> = {};
      for (const [id, f] of Object.entries(d.fotos)) fotos[id] = await subir(f, "equipo");

      const textos = Object.fromEntries(Object.entries(d.site.textos).map(([k, t]) => [k, Object.fromEntries(Object.entries(t ?? {}).filter(([, v]) => v?.trim()).map(([c, v]) => [c, v!.trim()]))]));
      const site = { ...d.site, textos };
      const { error } = await supabase.from("businesses").update({
        name: d.name.trim(), description: d.description.trim() || null, address: d.address.trim() || null, lat: coords.lat, lng: coords.lng,
        whatsapp: d.whatsapp.trim() || null, instagram: limpioIg(d.instagram) || null, transfer_alias: alias || null,
        brand_color: d.brand_color, logo_url: logo, cover_url: cover, gallery, site,
      }).eq("id", b.id);
      if (error) throw error;
      for (const [id, u] of Object.entries(fotos)) {
        if (u === (base.fotos[id]?.url ?? null)) continue;
        const r = await supabase.from("professionals").update({ photo_url: u }).eq("id", id);
        if (r.error) throw r.error;
      }
      const usadas = new Set([logo, cover, ...gallery, ...Object.values(fotos)]);
      const viejas = [base.logo, base.cover, ...base.gallery, ...Object.values(base.fotos)].map((f) => f?.url).filter((u) => u && !usadas.has(u));
      borrarFotos(viejas).catch(() => {});
      const nuevo: Borrador = {
        ...d, name: d.name.trim(), description: d.description.trim(), address: d.address.trim(), lat: coords.lat, lng: coords.lng,
        whatsapp: d.whatsapp.trim(), instagram: limpioIg(d.instagram), transfer_alias: alias,
        logo: foto(logo), cover: foto(cover), gallery: gallery.map((u) => ({ url: u })),
        fotos: Object.fromEntries(Object.entries(fotos).map(([k, u]) => [k, foto(u)])), site: normalizarSitio(site),
      };
      setBase(nuevo);
      setH({ pasado: [], d: nuevo, futuro: [] });
      toast.success("Listo, tu sitio quedó actualizado");
      reload();
    } catch (e) { toast.error(errorMsg(e)); } finally { setGuardando(null); }
  }

  const orden: ParteId[] = ["portada", ...d.site.order];
  const oculta = parte !== "portada" && d.site.hidden.includes(parte);
  const sinContenido: Partial<Record<ParteId, string>> = {
    galeria: d.gallery.length === 0 ? "Sin fotos todavía" : undefined,
    equipo: (pros?.length ?? 0) < 2 && !Object.values(d.fotos).some(Boolean) ? "Aparece con 2 personas o una foto" : undefined,
    contacto: !d.whatsapp.trim() && !limpioIg(d.instagram) ? "Falta WhatsApp o Instagram" : undefined,
  };
  const textos = d.site.textos[parte] ?? {};
  const rubro = RUBROS.find((r) => r.id === b.rubro && r.id !== "otro")?.label;
  const fg = textoSobre(d.brand_color);
  const enPaleta = PALETA.some((c) => c.hex === d.brand_color);

  const P = PARTES[parte];
  const bloqueTextos = parte !== "portada" && (
    <Bloque titulo="Textos">
      <Field label="Texto de arriba (opcional)"><Input className={chico} value={textos.superior ?? ""} onChange={(e) => texto(parte, "superior", e.target.value)} placeholder="Una línea corta arriba del título" maxLength={40} /></Field>
      <Field label="Título"><Input className={chico} value={textos.titulo ?? ""} onChange={(e) => texto(parte, "titulo", e.target.value)} placeholder={P.titulo} maxLength={60} /></Field>
      <Field label="Bajada (opcional)"><Input className={chico} value={textos.descripcion ?? ""} onChange={(e) => texto(parte, "descripcion", e.target.value)} placeholder="Una frase debajo del título" maxLength={160} /></Field>
      {P.boton && <Field label="Texto del botón"><Input className={chico} value={textos.boton ?? ""} onChange={(e) => texto(parte, "boton", e.target.value)} placeholder={P.boton} maxLength={24} /></Field>}
    </Bloque>
  );
  const bloqueMostrar = P.opciones.length > 0 && (
    <Bloque titulo="Qué se muestra">
      <div className="-my-2 divide-y divide-linea">
        {P.opciones.map((o) => <Toggle key={o.id} chico on={!d.site.off.includes(`${parte}.${o.id}`)} onChange={(v) => mostrar(o.id, v)} label={o.nombre} hint={o.ayuda} />)}
      </div>
    </Bloque>
  );
  const enWeb = serviciosDelSitio(servicios, d.site, true);
  const moverServicio = (id: string, k: number) => sitio((x) => {
    const o = enWeb.map((v) => v.id), i = o.indexOf(id);
    if (i + k < 0 || i + k >= o.length) return {};
    [o[i], o[i + k]] = [o[i + k], o[i]];
    return { servicios: { ...x.servicios, orden: o } };
  });

  const panelEditar = (
    <div className="space-y-3">
      <div className="flex gap-1.5 overflow-x-auto sin-scrollbar -mx-5 px-5 md:mx-0 md:px-0 md:flex-wrap" role="tablist" aria-label="Sección">
        {orden.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={parte === p} onClick={() => abrirParte(p)}
            className={cx("shrink-0 h-11 px-3.5 rounded-[var(--radius-boton)] border text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors duration-150",
              parte === p ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta border-linea text-tinta hover:border-gris")}>
            {PARTES[p].nombre}{p !== "portada" && d.site.hidden.includes(p) && <EyeOff className="size-3.5 opacity-60" />}
          </button>
        ))}
      </div>

      {oculta && (
        <div className="flex items-center gap-3 rounded-[12px] bg-alerta-suave text-alerta px-3.5 py-1 text-[14px]">
          <EyeOff className="size-4 shrink-0" /><span className="flex-1">Esta sección está oculta en tu sitio.</span>
          <button type="button" className="font-semibold underline underline-offset-4 min-h-11" onClick={() => sitio((s) => ({ hidden: s.hidden.filter((x) => x !== parte) }))}>Mostrar</button>
        </div>
      )}
      {parte !== "portada" && !oculta && sinContenido[parte] && <Nota>{sinContenido[parte]}: por ahora esta sección no aparece en tu sitio.</Nota>}

      <Bloque titulo="Composición">
        <div role="radiogroup" aria-label="Composición" className="grid grid-cols-3 gap-2">
          {P.composiciones.map((c) => {
            const on = d.site.layouts[parte] === c.id;
            return (
              <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => sitio((s) => ({ layouts: { ...s.layouts, [parte]: c.id } }))}
                className={cx("rounded-[14px] border bg-tarjeta p-1.5 pb-2 text-center transition-[border-color,box-shadow,color] duration-150",
                  on ? "border-tinta shadow-[0_0_0_1px_var(--color-tinta)] text-tinta" : "border-linea text-tinta-3 hover:border-gris")}>
                <Mini parte={parte} id={c.id} />
                <span className="block text-[12px] font-medium leading-tight mt-1">{c.nombre}</span>
              </button>
            );
          })}
        </div>
      </Bloque>

      {parte === "portada" && (
        <>
          <Bloque titulo="Textos">
            <Field label="Texto de arriba"><Input className={chico} value={textos.superior ?? ""} onChange={(e) => texto("portada", "superior", e.target.value)} placeholder={rubro ?? "Ej.: Barbería"} maxLength={40} /></Field>
            <Field label="Título (el nombre de tu negocio)"><Input className={chico} value={d.name} onChange={(e) => cambiar({ name: e.target.value }, "name")} maxLength={60} /></Field>
            <Field label="Descripción" hint={<span className="num">{d.description.length} de 160</span>}>
              <Textarea value={d.description} onChange={(e) => cambiar({ description: e.target.value }, "description")} placeholder="Cortes clásicos y fade, sin vueltas" maxLength={160} className="text-[15px] !px-3.5" />
            </Field>
            <Field label="Texto del botón"><Input className={chico} value={textos.boton ?? ""} onChange={(e) => texto("portada", "boton", e.target.value)} placeholder={P.boton} maxLength={24} /></Field>
          </Bloque>
          <Bloque titulo="Fotos">
            <div className="grid grid-cols-[1fr_104px] gap-3">
              <div><Etiqueta>Portada</Etiqueta><Subidor valor={d.cover} tipo="portada" forma="h-[104px]" texto="portada" onChange={(f) => cambiar({ cover: f })} /></div>
              <div><Etiqueta>Logo</Etiqueta><Subidor valor={d.logo} tipo="logo" forma="size-[104px]" texto="logo" onChange={(f) => cambiar({ logo: f })} /></div>
            </div>
            {d.cover
              ? <Encuadre url={d.cover.url} valor={d.site.encuadre} onChange={(v) => sitio(() => ({ encuadre: v }), "encuadre")} />
              : <p className="text-[13px] text-tinta-3">Portada horizontal y logo cuadrado. Las achicamos solas para que tu sitio cargue rápido.</p>}
            <p className="text-[13px] text-tinta-3">Tu logo y tu nombre van en la portada. En la barra de arriba, a la izquierda, va el logo de {APP_NAME}.</p>
          </Bloque>
          {bloqueMostrar}
        </>
      )}

      {parte === "servicios" && (
        <>
          {bloqueTextos}
          {bloqueMostrar}
          <Bloque titulo="Cuáles y en qué orden" extra={<span className="text-[12px] text-tinta-3 num">{enWeb.filter((x) => !d.site.servicios.ocultos.includes(x.id)).length} de {enWeb.length}</span>}>
            {enWeb.length === 0 ? <p className="text-[14px] text-tinta-3">Todavía no hay servicios activos.</p> : (
              <ul className="-my-2 divide-y divide-linea">
                {enWeb.map((x, i) => {
                  const off = d.site.servicios.ocultos.includes(x.id);
                  return (
                    <li key={x.id} className="flex items-center gap-0.5 min-h-[52px]">
                      <span className="flex-1 min-w-0 pr-2">
                        <span className={cx("block text-[15px] font-medium truncate", off && "text-tinta-3 line-through decoration-1")}>{x.name}</span>
                        <span className="block text-[12px] text-tinta-3 num truncate">{money(x.price)}{x.category ? ` · ${x.category}` : ""}</span>
                      </span>
                      <IconButton label={`Subir ${x.name}`} disabled={i === 0} onClick={() => moverServicio(x.id, -1)} className="disabled:opacity-30 !w-9"><ArrowUp className="size-[18px]" /></IconButton>
                      <IconButton label={`Bajar ${x.name}`} disabled={i === enWeb.length - 1} onClick={() => moverServicio(x.id, 1)} className="disabled:opacity-30 !w-9"><ArrowDown className="size-[18px]" /></IconButton>
                      <IconButton label={off ? `Mostrar ${x.name}` : `Ocultar ${x.name}`} aria-pressed={!off} className="-mr-2"
                        onClick={() => sitio((s) => ({ servicios: { ...s.servicios, ocultos: off ? s.servicios.ocultos.filter((y) => y !== x.id) : [...s.servicios.ocultos, x.id] } }))}>
                        {off ? <EyeOff className="size-[18px] text-tinta-3" /> : <Eye className="size-[18px]" />}
                      </IconButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </Bloque>
          <Nota>Los ocultos no se ven en la web, pero se pueden reservar igual. Precios, duración y categorías se cambian en <Link href="/panel/ajustes/#servicios" className="font-medium text-tinta underline underline-offset-4">Ajustes</Link>.</Nota>
        </>
      )}

      {parte === "galeria" && (
        <>
          {bloqueTextos}
          <Bloque titulo="Fotos" extra={<span className="text-[12px] text-tinta-3 num">{d.gallery.length} de {MAX_GALERIA}</span>}>
            <input ref={galeriaInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={sumarFotos} />
            <div className="grid grid-cols-4 gap-2">
              {d.gallery.map((f, i) => (
                <button key={f.url} type="button" onClick={() => setFotoSel(i)} aria-label={`Foto ${i + 1}: mover o quitar`}
                  className="relative aspect-square rounded-[12px] overflow-hidden bg-hueso-2 transition-transform duration-150 active:scale-95">
                  <Img src={f.url} className="absolute inset-0 size-full object-cover" />
                  <span className="absolute top-1 left-1 min-w-5 h-5 px-1 rounded-md bg-black/70 text-white text-[11px] font-semibold num grid place-items-center">{i + 1}</span>
                </button>
              ))}
              {d.gallery.length < MAX_GALERIA && (
                <button type="button" onClick={() => galeriaInput.current?.click()} aria-busy={guardando === "fotos"}
                  className={cx("aspect-square rounded-[12px] border-[1.5px] border-dashed border-gris/70 text-tinta-3 flex flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors hover:border-tinta hover:text-tinta",
                    d.gallery.length === 0 && "col-span-4 !aspect-auto h-28 text-[13px]")}>
                  {guardando === "fotos" ? <span className="size-5 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <ImagePlus className="size-5" />}
                  {d.gallery.length === 0 ? "Subí fotos de tus trabajos" : "Sumar"}
                </button>
              )}
            </div>
            {d.gallery.length > 1 && <p className="text-[13px] text-tinta-3">Tocá una foto para moverla o quitarla. La primera es la más grande.</p>}
          </Bloque>
        </>
      )}

      {parte === "equipo" && (
        <>
          {bloqueTextos}
          {bloqueMostrar}
          <Bloque titulo="Fotos del equipo">
            <div className="-my-2 divide-y divide-linea">
              {(pros ?? []).map((p) => (
                <div key={p.id} className="flex items-center gap-3 py-2">
                  <Subidor valor={d.fotos[p.id] ?? null} tipo="equipo" forma="size-[88px] shrink-0 !rounded-[14px]" texto="foto" onChange={(f) => cambiar((x) => ({ fotos: { ...x.fotos, [p.id]: f } }))} />
                  <div className="min-w-0"><p className="font-semibold truncate">{p.name}</p><p className="text-[13px] text-tinta-3">{d.fotos[p.id] ? "Con foto" : "Sin foto: va su inicial"}</p></div>
                </div>
              ))}
              {pros?.length === 0 && <p className="py-3 text-[14px] text-tinta-3">Todavía no hay nadie cargado.</p>}
            </div>
          </Bloque>
          <Nota>Quiénes atienden se cargan en <Link href="/panel/ajustes/#equipo" className="font-medium text-tinta underline underline-offset-4">Ajustes</Link>.</Nota>
        </>
      )}

      {parte === "ubicacion" && (
        <>
          {bloqueTextos}
          <Bloque titulo="Dirección">
            <Field label="Calle, número y ciudad" hint={
              geo.estado === "buscando" ? "Buscándola en el mapa…"
                : geo.estado === "ok" ? <span className="text-ok">En el mapa: {geo.texto}</span>
                : geo.estado === "no" ? <span className="text-alerta">No la encontramos en el mapa. Probá con calle, número y ciudad. Igual se muestra el botón para llegar.</span>
                : d.lat != null ? "Ya está ubicada en el mapa." : "Con la dirección completa la mostramos en un mapa."}>
              <Input className={chico} value={d.address} onChange={(e) => cambiar({ address: e.target.value }, "address")} onBlur={(e) => buscarEnMapa(e.target.value)} placeholder="Alsina 250, Bahía Blanca" maxLength={120} />
            </Field>
          </Bloque>
          {bloqueMostrar}
          <Nota>Los horarios salen de <Link href="/panel/ajustes/#horarios" className="font-medium text-tinta underline underline-offset-4">Ajustes</Link>.</Nota>
        </>
      )}

      {parte === "contacto" && (
        <>
          {bloqueTextos}
          <Bloque titulo="Datos de contacto">
            <Field label="WhatsApp"><Input className={chico} inputMode="tel" value={d.whatsapp} onChange={(e) => cambiar({ whatsapp: e.target.value }, "whatsapp")} placeholder="291 123 4567" /></Field>
            <Field label="Instagram"><Input className={chico} value={d.instagram} onChange={(e) => cambiar({ instagram: e.target.value }, "instagram")} placeholder="@tunegocio" autoCapitalize="none" autoCorrect="off" /></Field>
            <Field label="Alias para transferencias (opcional)" hint="Solo se lo mostramos a quien quiera reservar y tenga un saldo pendiente.">
              <Input className={chico} value={d.transfer_alias} onChange={(e) => cambiar({ transfer_alias: e.target.value }, "alias")} placeholder="tu.alias.mp" autoCapitalize="none" autoCorrect="off" maxLength={60} />
            </Field>
          </Bloque>
          {bloqueMostrar}
        </>
      )}
    </div>
  );

  const panelTema = (
    <div className="space-y-4">
      <Card className="p-4">
        <Etiqueta>Tema</Etiqueta>
        <div role="radiogroup" aria-label="Tema" className="space-y-2">
          {TEMAS.map((t) => {
            const on = d.site.theme === t.id;
            return (
              <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => sitio(() => ({ theme: t.id as Tema }))}
                className={cx("w-full flex items-center gap-3.5 p-2.5 rounded-[16px] border bg-tarjeta text-left transition-[border-color,box-shadow] duration-150",
                  on ? "border-tinta shadow-[0_0_0_1px_var(--color-tinta)]" : "border-linea hover:border-gris")}>
                <span className={cx(`tema-${t.id}`, "w-[84px] h-[60px] shrink-0 rounded-[11px] border border-linea p-2 flex flex-col justify-between")} style={marcaVars(d.brand_color, t.id)}>
                  <span className="titular text-[17px] leading-none">Aa</span>
                  <span className="flex items-center gap-1"><span className="h-2 flex-1 rounded-full bg-tarjeta border border-linea" /><span className="h-2.5 w-6 rounded-[4px] bg-marca" /></span>
                </span>
                <span className="flex-1 min-w-0"><span className="block font-semibold tracking-[-0.01em]">{t.nombre}</span><span className="block text-[13px] text-tinta-3">{t.texto}</span></span>
                <span className={cx("size-6 rounded-full grid place-items-center shrink-0 mr-1", on ? "bg-acento text-tinta" : "border border-linea")}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
              </button>
            );
          })}
        </div>
      </Card>
      <Card className="p-4">
        <Etiqueta>Color de tu marca</Etiqueta>
        <div role="radiogroup" aria-label="Color de tu marca" className="grid grid-cols-6 gap-2">
          {PALETA.map((c) => {
            const on = d.brand_color === c.hex;
            return (
              <button key={c.hex} type="button" role="radio" aria-checked={on} aria-label={c.nombre} title={c.nombre} onClick={() => cambiar({ brand_color: c.hex })}
                className={cx("aspect-square rounded-[12px] grid place-items-center transition-[transform,box-shadow] duration-150 active:scale-90", on && "shadow-[0_0_0_2px_var(--color-hueso),0_0_0_4px_var(--color-tinta)]")}
                style={{ background: c.hex, color: textoSobre(c.hex) }}>
                {on && <Check className="size-5" strokeWidth={2.6} />}
              </button>
            );
          })}
          <button type="button" role="radio" aria-checked={!enPaleta} onClick={() => setColorSheet(true)} aria-label="Otro color" title="Otro color"
            className={cx("col-span-2 rounded-[12px] border border-linea flex items-center justify-center gap-2 text-[13px] font-medium transition-[border-color,box-shadow] hover:border-gris",
              !enPaleta && "shadow-[0_0_0_2px_var(--color-hueso),0_0_0_4px_var(--color-tinta)]")}
            style={!enPaleta ? { background: d.brand_color, color: fg, borderColor: "transparent" } : undefined}>
            <Pipette className="size-4" />{enPaleta ? "Otro" : d.brand_color.toUpperCase()}
          </button>
        </div>
        <div className="mt-4 flex items-center gap-2.5 rounded-[14px] bg-hueso p-3" style={marcaVars(d.brand_color)}>
          <span className="text-[13px] text-tinta-3 flex-1">Así quedan tus botones</span>
          <span className="h-10 px-3.5 rounded-[var(--radius-boton)] bg-marca text-marca-texto text-[14px] font-semibold inline-flex items-center gap-1.5">Reservar <ArrowRight className="size-4" /></span>
          <span className="w-11 h-[52px] rounded-[12px] bg-marca text-marca-texto flex flex-col items-center justify-center leading-none"><span className="text-[10px] opacity-70">vie</span><span className="num font-semibold text-[16px] mt-0.5">5</span></span>
        </div>
        {muyClaro(d.brand_color) && <p role="alert" className="text-[13px] text-alerta mt-2">Ese color es muy claro: sobre fondo claro los botones casi no se ven.</p>}
      </Card>
    </div>
  );

  const mover = (s: SeccionId, k: number) => sitio((x) => {
    const o = [...x.order], i = o.indexOf(s);
    if (i + k < 0 || i + k >= o.length) return {};
    [o[i], o[i + k]] = [o[i + k], o[i]];
    return { order: o };
  });
  const ordenIgual = d.site.order.join() === ORDEN_DEFECTO.join() && d.site.hidden.length === 0;
  const panelOrganizar = (
    <div className="space-y-3">
      <Card className="divide-y divide-linea">
        <div className="flex items-center gap-3 pl-4 pr-3 min-h-[60px] text-tinta-3">
          <Lock className="size-4 shrink-0" /><span className="flex-1 font-medium">Portada</span><span className="text-[13px] pr-1">Siempre arriba</span>
        </div>
        {d.site.order.map((s, i) => {
          const off = d.site.hidden.includes(s);
          return (
            <div key={s} className="flex items-center gap-1 pl-4 pr-1.5 min-h-[60px]">
              <span className="num text-[13px] text-tinta-3 w-5">{i + 1}</span>
              <span className="flex-1 min-w-0">
                <span className={cx("block font-medium truncate", off && "text-tinta-3 line-through decoration-1")}>{PARTES[s].nombre}</span>
                {!off && sinContenido[s] && <span className="block text-[12px] text-tinta-3 truncate">{sinContenido[s]}</span>}
              </span>
              <IconButton label={`Subir ${PARTES[s].nombre}`} disabled={i === 0} onClick={() => mover(s, -1)} className="disabled:opacity-30"><ArrowUp className="size-[18px]" /></IconButton>
              <IconButton label={`Bajar ${PARTES[s].nombre}`} disabled={i === d.site.order.length - 1} onClick={() => mover(s, 1)} className="disabled:opacity-30"><ArrowDown className="size-[18px]" /></IconButton>
              <IconButton label={off ? `Mostrar ${PARTES[s].nombre}` : `Ocultar ${PARTES[s].nombre}`} aria-pressed={!off}
                onClick={() => sitio((x) => ({ hidden: off ? x.hidden.filter((y) => y !== s) : [...x.hidden, s] }))}>
                {off ? <EyeOff className="size-[18px] text-tinta-3" /> : <Eye className="size-[18px]" />}
              </IconButton>
            </div>
          );
        })}
      </Card>
      <Button variant="fantasma" size="sm" disabled={ordenIgual} onClick={() => sitio(() => ({ order: [...ORDEN_DEFECTO], hidden: [] }))}><RotateCcw className="size-4" /> Restablecer orden</Button>
    </div>
  );

  const fotoAbierta = fotoSel !== null ? d.gallery[fotoSel] : null;
  return (
    <div>
      <PageHeader eyebrow="Tu web de reservas" title="Mi sitio">
        <div className="hidden lg:flex items-center gap-1 h-12 pl-4 pr-0.5 rounded-[var(--radius-boton)] bg-tarjeta border border-linea shadow-card text-[14px]">
          <span className="text-tinta-3">{link.replace(/^https?:\/\//, "").replace(/\/r\/.*/, "")}/r/</span><span className="font-semibold mr-2">{b.slug}</span>
          <IconButton label="Copiar link" onClick={copiar}><Copy className="size-4" /></IconButton>
          <IconButton label="Cambiar link" onClick={() => setLinkSheet(true)}><Pencil className="size-4" /></IconButton>
        </div>
      </PageHeader>

      <button type="button" onClick={() => setLinkSheet(true)} className="lg:hidden mt-4 w-full flex items-center gap-2 h-12 px-4 rounded-[var(--radius-boton)] bg-tarjeta border border-linea shadow-card text-[14px] text-left">
        <span className="flex-1 truncate"><span className="text-tinta-3">Tu link: /r/</span><span className="font-semibold">{b.slug}</span></span>
        <Pencil className="size-4 text-tinta-3" />
      </button>

      {/* Barra de herramientas */}
      <div className="md:sticky top-0 z-20 -mx-5 px-5 lg:-mx-10 lg:px-10 py-3 mt-3 bg-hueso/90 backdrop-blur-xl flex flex-wrap items-center gap-2">
        <div className="w-full md:w-[300px] lg:w-[360px]">
          <Segmented label="Modo" value={modo} onChange={setModo} options={[{ value: "editar", label: "Editar" }, { value: "tema", label: "Tema" }, { value: "organizar", label: "Organizar" }]} />
        </div>
        <div className="flex items-center">
          <IconButton label="Deshacer" disabled={!h.pasado.length} onClick={deshacer} className="disabled:opacity-30"><Undo2 className="size-[18px]" /></IconButton>
          <IconButton label="Rehacer" disabled={!h.futuro.length} onClick={rehacer} className="disabled:opacity-30"><Redo2 className="size-[18px]" /></IconButton>
        </div>
        <div className="hidden md:flex p-1 rounded-[14px] bg-hueso-2 ml-auto" role="radiogroup" aria-label="Tamaño de la vista previa">
          {[{ v: false, I: Smartphone, l: "Vista de celular" }, { v: true, I: Monitor, l: "Vista de escritorio" }].map(({ v, I, l }) => (
            <button key={l} type="button" role="radio" aria-checked={compu === v} aria-label={l} title={l} onClick={() => setCompu(v)}
              className={cx("size-10 grid place-items-center rounded-[10px] transition-colors", compu === v ? "bg-tarjeta text-tinta shadow-[0_1px_3px_rgba(18,18,18,0.12)]" : "text-tinta-3 hover:text-tinta")}><I className="size-[18px]" /></button>
          ))}
        </div>
        <a href={link} target="_blank" rel="noreferrer" aria-label="Abrir mi sitio en otra pestaña" title="Abrir mi sitio en otra pestaña"
          className="hidden md:inline-flex items-center justify-center gap-1.5 h-12 px-3.5 xl:px-4 rounded-[var(--radius-boton)] bg-tarjeta border border-linea shadow-card text-[15px] font-semibold hover:border-gris transition-colors">
          <span className="hidden xl:inline">Abrir</span> <ArrowUpRight className="size-4" />
        </a>
        <Button variant="secundario" className="md:hidden ml-auto" onClick={() => setVerPrevia(true)}><Eye className="size-4" /> Ver cómo queda</Button>
        <Button variant="acento" className="max-md:hidden" loading={guardando === "todo"} disabled={!sucio} onClick={guardar}>Guardar</Button>
      </div>

      <div className="md:grid md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:grid-cols-[380px_minmax(0,1fr)] md:gap-6 lg:gap-8 md:items-start mt-1">
        <div className="min-w-0">
          {modo === "editar" ? panelEditar : modo === "tema" ? panelTema : panelOrganizar}
          {sucio && <p className="text-[13px] text-tinta-3 mt-4 flex items-center gap-2 max-md:pb-16"><span className="size-2 shrink-0 rounded-full bg-acento" />Tenés cambios sin guardar. Tus clientes todavía ven la versión anterior.</p>}
        </div>
        {alLado && (
          <div className="sticky top-[80px] min-w-0">
            <VistaPrevia slug={b.slug} datos={datosPrevia} compu={compu} parte={modo === "editar" ? parte : undefined} foco={foco}
              margen={escritorio ? 104 : 196} onElegir={(p) => p in PARTES && abrirParte(p as ParteId, true)} />
            <p className="text-[12px] text-tinta-3 text-center mt-2.5">Tocá una parte de la vista previa para editarla.</p>
          </div>
        )}
      </div>

      {/* Guardar en el celu: barra flotante arriba de la navegación, solo si hay cambios */}
      {sucio && !verPrevia && (
        <div className="md:hidden fixed z-30 inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] h-[60px] pl-4 pr-1.5 rounded-[18px] bg-tinta text-sobre shadow-flota flex items-center gap-1 animate-sube">
          <p className="flex-1 text-[14px] font-medium">Cambios sin guardar</p>
          <button type="button" onClick={() => { ultima.current.clave = ""; setH((x) => ({ pasado: [...x.pasado, x.d], d: base, futuro: [] })); }}
            className="h-11 px-3 rounded-[var(--radius-boton)] text-[14px] font-medium text-sobre/70 hover:text-sobre">Descartar</button>
          <Button variant="acento" loading={guardando === "todo"} onClick={guardar}>Guardar</Button>
        </div>
      )}

      {/* Vista previa en el celu: pantalla completa, y ahí la página se usa de verdad */}
      {verPrevia && !alLado && (
        <div role="dialog" aria-modal="true" aria-label="Vista previa" className="fixed inset-0 z-50 bg-hueso flex flex-col animate-aparece">
          <div className="shrink-0 h-14 pl-2 pr-3 flex items-center gap-1 border-b border-linea">
            <IconButton label="Volver a editar" onClick={() => setVerPrevia(false)}><ArrowLeft className="size-5" /></IconButton>
            <p className="font-semibold flex-1">Así lo ven tus clientes</p>
            {sucio && <span className="text-[12px] font-semibold text-alerta bg-alerta-suave h-[26px] px-2.5 rounded-full inline-flex items-center">Sin guardar</span>}
          </div>
          <VistaPrevia lleno slug={b.slug} datos={datosPrevia} className="flex-1 min-h-0" />
        </div>
      )}

      {/* Foto de la galería */}
      <Sheet open={fotoSel !== null} onClose={() => setFotoSel(null)} title={fotoSel !== null ? `Foto ${fotoSel + 1} de ${d.gallery.length}` : "Foto"}
        footer={<Button variant="peligro" className="w-full" onClick={() => { cambiar((x) => ({ gallery: x.gallery.filter((_, i) => i !== fotoSel) })); setFotoSel(null); }}><Trash2 className="size-4" /> Quitar foto</Button>}>
        {fotoAbierta && fotoSel !== null && (
          <div className="space-y-4">
            <Img src={fotoAbierta.url} className="w-full max-h-[46dvh] object-contain rounded-[16px] bg-hueso-2" />
            <div className="grid grid-cols-3 gap-2">
              <Button variant="secundario" size="sm" disabled={fotoSel === 0} onClick={() => moverFoto(fotoSel, fotoSel - 1)}><ArrowLeft className="size-4" /> Antes</Button>
              <Button variant="secundario" size="sm" disabled={fotoSel === 0} onClick={() => moverFoto(fotoSel, 0)}>Primera</Button>
              <Button variant="secundario" size="sm" disabled={fotoSel === d.gallery.length - 1} onClick={() => moverFoto(fotoSel, fotoSel + 1)}>Después <ArrowRight className="size-4" /></Button>
            </div>
          </div>
        )}
      </Sheet>

      <ColorSheet open={colorSheet} onClose={() => setColorSheet(false)} valor={d.brand_color} onUsar={(c) => { cambiar({ brand_color: c }); setColorSheet(false); }} />
      <LinkSheet open={linkSheet} onClose={() => setLinkSheet(false)} negocio={b} link={link} onCopiar={copiar} onListo={reload} />
    </div>
  );
}

/* ---------- Color personalizado ---------- */
function ColorSheet({ open, onClose, valor, onUsar }: { open: boolean; onClose: () => void; valor: string; onUsar: (c: string) => void }) {
  const [hex, setHex] = useState(valor);
  useEffect(() => { if (open) setHex(valor); }, [open, valor]);
  const ok = esHex(hex);
  const c = ok ? hex.toLowerCase() : valor;
  return (
    <Sheet open={open} onClose={onClose} title="Otro color"
      footer={<Button size="lg" className="w-full" disabled={!ok} onClick={() => onUsar(c)}>Usar este color</Button>}>
      <div className="space-y-4">
        <label className="block relative h-28 rounded-[18px] overflow-hidden border border-linea cursor-pointer" style={{ background: c }}>
          <span className="sr-only">Elegir color</span>
          <input type="color" value={c} onChange={(e) => setHex(e.target.value)} className="absolute inset-0 size-full opacity-0 cursor-pointer" />
          <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1.5 text-[13px] font-medium" style={{ color: textoSobre(c) }}><Pipette className="size-4" /> Tocá para elegir</span>
        </label>
        <Field label="Código del color" error={hex && !ok ? "Tiene que ser como #1F6B4A" : null} hint="Si tenés el color de tu logo, pegalo acá.">
          <Input value={hex} onChange={(e) => setHex(e.target.value.trim().replace(/^([^#])/, "#$1").slice(0, 7))} placeholder="#1F6B4A" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="num uppercase" />
        </Field>
        <div className="flex items-center gap-2.5 rounded-[14px] bg-tarjeta border border-linea p-3" style={marcaVars(c)}>
          <span className="text-[13px] text-tinta-3 flex-1">Así quedan tus botones</span>
          <span className="h-11 px-4 rounded-[var(--radius-boton)] bg-marca text-marca-texto text-[14px] font-semibold inline-flex items-center gap-1.5">Reservar turno <ArrowRight className="size-4" /></span>
        </div>
        {ok && muyClaro(c) && <p role="alert" className="text-[13px] text-alerta">Es muy claro: sobre fondo claro los botones casi no se ven.</p>}
      </div>
    </Sheet>
  );
}

/* ---------- Link (slug) ---------- */
function LinkSheet({ open, onClose, negocio, link, onCopiar, onListo }: { open: boolean; onClose: () => void; negocio: Business; link: string; onCopiar: () => void; onListo: () => Promise<void> }) {
  const [slug, setSlug] = useState(negocio.slug);
  const [estado, setEstado] = useState<"igual" | "mal" | "viendo" | "libre" | "usado">("igual");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setSlug(negocio.slug); }, [open, negocio.slug]);
  useEffect(() => {
    if (slug === negocio.slug) return setEstado("igual");
    if (!/^[a-z0-9-]{3,40}$/.test(slug)) return setEstado("mal");
    setEstado("viendo");
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc("public_business", { p_slug: slug });
      setEstado(error ? "mal" : data ? "usado" : "libre");
    }, 350);
    return () => clearTimeout(t);
  }, [slug, negocio.slug]);

  async function guardar() {
    setSaving(true);
    const { error } = await supabase.from("businesses").update({ slug }).eq("id", negocio.id);
    setSaving(false);
    if (error) { if (error.message.includes("businesses_slug_key")) setEstado("usado"); return toast.error(errorMsg(error)); }
    await onListo();
    toast.success("Listo, ese es tu link nuevo");
    onClose();
  }
  async function compartir() {
    if (navigator.share) { try { await navigator.share({ title: negocio.name, text: `Reservá tu turno en ${negocio.name}`, url: link }); } catch {} }
    else onCopiar();
  }
  const dominio = link.replace(/^https?:\/\//, "").replace(/\/r\/.*/, "");
  return (
    <Sheet open={open} onClose={onClose} title="Tu link"
      footer={estado !== "igual" ? <Button size="lg" className="w-full" loading={saving} disabled={estado !== "libre"} onClick={guardar}>Cambiar link</Button> : undefined}>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secundario" onClick={onCopiar}><Copy className="size-4" /> Copiar</Button>
          <Button variant="secundario" onClick={compartir}><ArrowUpRight className="size-4" /> Compartir</Button>
        </div>
        <Field label="Cambiar el link"
          error={estado === "mal" ? "Entre 3 y 40 letras minúsculas, números o guiones." : estado === "usado" ? "Ese link ya lo usa otro negocio. Probá con otro." : null}
          hint={estado === "viendo" ? "Viendo si está libre…" : estado === "libre" ? <span className="text-ok font-medium inline-flex items-center gap-1"><Check className="size-4" /> Está libre</span> : "Solo minúsculas, números y guiones."}>
          <div className="flex items-center h-[52px] rounded-[var(--radius-control)] bg-tarjeta border border-linea pl-4 focus-within:border-tinta focus-within:shadow-[0_0_0_3px_rgba(18,18,18,0.08)] transition-[border-color,box-shadow]">
            <span className="text-tinta-3 shrink-0 max-w-[45%] truncate">{dominio}/r/</span>
            <input value={slug} aria-label="Link" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={40}
              onChange={(e) => setSlug(e.target.value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, ""))}
              className="flex-1 min-w-0 h-full bg-transparent outline-none font-semibold pr-3" />
            {slug !== negocio.slug && <button type="button" aria-label="Volver al link actual" onClick={() => setSlug(negocio.slug)} className="size-11 grid place-items-center text-tinta-3 hover:text-tinta"><X className="size-[18px]" /></button>}
          </div>
        </Field>
        {estado !== "igual" && (
          <p role="alert" className="text-[14px] text-alerta bg-alerta-suave rounded-[14px] px-4 py-3 animate-aparece">
            Al cambiarlo, <span className="font-semibold">/r/{negocio.slug}</span> deja de andar. Si lo tenés en la bio de Instagram o se lo pasaste a clientes, vas a tener que pasarles el nuevo.
          </p>
        )}
      </div>
    </Sheet>
  );
}
