"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Business } from "@/lib/useBusiness";
import { ICONO } from "@/lib/rubros";
import { Card, Icon3D, IconButton, cx } from "./ui";

const claveCerrada = (id: string) => `pasos:${id}`;
const claveLink = (id: string) => `compartido:${id}`;
/** Se llama al compartir o copiar el link: tilda ese paso de la guía */
export function anotarLinkCompartido(businessId: string) {
  try { localStorage.setItem(claveLink(businessId), "1"); window.dispatchEvent(new Event("pasos:cambio")); } catch {}
}

type Paso = { id: string; t: string; d: string; hecho: boolean; href?: string; onClick?: () => void; accion: string };

/**
 * Guía "Primeros pasos" para negocios nuevos. Cada paso se tilda solo según lo que ya hay cargado
 * (servicios, horarios, logo o portada, link compartido, primer turno) y se puede cerrar.
 */
export function PrimerosPasos({ business: b, servicios, hayTurnos, recien, onCompartir, onTurno }: {
  business: Business; servicios: number;
  /** ya hay turnos a la vista (si no, se pregunta a la base si hubo alguno) */
  hayTurnos: boolean;
  /** acaba de terminar el onboarding */
  recien: boolean; onCompartir: () => void; onTurno: () => void;
}) {
  const [cerrada, setCerrada] = useState(true);
  const [horarios, setHorarios] = useState<boolean | null>(null);
  const [turno, setTurno] = useState<boolean | null>(null);
  const [link, setLink] = useState(false);

  useEffect(() => {
    const leer = () => { try { setCerrada(localStorage.getItem(claveCerrada(b.id)) === "1"); setLink(localStorage.getItem(claveLink(b.id)) === "1"); } catch { setCerrada(false); } };
    leer();
    window.addEventListener("pasos:cambio", leer);
    return () => window.removeEventListener("pasos:cambio", leer);
  }, [b.id]);
  useEffect(() => {
    let vivo = true;
    supabase.from("business_hours").select("id", { count: "exact", head: true }).eq("business_id", b.id).then(({ count }) => { if (vivo) setHorarios((count ?? 0) > 0); });
    return () => { vivo = false; };
  }, [b.id]);
  useEffect(() => {
    if (hayTurnos) { setTurno(true); return; }
    let vivo = true;
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("business_id", b.id).then(({ count }) => { if (vivo) setTurno((count ?? 0) > 0); });
    return () => { vivo = false; };
  }, [b.id, hayTurnos]);

  // solo para negocios nuevos: después de 45 días ya no tiene sentido
  const nuevo = !b.created_at || Date.now() - new Date(b.created_at).getTime() < 45 * 86400000;
  if (cerrada || !nuevo || horarios === null || turno === null) return null;

  const pasos: Paso[] = [
    { id: "servicios", t: "Revisá tus servicios", d: "Precios y duración de lo que ofrecés.", hecho: servicios > 0, href: "/panel/ajustes/#servicios", accion: "Cargar" },
    { id: "horarios", t: "Poné tus horarios", d: "Cuándo te pueden reservar.", hecho: horarios, href: "/panel/ajustes/#horarios", accion: "Cargar" },
    { id: "fotos", t: "Sumá tu logo o una foto", d: "Tu web se ve mucho mejor con tu imagen.", hecho: Boolean(b.logo_url || b.cover_url), href: "/panel/sitio/", accion: "Subir" },
    { id: "link", t: "Compartí tu link", d: "En la bio de Instagram o por WhatsApp.", hecho: link, onClick: onCompartir, accion: "Compartir" },
    { id: "turno", t: "Cargá tu primer turno", d: "O esperá a que llegue la primera reserva.", hecho: turno, onClick: onTurno, accion: "Agendar" },
  ];
  const hechos = pasos.filter((p) => p.hecho).length;
  if (hechos === pasos.length && !recien) return null;
  const cerrar = () => { setCerrada(true); try { localStorage.setItem(claveCerrada(b.id), "1"); localStorage.removeItem(`bienvenida:${b.id}`); } catch {} };
  const todo = hechos === pasos.length;

  return (
    <Card className="relative overflow-hidden animate-sube">
      <IconButton label="Cerrar la guía" onClick={cerrar} className="absolute top-1.5 right-1.5"><X className="size-5" /></IconButton>
      <div className="flex items-center gap-3.5 p-4 pr-14">
        <Icon3D src={todo || recien ? ICONO.fiesta : ICONO.cohete} size={48} className={cx("shrink-0", recien && "animate-pop")} />
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-semibold tracking-[-0.025em] leading-tight">{todo ? "¡Todo listo!" : recien ? "¡Tu agenda ya está activa!" : "Primeros pasos"}</p>
          <p className="text-[13.5px] text-tinta-3 mt-0.5">{todo ? "Ya tenés todo para recibir reservas." : "Te falta poco para dejarla lista."}</p>
        </div>
      </div>
      <div className="px-4 pb-3.5 flex items-center gap-3">
        <div className="h-1.5 flex-1 rounded-full bg-hueso-2" role="progressbar" aria-label="Primeros pasos" aria-valuemin={0} aria-valuemax={pasos.length} aria-valuenow={hechos}>
          <div className="h-full rounded-full bg-acento transition-[width] duration-700 ease-[var(--ease-salida)]" style={{ width: `${(hechos / pasos.length) * 100}%` }} />
        </div>
        <span className="eyebrow num">{hechos} de {pasos.length}</span>
      </div>
      <ul className="border-t border-linea divide-y divide-linea">
        {pasos.map((p) => {
          const fila = cx("w-full flex items-center gap-3 px-4 min-h-[60px] py-2 text-left transition-colors duration-150", !p.hecho && "hover:bg-hueso/60 active:bg-hueso");
          const dentro = (
            <>
              <span className={cx("size-6 rounded-full grid place-items-center shrink-0 transition-colors duration-300", p.hecho ? "bg-acento text-tinta" : "border-[1.5px] border-gris/70")}>
                {p.hecho && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className="flex-1 min-w-0">
                <span className={cx("block text-[15px] font-medium tracking-[-0.01em]", p.hecho && "text-tinta-3 line-through decoration-gris")}>{p.t}</span>
                {!p.hecho && <span className="block text-[13px] text-tinta-3 truncate">{p.d}</span>}
              </span>
              {!p.hecho && <span className="shrink-0 inline-flex items-center gap-0.5 text-[13px] font-semibold text-tinta-2">{p.accion}<ChevronRight className="size-4 text-gris" /></span>}
            </>
          );
          return (
            <li key={p.id}>
              {p.hecho ? <div className={fila}>{dentro}</div>
                : p.href ? <Link href={p.href} className={fila}>{dentro}</Link>
                : <button type="button" onClick={p.onClick} className={fila}>{dentro}</button>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
