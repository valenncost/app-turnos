"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Hourglass, Lock, X } from "lucide-react";
import { useBusiness } from "@/lib/useBusiness";
import { avisoDePlan } from "@/lib/plan";
import { localDate } from "@/lib/format";
import { cx } from "./ui";

/** Cartel suave arriba del panel: faltan 3 días o menos, pago pendiente, vencido o suspendido */
export function AvisoPlan() {
  const { plan, business } = useBusiness();
  const path = usePathname();
  const [cerrado, setCerrado] = useState(true);
  const a = plan ? avisoDePlan(plan) : null;
  const clave = `aviso-plan:${business?.id}:${localDate()}`;
  useEffect(() => {
    try { setCerrado(localStorage.getItem(clave) === "1"); } catch { setCerrado(false); }
  }, [clave]);
  if (!a || (cerrado && !a.fijo) || path.startsWith("/panel/plan")) return null;
  const I = a.tono === "mal" ? Lock : Hourglass;
  return (
    <div role="status" className={cx("flex flex-wrap items-center gap-x-3 rounded-[16px] border pl-3.5 pr-1.5 py-1.5 min-h-[56px] mb-5 animate-aparece",
      a.tono === "mal" ? "bg-mal-suave border-mal/15 text-mal" : a.tono === "alerta" ? "bg-alerta-suave border-alerta/15 text-alerta" : "bg-hueso-2/70 border-linea text-tinta-2")}>
      <I className="size-[18px] shrink-0" />
      <p className="flex-1 min-w-0 text-[14px] leading-snug font-medium py-1.5 max-sm:pr-2">{a.texto}</p>
      {a.accion && (
        <Link href="/panel/plan/" className={cx("shrink-0 inline-flex items-center justify-center gap-1.5 h-11 px-3.5 rounded-[12px] text-[14px] font-semibold whitespace-nowrap transition-[transform,filter] duration-150 active:scale-[0.97] max-sm:order-last max-sm:w-[calc(100%-6px)] max-sm:mb-1.5 max-sm:mt-0.5 max-sm:-ml-2",
          a.fijo && a.tono === "mal" ? "bg-acento text-tinta hover:brightness-105" : "bg-tarjeta text-tinta border border-linea hover:border-gris")}>
          {a.accion} <ArrowRight className="size-4" />
        </Link>
      )}
      {!a.fijo && (
        <button type="button" aria-label="Cerrar aviso" onClick={() => { setCerrado(true); try { localStorage.setItem(clave, "1"); } catch {} }}
          className="size-11 shrink-0 grid place-items-center rounded-[12px] opacity-70 hover:opacity-100 hover:bg-black/5 transition-[opacity,background-color]"><X className="size-[18px]" /></button>
      )}
    </div>
  );
}
