"use client";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { ROL, useBusiness } from "@/lib/useBusiness";
import { ICONO, rubroIcon } from "@/lib/rubros";
import { Card, Icon3D, Img, PageHeader } from "@/components/ui";
import { Campana } from "@/components/avisos";
import { SelectorSede } from "@/components/sedes";

type Item = { href: string; icon: string; t: string; d: string };
const NEGOCIO: Item[] = [
  { href: "/panel/productos/", icon: ICONO.paquete, t: "Productos", d: "Catálogo, precios y stock" },
  { href: "/panel/sueldos/", icon: ICONO.moneda, t: "Sueldos", d: "Comisiones, adelantos y pagos" },
  { href: "/panel/reportes/", icon: ICONO.barras, t: "Reportes y analíticas", d: "Ventas, PDF y cómo viene el negocio" },
  { href: "/panel/fidelizacion/", icon: ICONO.regalo, t: "Tarjeta de sellos", d: "Premiá a los que vuelven" },
];
const AJUSTES: Item[] = [
  { href: "/panel/sitio/", icon: ICONO.celular, t: "Mi sitio", d: "Logo, fotos, colores y secciones" },
  { href: "/panel/ajustes/", icon: ICONO.ajustes, t: "Ajustes", d: "Servicios, equipo, horarios y reglas" },
];
const PRO: Item[] = [{ href: "/panel/sueldos/", icon: ICONO.moneda, t: "Mis comisiones", d: "Lo que llevás ganado y lo que ya te pagaron" }];
const CUENTA: Item = { href: "/panel/cuenta/", icon: ICONO.persona, t: "Mi cuenta", d: "Tus datos, tu plan y modo oscuro" };
const SEDES: Item = { href: "/panel/sedes/", icon: ICONO.tienda, t: "Sedes", d: "Todos tus locales, con su resumen" };
const AYUDA: Item = { href: "/ayuda/", icon: ICONO.lupa, t: "Ayuda", d: "Preguntas frecuentes" };

function Grupo({ titulo, items }: { titulo?: string; items: Item[] }) {
  return (
    <section>
      {titulo && <h2 className="eyebrow mb-2.5 px-1">{titulo}</h2>}
      <Card className="divide-y divide-linea overflow-hidden">
        {items.map((x) => (
          <Link key={x.href} href={x.href} className="flex items-center gap-3.5 px-4 min-h-[72px] py-3 transition-colors duration-150 hover:bg-hueso/60 active:bg-hueso">
            <span className="size-11 rounded-[14px] bg-hueso grid place-items-center shrink-0"><Icon3D src={x.icon} size={28} className="!drop-shadow-none" /></span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold tracking-[-0.01em]">{x.t}</span>
              <span className="block text-[13px] text-tinta-3 truncate">{x.d}</span>
            </span>
            <ChevronRight className="size-5 text-gris shrink-0" />
          </Link>
        ))}
      </Card>
    </section>
  );
}

/** En el celu, todo lo que no entra en la barra de abajo */
export default function Mas() {
  const { business, gestor, rol, user, sedes } = useBusiness();
  const b = business!;
  return (
    <div className="space-y-6 max-w-[680px]">
      <PageHeader eyebrow={ROL[rol].nombre} title="Más"><span className="lg:hidden flex gap-2"><Campana /><SelectorSede compacto /></span></PageHeader>
      <a href={`/r/${b.slug}`} target="_blank" rel="noreferrer" className="tarjeta-tinta rounded-[var(--radius-card)] flex items-center gap-4 p-4 transition-transform duration-150 active:scale-[0.98]">
        <span className="size-14 rounded-2xl bg-white/10 grid place-items-center shrink-0 overflow-hidden">
          {b.logo_url ? <Img src={b.logo_url} className="size-full object-cover" /> : <Icon3D src={rubroIcon(b.rubro)} size={38} />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-semibold tracking-[-0.01em] truncate">{b.name}</span>
          <span className="block text-[13px] text-white/60 truncate">{user?.email}</span>
        </span>
        <span className="h-11 px-3.5 rounded-[var(--radius-boton)] bg-white/10 text-[14px] font-semibold inline-flex items-center gap-1 shrink-0">Ver web <ArrowUpRight className="size-4" /></span>
      </a>
      {gestor
        ? <><Grupo titulo="Tu negocio" items={[...NEGOCIO, ...(rol === "dueno" || sedes.length > 1 ? [SEDES] : [])]} /><Grupo titulo="Configuración" items={[...AJUSTES, CUENTA, AYUDA]} /></>
        : <Grupo items={[...PRO, ...(sedes.length > 1 ? [SEDES] : []), CUENTA, AYUDA]} />}
    </div>
  );
}
