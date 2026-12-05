"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, RotateCw } from "lucide-react";
import { Button, Skeleton, btnBase, btnSize, btnVariant, cx } from "@/components/ui";

const ESPERA = 6000; // ms sin que la página avise "listo" antes de recargarla
const REINTENTOS = 2;

/**
 * Vista previa del sitio: la web real en un iframe, con el borrador encima.
 *
 * - La página avisa "sitio:listo" (y lo repite hasta que le contestan); recién ahí se le manda el borrador,
 *   y se le vuelve a mandar en cada cambio. Si en 6 s no avisó, se recarga sola (2 veces) y después ofrece reintentar.
 * - El tamaño no depende del alto del contenedor: el ancho se mide con ResizeObserver y el alto sale de la ventana,
 *   con un mínimo. Así nunca queda en 0 (que era lo que la dejaba invisible).
 * - `lleno`: ocupa todo el contenedor, sin marco (pantalla completa del celu).
 */
export function VistaPrevia({ slug, datos, parte, foco, compu, lleno, margen = 100, onElegir, className }: {
  slug: string; datos: object;
  /** sección abierta en el editor: se marca en la vista previa */
  parte?: string;
  /** al cambiar, la vista previa va hasta esa sección */
  foco?: { id: string; n: number };
  compu?: boolean; lleno?: boolean;
  /** px de la ventana que no son de la vista previa (barra de arriba, navegación de abajo) */
  margen?: number;
  /** si está, tocar una sección de la vista previa la elige */
  onElegir?: (parte: string) => void; className?: string;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLIFrameElement>(null);
  const [t, setT] = useState({ w: 0, h: 640 });
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  const [intento, setIntento] = useState(0);
  const ultimo = useRef({ datos, parte, onElegir });
  ultimo.current = { datos, parte, onElegir };
  const elegir = Boolean(onElegir);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setT({ w: el.clientWidth, h: Math.max(480, Math.min(920, window.innerHeight - margen)) });
    medir();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    window.addEventListener("resize", medir);
    return () => { ro?.disconnect(); window.removeEventListener("resize", medir); };
  }, [margen]);

  const mandar = useCallback((extra?: object) => {
    marco.current?.contentWindow?.postMessage({ type: "sitio:borrador", ...ultimo.current.datos, parte: ultimo.current.parte, elegir, ...extra }, location.origin);
  }, [elegir]);

  useEffect(() => {
    const m = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== marco.current?.contentWindow) return;
      if (e.data?.type === "sitio:listo") { setEstado("listo"); mandar(); }
      if (e.data?.type === "sitio:elegir" && typeof e.data.parte === "string") ultimo.current.onElegir?.(e.data.parte);
    };
    window.addEventListener("message", m);
    return () => window.removeEventListener("message", m);
  }, [mandar]);

  // cada cambio del borrador va a la vista previa
  useEffect(() => { if (estado === "listo") mandar(); }, [datos, parte, estado, mandar]);
  const focoN = foco?.n;
  useEffect(() => {
    if (estado === "listo" && foco) mandar({ foco: foco.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focoN]);

  // otra dirección u otro intento: de nuevo a esperar el aviso
  useEffect(() => { setEstado("cargando"); }, [slug, intento]);
  useEffect(() => {
    if (estado !== "cargando") return;
    const id = setTimeout(() => { if (intento < REINTENTOS) setIntento((i) => i + 1); else setEstado("error"); }, ESPERA);
    return () => clearTimeout(id);
  }, [estado, intento, slug]);

  // /r/?n=<slug> es un archivo que existe siempre: no depende de las reglas de redirección del hosting
  const src = `/r/?n=${encodeURIComponent(slug)}&vista=1${intento ? `&i=${intento}` : ""}`;
  const iframe = (estilo: React.CSSProperties, cls: string) => (
    <iframe ref={marco} key={`${slug}:${intento}`} title="Vista previa de tu sitio" src={src} style={estilo} className={cx("block border-0 bg-hueso", cls)}
      onLoad={() => marco.current?.contentWindow?.postMessage({ type: "sitio:ping" }, location.origin)} />
  );
  const encima = estado !== "listo" && (
    <div className="absolute inset-0 z-10 bg-hueso flex flex-col" role="status" aria-live="polite">
      {estado === "cargando" ? (
        <div className="p-5 space-y-4" aria-busy="true">
          <div className="flex items-center gap-3"><Skeleton className="size-9 !rounded-[11px]" /><Skeleton className="h-4 w-28" /><Skeleton className="h-9 w-20 ml-auto" /></div>
          <Skeleton className="h-40 !rounded-[20px]" />
          <Skeleton className="h-8 w-3/5" /><Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-12 !rounded-[12px]" />
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 !rounded-[16px]" />)}
          <span className="sr-only">Cargando la vista previa…</span>
        </div>
      ) : (
        <div className="flex-1 grid place-items-center p-6 text-center">
          <div>
            <p className="font-semibold tracking-[-0.01em] text-[17px]">No pudimos cargar la vista previa</p>
            <p className="text-[14px] text-tinta-3 mt-1 max-w-[260px] mx-auto">Tus cambios están a salvo. Probá de nuevo o abrila en otra pestaña.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => { setIntento((i) => i + 1); }}><RotateCw className="size-4" /> Reintentar</Button>
              <a href={`/r/${slug}`} target="_blank" rel="noreferrer" className={cx(btnBase, btnSize.sm, btnVariant.secundario)}>Abrir <ArrowUpRight className="size-4" /></a>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (lleno) return <div ref={caja} className={cx("relative", className)}>{iframe({ width: "100%", height: "100%" }, "")}{encima}</div>;

  // El iframe mide como un dispositivo real y se achica con transform para entrar en el ancho que hay
  const ancho = compu ? 1280 : 390;
  const borde = compu ? 2 : 14;
  const k = t.w ? Math.min(1, t.w / (ancho + borde), compu ? 1 : t.h / (640 + borde)) : 1;
  const alto = Math.round(compu ? Math.max(480, t.h / k - borde) : Math.min(844, Math.max(480, t.h / k - borde)));
  return (
    <div ref={caja} className={cx("relative", className)} style={{ height: Math.round((alto + borde) * k) }}>
      <div className={cx("absolute top-0 left-1/2 origin-top bg-hueso overflow-hidden", compu ? "rounded-[14px] border border-linea shadow-card" : "rounded-[36px] border-[7px] border-tinta shadow-flota")}
        style={{ width: ancho + borde, height: alto + borde, transform: `translateX(-50%) scale(${k})` }}>
        {iframe({ width: ancho, height: alto }, "")}
        {encima}
      </div>
    </div>
  );
}
