"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronsUpDown, LayoutGrid } from "lucide-react";
import { cambiarSede, ROL, useBusiness, type Sede } from "@/lib/useBusiness";
import { rubroIcon } from "@/lib/rubros";
import { Icon3D, Img, Sheet, cx, useAncho } from "./ui";

export function LogoSede({ s, size = 36 }: { s: Pick<Sede, "logo_url" | "rubro">; size?: number }) {
  return s.logo_url
    ? <Img src={s.logo_url} className="shrink-0 object-cover border border-linea" style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }} />
    : <span className="shrink-0 bg-tarjeta border border-linea grid place-items-center" style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}><Icon3D src={rubroIcon(s.rubro)} size={Math.round(size * 0.64)} className="!drop-shadow-none" /></span>;
}

function Opciones({ onElegir }: { onElegir: () => void }) {
  const { sedes, business } = useBusiness();
  return (
    <>
      <ul role="listbox" aria-label="Sedes">
        {sedes.map((s) => {
          const on = s.id === business?.id;
          return (
            <li key={s.id}>
              <button type="button" role="option" aria-selected={on} onClick={() => { onElegir(); if (!on) cambiarSede(s.id); }}
                className={cx("w-full flex items-center gap-3 text-left px-2.5 min-h-[60px] py-2 rounded-[14px] transition-colors duration-150", on ? "bg-hueso-2/70" : "hover:bg-hueso-2/60 active:bg-hueso-2")}>
                <LogoSede s={s} size={40} />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold tracking-[-0.01em] truncate">{s.name}</span>
                  <span className="block text-[12.5px] text-tinta-3 truncate">{s.address || ROL[s.rol].nombre}</span>
                </span>
                {on && <span className="size-6 rounded-full bg-acento text-tinta grid place-items-center shrink-0"><Check className="size-3.5" strokeWidth={3} /></span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-1.5 pt-1.5 border-t border-linea">
        <Link href="/panel/sedes/" onClick={onElegir} className="flex items-center justify-center gap-2 h-11 rounded-[12px] text-[14px] font-semibold text-tinta-2 hover:text-tinta hover:bg-hueso-2/60 transition-colors">
          <LayoutGrid className="size-4" /> Ver todas las sedes
        </Link>
      </div>
    </>
  );
}

/** Selector de sede (solo aparece si la cuenta está en más de una). `compacto`: solo el logo, para el celu. */
export function SelectorSede({ compacto, className }: { compacto?: boolean; className?: string }) {
  const { sedes, business } = useBusiness();
  const [abierto, setAbierto] = useState(false);
  const escritorio = useAncho(1024);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto || !escritorio) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", fuera); window.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", fuera); window.removeEventListener("keydown", tecla); };
  }, [abierto, escritorio]);
  if (!business || sedes.length < 2) return null;
  return (
    <div ref={caja} className={cx("relative shrink-0", className)}>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-haspopup="listbox" aria-expanded={abierto} aria-label={`Sede: ${business.name}. Cambiar de sede`} title="Cambiar de sede"
        className={cx("flex items-center gap-2.5 rounded-[13px] border border-linea bg-tarjeta shadow-card transition-[border-color,transform] duration-150 hover:border-gris active:scale-[0.97]",
          compacto ? "h-11 pl-1 pr-2" : "h-11 pl-1 pr-2.5 max-w-[240px]", abierto && "!border-tinta")}>
        <LogoSede s={business} size={34} />
        {!compacto && <span className="min-w-0 text-left"><span className="block text-[11px] leading-none text-tinta-3 mb-1">Sede</span><span className="block text-[14px] leading-none font-semibold tracking-[-0.01em] truncate">{business.name}</span></span>}
        <ChevronsUpDown className="size-4 text-tinta-3 shrink-0" />
      </button>
      {escritorio ? abierto && (
        <div className="absolute z-50 right-0 top-[52px] w-[320px] bg-tarjeta border border-linea rounded-[20px] shadow-flota p-2 animate-aparece"><Opciones onElegir={() => setAbierto(false)} /></div>
      ) : (
        <Sheet open={abierto} onClose={() => setAbierto(false)} title="Cambiar de sede"><div className="-mx-2"><Opciones onElegir={() => setAbierto(false)} /></div></Sheet>
      )}
    </div>
  );
}
