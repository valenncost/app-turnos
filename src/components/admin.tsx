"use client";
import { ESTADO_PLAN, type Estado } from "@/lib/plan";
import { rubroIcon } from "@/lib/rubros";
import { Icon3D, Img, cx } from "./ui";

/* Piezas del admin de la plataforma */

export function EstadoPlan({ estado, className }: { estado: Estado | null | undefined; className?: string }) {
  const e = estado ? ESTADO_PLAN[estado] : { nombre: "Sin datos", clase: "bg-hueso-2 text-tinta-3", punto: "bg-gris" };
  return (
    <span className={cx("shrink-0 inline-flex items-center gap-1.5 text-[12px] font-semibold h-[24px] pl-2 pr-2.5 rounded-full whitespace-nowrap", e.clase, className)}>
      <span className={cx("size-1.5 rounded-full", e.punto)} />{e.nombre}
    </span>
  );
}

export function LogoNegocio({ logo, rubro, size = 36 }: { logo: string | null | undefined; rubro: string; size?: number }) {
  const r = Math.round(size * 0.3);
  return logo
    ? <Img src={logo} className="shrink-0 object-cover border border-linea bg-tarjeta" style={{ width: size, height: size, borderRadius: r }} />
    : <span className="shrink-0 bg-hueso-2 grid place-items-center" style={{ width: size, height: size, borderRadius: r }}><Icon3D src={rubroIcon(rubro)} size={Math.round(size * 0.62)} className="!drop-shadow-none" /></span>;
}

/** Tarjeta del admin: borde fino, título chico arriba */
export function Panel({ titulo, accion, children, className }: { titulo?: string; accion?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("bg-tarjeta border border-linea rounded-[18px] shadow-card", className)}>
      {(titulo || accion) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 min-h-[44px]">
          {titulo && <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-tinta-3">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </section>
  );
}

/** Fila "etiqueta — valor" */
export function Dato({ l, children }: { l: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-[14.5px]">
      <dt className="text-tinta-3 shrink-0">{l}</dt>
      <dd className="font-medium text-right min-w-0 break-words num">{children}</dd>
    </div>
  );
}

/** Barras verticales para conteos (una sola serie, en tinta). El valor se lee al pasar el mouse o con foco. */
export function Barras({ datos, alto = 148 }: { datos: { etiqueta: string; valor: number; detalle: string }[]; alto?: number }) {
  const max = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <div>
      <div className="flex items-end gap-[3px] sm:gap-1.5 border-b border-linea" style={{ height: alto }} role="img" aria-label={datos.map((d) => `${d.detalle}: ${d.valor}`).join(", ")}>
        {datos.map((d, i) => (
          <div key={i} className="group relative flex-1 h-full flex items-end justify-center" tabIndex={0} aria-label={`${d.detalle}: ${d.valor}`}>
            <span className={cx("w-full max-w-[34px] rounded-t-[4px] transition-[height,background-color] duration-500 ease-[var(--ease-salida)]", d.valor ? "bg-tinta group-hover:bg-tinta-2" : "bg-linea")}
              style={{ height: d.valor ? `${Math.max(4, (d.valor / max) * 100)}%` : 2 }} />
            <span className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full z-10 hidden group-hover:block group-focus-visible:block whitespace-nowrap rounded-[8px] bg-tinta text-sobre text-[12px] font-semibold px-2 py-1 num">{d.valor} · {d.detalle}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-[3px] sm:gap-1.5 mt-1.5">
        {datos.map((d, i) => <span key={i} className={cx("flex-1 text-center text-[10.5px] text-tinta-3 num truncate", i % 2 === 1 && "max-sm:invisible")}>{d.etiqueta}</span>)}
      </div>
    </div>
  );
}
