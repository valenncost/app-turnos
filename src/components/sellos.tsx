"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Gift, Trophy } from "lucide-react";
import type { Hito, TarjetaMini } from "@/lib/data";
import { marcaVars } from "@/lib/sitio";
import { rubroIcon } from "@/lib/rubros";
import { Icon3D, Img, Skeleton, cx } from "./ui";

/* Tarjeta de sellos: la misma pieza en la web pública (/tarjeta), en la ficha del cliente y en el armador del programa. */

export type DatosTarjeta = {
  negocio: string; logo?: string | null; color?: string | null; rubro?: string | null;
  necesarias: number; premio: string; hitos: Hito[]; sellos: number; canjeados?: number[]; cliente?: string | null;
};

/** Cuántas columnas quedan parejas para esa cantidad de sellos */
const columnas = (n: number) => (n <= 5 ? n : n % 5 === 0 ? 5 : n % 4 === 0 ? 4 : n % 6 === 0 ? 6 : 5);
const limpio = (hitos: Hito[], n: number) => hitos.filter((h) => h.at > 0 && h.at < n && h.reward.trim()).sort((a, b) => a.at - b.at);

/** Qué decirle al cliente sobre lo que le falta */
export function estadoTarjeta(d: Pick<DatosTarjeta, "necesarias" | "premio" | "hitos" | "sellos" | "canjeados">) {
  const hitos = limpio(d.hitos, d.necesarias);
  const listo = d.sellos >= d.necesarias;
  const pendiente = hitos.find((h) => d.sellos >= h.at && !(d.canjeados ?? []).includes(h.at));
  const proximo = hitos.find((h) => h.at > d.sellos);
  const falta = Math.max(0, d.necesarias - d.sellos);
  return { hitos, listo, pendiente, proximo, falta, premio: d.premio.trim() || "tu premio" };
}

export function TarjetaSellos({ d, className, chica }: { d: DatosTarjeta; className?: string; chica?: boolean }) {
  const e = estadoTarjeta(d);
  const cols = columnas(d.necesarias);
  const visibles = Math.min(d.sellos, d.necesarias);
  return (
    <div style={marcaVars(d.color)} className={cx("relative overflow-hidden rounded-[26px] bg-marca text-marca-texto shadow-flota ring-1 ring-white/10", chica ? "p-4" : "p-5", className)}>
      <div aria-hidden className="absolute -top-24 -right-16 size-56 rounded-full bg-current opacity-[0.07]" />
      <div aria-hidden className="absolute -bottom-28 -left-10 size-56 rounded-full bg-current opacity-[0.05]" />
      <header className="relative flex items-center gap-3">
        <span className={cx("shrink-0 rounded-[14px] overflow-hidden grid place-items-center bg-white/15", chica ? "size-10" : "size-12")}>
          {d.logo ? <Img src={d.logo} className="size-full object-cover" /> : <Icon3D src={rubroIcon(d.rubro)} size={chica ? 26 : 30} className="!drop-shadow-none" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className={cx("font-semibold tracking-[-0.02em] truncate", chica ? "text-[16px]" : "text-[18px]")}>{d.negocio}</p>
          <p className="text-[12.5px] opacity-70 truncate">{d.cliente ? `Tarjeta de ${d.cliente}` : "Tarjeta de sellos"}</p>
        </div>
        <p className="num text-right leading-none shrink-0"><span className={cx("font-semibold tracking-[-0.04em]", chica ? "text-[26px]" : "text-[32px]")}>{visibles}</span><span className="text-[14px] opacity-60"> / {d.necesarias}</span></p>
      </header>

      <ol className={cx("relative grid", chica ? "gap-1.5 mt-4" : "gap-2.5 mt-5")} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} aria-label={`${visibles} de ${d.necesarias} sellos`}>
        {Array.from({ length: d.necesarias }, (_, i) => {
          const n = i + 1, puesto = n <= visibles, final = n === d.necesarias, hito = e.hitos.find((h) => h.at === n);
          return (
            <li key={n} className={cx("relative aspect-square rounded-full grid place-items-center transition-[background-color,transform] duration-300 ease-[var(--ease-salida)]",
              puesto ? "bg-marca-texto text-marca" : "border-[1.5px] border-dashed border-current/35", !chica && puesto && n === visibles && "animate-pop")}>
              {final ? <Trophy className={chica ? "size-4" : "size-5"} strokeWidth={2.2} /> : hito ? <Gift className={chica ? "size-4" : "size-5"} strokeWidth={2.2} />
                : puesto ? <Check className={chica ? "size-4" : "size-5"} strokeWidth={3} /> : <span className="num text-[13px] font-medium opacity-50">{n}</span>}
            </li>
          );
        })}
      </ol>

      <footer className={cx("relative border-t border-current/15", chica ? "mt-4 pt-3" : "mt-5 pt-4")}>
        {e.listo ? (
          <p className="font-semibold tracking-[-0.01em] flex items-center gap-2"><Trophy className="size-[18px] shrink-0" /> <span>¡Completaste la tarjeta! Pedí tu premio: {e.premio}</span></p>
        ) : (
          <>
            <p className="text-[12.5px] opacity-70">{e.falta === 1 ? "Te falta 1 visita para" : `Te faltan ${e.falta} visitas para`}</p>
            <p className={cx("font-semibold tracking-[-0.02em] leading-tight mt-0.5", chica ? "text-[16px]" : "text-[19px]")}>{e.premio}</p>
          </>
        )}
        {e.pendiente && !e.listo && <p className="text-[13px] leading-snug mt-2.5 inline-flex items-center gap-1.5 rounded-[10px] bg-white/15 pl-2 pr-3 py-1.5"><Gift className="size-3.5 shrink-0" /> Tenés para pedir: {e.pendiente.reward}</p>}
        {!e.pendiente && e.proximo && !e.listo && !chica && <p className="text-[13px] opacity-70 mt-2 flex items-center gap-1.5"><Gift className="size-3.5 shrink-0" /> En la visita {e.proximo.at}: {e.proximo.reward}</p>}
      </footer>
    </div>
  );
}

