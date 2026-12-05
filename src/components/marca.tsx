import clsx from "clsx";
import { APP_NAME, LANDING } from "@/lib/brand";

/*
 * La marca de la plataforma, en un solo lugar.
 * Hoy es provisoria (nombre + isotipo simple). Cuando esté el branding definitivo se cambia acá
 * y se actualiza sola en la landing, el panel, el admin y arriba a la izquierda en la web de cada negocio.
 */

/** Isotipo: la inicial en una baldosa, con el punto naranja */
export function Isotipo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span aria-hidden className={clsx("shrink-0 inline-grid place-items-center bg-tinta text-sobre font-semibold leading-none tracking-[-0.04em] select-none", className)}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), fontSize: Math.round(size * 0.5) }}>
      <span>{APP_NAME[0]}<span className="text-acento">.</span></span>
    </span>
  );
}

/** Solo el nombre, para frases ("Reservas con …") */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={clsx("text-[21px] font-semibold tracking-[-0.04em]", className)}>
      {APP_NAME}<span className="text-acento">.</span>
    </span>
  );
}

/** Isotipo + nombre */
export function Marca({ size = 28, className, soloIsotipo }: { size?: number; className?: string; soloIsotipo?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 text-tinta", className)}>
      <Isotipo size={size} />
      {!soloIsotipo && <span className="font-semibold tracking-[-0.04em] leading-none" style={{ fontSize: Math.round(size * 0.68) }}>{APP_NAME}</span>}
    </span>
  );
}

/** La marca como link a la landing de la plataforma (barra de la web de cada negocio, /turno, /tarjeta) */
export function MarcaLink({ size = 28, className, nuevaPestana }: { size?: number; className?: string; nuevaPestana?: boolean }) {
  return (
    <a href={LANDING} {...(nuevaPestana ? { target: "_blank", rel: "noreferrer" } : {})} aria-label={`${APP_NAME}: turnos online para tu negocio`}
      className={clsx("inline-flex items-center min-h-11 rounded-[12px] transition-opacity duration-150 hover:opacity-80 active:opacity-60", className)}>
      <Marca size={size} />
    </a>
  );
}
