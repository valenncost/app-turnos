"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Gift, Share, SquarePlus, Trophy } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Hito, MovimientoSello } from "@/lib/data";
import { dayShort } from "@/lib/format";
import { marcaVars } from "@/lib/sitio";
import { ICONO } from "@/lib/rubros";
import { Brand, Button, FullMessage, Sheet, Skeleton, btnBase, btnSize, cx } from "@/components/ui";
import { TarjetaSellos, estadoTarjeta } from "@/components/sellos";
import { MarcaLink } from "@/components/marca";

type Publica = {
  business: string; slug: string; rubro: string; logo_url: string | null; brand_color: string | null; online_booking: boolean; client: string;
  active: boolean; visits_required: number; reward: string; milestones: Hito[]; stamps: number; redeemed: number[]; rounds: number; events: MovimientoSello[];
};
type Instalar = Event & { prompt: () => Promise<void> };

/** La tarjeta de sellos del cliente: /tarjeta/<token>, sin login. Pensada para guardarla en la pantalla de inicio. */
export default function MiTarjeta() {
  const [t, setT] = useState<Publica | null>(null);
  const [noEsta, setNoEsta] = useState(false);
  const [guardar, setGuardar] = useState(false);
  const [instalar, setInstalar] = useState<Instalar | null>(null);
  const [esApp, setEsApp] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const tk = window.location.pathname.split("/").filter(Boolean)[1] ?? new URLSearchParams(location.search).get("t");
    if (!tk || !/^[0-9a-f-]{36}$/i.test(tk)) { setNoEsta(true); return; }
    const cargar = () => supabase.rpc("public_card", { p_token: tk }).then(({ data }) => { if (!data) setNoEsta(true); else setT(data as Publica); });
    cargar();
    // al volver a la tarjeta (después de una visita) se actualiza sola
    const alVolver = () => { if (document.visibilityState === "visible") cargar(); };
    document.addEventListener("visibilitychange", alVolver);
    setEsApp(window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
    setIos(/iP(hone|ad|od)/.test(navigator.userAgent));
    const antes = (e: Event) => { e.preventDefault(); setInstalar(e as Instalar); };
    window.addEventListener("beforeinstallprompt", antes);
    return () => { document.removeEventListener("visibilitychange", alVolver); window.removeEventListener("beforeinstallprompt", antes); };
  }, []);

  // "Agregar a inicio" tiene que guardar ESTA tarjeta: se saca el manifest de la app y se ponen el nombre y el ícono del negocio
  useEffect(() => {
    if (!t) return;
    document.title = `Tu tarjeta en ${t.business}`;
    document.querySelector('link[rel="manifest"]')?.remove();
    const meta = (name: string, content: string) => {
      let m = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
      if (!m) { m = document.createElement("meta"); m.name = name; document.head.appendChild(m); }
      m.content = content;
    };
    meta("apple-mobile-web-app-title", t.business.slice(0, 14));
    meta("apple-mobile-web-app-capable", "yes");
    meta("mobile-web-app-capable", "yes");
    if (t.logo_url) {
      let l = document.head.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
      if (!l) { l = document.createElement("link"); l.rel = "apple-touch-icon"; document.head.appendChild(l); }
      l.href = t.logo_url;
    }
  }, [t]);

  if (noEsta) return <FullMessage img={ICONO.lupa} title="No encontramos esta tarjeta" text="Revisá el link: puede que esté incompleto. Si no, pedíselo de nuevo al local." />;
  if (!t) return (
    <main className="min-h-dvh max-w-[440px] mx-auto px-5 pt-2.5 pb-8 space-y-5" aria-busy="true">
      <div className="h-11 flex items-center"><MarcaLink size={26} /></div>
      <Skeleton className="h-8 w-48" /><Skeleton className="h-[360px] !rounded-[26px]" /><Skeleton className="h-14 !rounded-[12px]" />
      <span className="sr-only" role="status">Cargando…</span>
    </main>
  );

  const e = estadoTarjeta({ necesarias: t.visits_required, premio: t.reward, hitos: t.milestones ?? [], sellos: t.stamps, canjeados: t.redeemed });
  async function agregar() {
    if (instalar) { try { await instalar.prompt(); } catch {} setInstalar(null); return; }
    setGuardar(true);
  }
  const texto = (m: MovimientoSello) => (m.kind === "canje" ? `Canjeaste: ${m.reward ?? "un premio"}` : m.stamps > 0 ? (m.stamps === 1 ? "Sumaste un sello" : `Sumaste ${m.stamps} sellos`) : `Se ${m.stamps === -1 ? "quitó un sello" : `quitaron ${-m.stamps} sellos`}`);

  return (
    <main style={marcaVars(t.brand_color)} className="min-h-dvh max-w-[440px] mx-auto px-5 pt-2.5 pb-10">
      <div className="h-11 flex items-center mb-4"><MarcaLink size={26} /></div>
      <div className="animate-sube space-y-6">
        <header>
          <p className="eyebrow">{t.business}</p>
          <h1 className="titulo mt-1.5">{e.listo ? `¡Lo lograste, ${t.client}!` : `Hola, ${t.client}`}</h1>
          <p className="text-tinta-2 mt-1.5">{e.listo ? "Mostrá esta tarjeta en el local y pedí tu premio." : t.stamps === 0 ? "Cada vez que venís, sumás un sello." : "Así viene tu tarjeta."}</p>
        </header>

        <TarjetaSellos d={{ negocio: t.business, logo: t.logo_url, color: t.brand_color, rubro: t.rubro, necesarias: t.visits_required, premio: t.reward, hitos: t.milestones ?? [], sellos: t.stamps, canjeados: t.redeemed }} />

        {!t.active && <p className="text-[14px] text-tinta-2 bg-hueso-2/70 rounded-[12px] px-3.5 py-3">El programa está en pausa por ahora. Tus sellos quedan guardados.</p>}

        <div className="space-y-2">
          {t.online_booking && <Link href={`/r/${t.slug}`} className={cx(btnBase, btnSize.lg, "w-full bg-marca text-marca-texto hover:brightness-110")}>Reservar un turno</Link>}
          {!esApp && <Button variant="secundario" size="lg" className="w-full" onClick={agregar}><SquarePlus className="size-[18px]" /> Agregar a mi pantalla de inicio</Button>}
        </div>

        {(e.hitos.length > 0 || t.rounds > 0) && (
          <section>
            <h2 className="subtitulo mb-3">Tus premios</h2>
            <ul className="bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] divide-y divide-linea">
              {e.hitos.map((h) => {
                const canjeado = t.redeemed.includes(h.at), llego = t.stamps >= h.at;
                return (
                  <li key={h.at} className="flex items-center gap-3 px-4 min-h-[60px] py-2.5">
                    <span className={cx("size-9 rounded-full grid place-items-center shrink-0", llego ? "bg-marca text-marca-texto" : "bg-hueso-2 text-tinta-3")}>{canjeado ? <Check className="size-4" strokeWidth={3} /> : <Gift className="size-4" />}</span>
                    <span className="flex-1 min-w-0"><span className={cx("block font-medium truncate", canjeado && "text-tinta-3 line-through")}>{h.reward}</span><span className="block text-[13px] text-tinta-3 num">{canjeado ? "Ya lo canjeaste" : llego ? "Pedilo en tu próxima visita" : `En la visita ${h.at}`}</span></span>
                  </li>
                );
              })}
              <li className="flex items-center gap-3 px-4 min-h-[60px] py-2.5">
                <span className={cx("size-9 rounded-full grid place-items-center shrink-0", e.listo ? "bg-marca text-marca-texto" : "bg-hueso-2 text-tinta-3")}><Trophy className="size-4" /></span>
                <span className="flex-1 min-w-0"><span className="block font-medium truncate">{e.premio}</span><span className="block text-[13px] text-tinta-3 num">{e.listo ? "¡Es tuyo! Pedilo en el local" : `Al completar las ${t.visits_required} visitas`}{t.rounds > 0 ? ` · ya lo ganaste ${t.rounds === 1 ? "una vez" : `${t.rounds} veces`}` : ""}</span></span>
              </li>
            </ul>
          </section>
        )}

        {t.events.length > 0 && (
          <section>
            <h2 className="subtitulo mb-3">Últimos movimientos</h2>
            <ul className="space-y-0">
              {t.events.map((m, i) => (
                <li key={i} className="flex items-center gap-3 min-h-[40px] text-[14.5px]">
                  <span className={cx("size-2 rounded-full shrink-0", m.kind === "canje" ? "bg-marca" : "bg-gris")} />
                  <span className="flex-1 min-w-0 truncate">{texto(m)}</span>
                  <span className="text-[13px] text-tinta-3 num shrink-0">{dayShort(m.created_at)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <p className="text-center text-[12px] text-tinta-3 pt-10">Tarjeta de sellos con <Brand className="!text-[13px] text-tinta" /></p>

      <Sheet open={guardar} onClose={() => setGuardar(false)} title="Guardala en tu celu">
        <p className="text-[14px] text-tinta-3 -mt-1 mb-4">Queda como un ícono más, con tus sellos siempre al día.</p>
        <ol className="space-y-2.5">
          {(ios ? [
            { i: <Share className="size-[18px]" />, t: "Tocá Compartir", d: "El cuadrado con la flecha, abajo en Safari." },
            { i: <SquarePlus className="size-[18px]" />, t: "Elegí “Agregar a inicio”", d: "Si no lo ves, deslizá la lista hacia arriba." },
            { i: <Check className="size-[18px]" />, t: "Tocá Agregar", d: `Va a aparecer como “${t.business.slice(0, 14)}”.` },
          ] : [
            { i: <span className="text-[18px] font-bold leading-none">⋮</span>, t: "Abrí el menú del navegador", d: "Los tres puntitos, arriba a la derecha." },
            { i: <SquarePlus className="size-[18px]" />, t: "Elegí “Agregar a la pantalla principal”", d: "En algunos celus dice “Instalar” o “Añadir a inicio”." },
            { i: <Check className="size-[18px]" />, t: "Confirmá", d: "Listo: la tenés a un toque." },
          ]).map((x, i) => (
            <li key={i} className="flex items-center gap-3.5 bg-tarjeta border border-linea rounded-[16px] p-3.5">
              <span className="size-10 rounded-[12px] bg-hueso-2 grid place-items-center shrink-0">{x.i}</span>
              <span className="min-w-0"><span className="block font-semibold tracking-[-0.01em]">{x.t}</span><span className="block text-[13px] text-tinta-3">{x.d}</span></span>
            </li>
          ))}
        </ol>
      </Sheet>
    </main>
  );
}