/** Código QR de un link, como imagen */
export function QR({ texto, size = 176, className }: { texto: string; size?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    setSrc(null);
    if (!texto) return;
    let vivo = true;
    import("qrcode").then((Q) => Q.toDataURL(texto, { margin: 0, width: size * 3, errorCorrectionLevel: "M", color: { dark: "#121212", light: "#ffffff" } }))
      .then((u) => { if (vivo) setSrc(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [texto, size]);
  return src
    ? <Img src={src} alt="Código QR" className={className} style={{ width: size, height: size, imageRendering: "pixelated" }} />
    : <Skeleton className={cx("!rounded-[10px]", className)} />;
}

/** Aviso corto con la tarjeta del cliente: en la confirmación de la reserva y en /turno */
export function TarjetaEnTurno({ card, negocio, color, conQR }: { card: TarjetaMini; negocio: string; color?: string | null; conQR?: boolean }) {
  const [url, setUrl] = useState("");
  useEffect(() => { setUrl(`${window.location.origin}/tarjeta/${card.token}`); }, [card.token]);
  const n = Math.min(card.stamps, card.visits_required);
  const falta = Math.max(0, card.visits_required - card.stamps);
  return (
    <Link href={`/tarjeta/${card.token}`} style={marcaVars(color)}
      className="group relative flex items-center gap-4 overflow-hidden rounded-[var(--radius-card)] bg-marca text-marca-texto p-4 transition-transform duration-200 active:scale-[0.98]">
      <div aria-hidden className="absolute -top-16 -right-10 size-40 rounded-full bg-current opacity-[0.07]" />
      <div className="relative flex-1 min-w-0">
        <p className="text-[12.5px] opacity-70">Tu tarjeta de sellos en {negocio}</p>
        <p className="font-semibold tracking-[-0.02em] text-[17px] leading-tight mt-0.5">{falta === 0 ? `¡Ya tenés tu premio: ${card.reward || "pedilo en el local"}!` : `${falta === 1 ? "Te falta 1 visita" : `Te faltan ${falta} visitas`} para: ${card.reward || "tu premio"}`}</p>
        <div className="flex items-center gap-1 mt-3" aria-label={`${n} de ${card.visits_required} sellos`}>
          {Array.from({ length: Math.min(card.visits_required, 12) }, (_, i) => (
            <span key={i} className={cx("h-1.5 flex-1 max-w-6 rounded-full", i < Math.round((n / card.visits_required) * Math.min(card.visits_required, 12)) ? "bg-current" : "bg-current/25")} />
          ))}
          <span className="num text-[12.5px] font-semibold ml-1.5">{n}/{card.visits_required}</span>
        </div>
        <p className="text-[13px] font-semibold mt-3 inline-flex items-center gap-0.5">Ver mi tarjeta <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" /></p>
      </div>
      {conQR && url && <span className="relative hidden sm:block shrink-0 p-2 rounded-[14px] bg-white"><QR texto={url} size={84} /></span>}
    </Link>
  );
}
