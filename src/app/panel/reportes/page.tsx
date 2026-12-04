"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { loadCatalog, loadPayments, loadProductSales, vigentes, type Payment, type ProductSale, type Professional } from "@/lib/data";
import { addDays, dayShort, localDate, money, plural, timeOf } from "@/lib/format";
import { instantes, rangoDe, rangoTexto, type Rango } from "@/lib/periodos";
import { ICONO } from "@/lib/rubros";
import { Button, Card, Empty, Icon3D, Money, PageHeader, Select, SkeletonRows, cx } from "@/components/ui";
import { METODO, marcaDe } from "@/components/caja";
import { NavReportes } from "@/components/graficos";
import { ElegirPeriodo } from "@/components/periodo";

const PERIODOS = ["hoy", "semana", "mes", "rango"] as const;
type Venta = {
  id: string; at: string; tipo: "servicio" | "producto"; concepto: string; cliente: string | null; proId: string | null;
  metodo: string; monto: number; efectivo: number; transferencia: number;
};

/** Cada cobro se abre en sus ventas: la parte del servicio y cada producto (el efectivo y la transferencia se reparten en proporción) */
function aVentas(pagos: Payment[], ventas: ProductSale[]): Venta[] {
  const out: Venta[] = [];
  for (const p of vigentes(pagos)) {
    const total = Number(p.amount) || 0;
    if (total <= 0) continue;
    const prods = ventas.filter((v) => v.payment_id === p.id);
    const deProductos = prods.reduce((s, v) => s + Number(v.amount), 0);
    const parte = (monto: number) => ({ monto, efectivo: (monto * Number(p.cash_amount)) / total, transferencia: (monto * Number(p.transfer_amount)) / total });
    const servicio = total - deProductos;
    if (servicio > 0.5) {
      out.push({ id: p.id, at: p.created_at, tipo: "servicio", concepto: p.appointments?.service_name ?? (prods.length ? "Servicio" : p.concept ?? "Cobro"), cliente: p.clients?.name ?? null,
        proId: p.appointments?.professional_id ?? p.professional_id ?? null, metodo: p.method, ...parte(servicio) });
    }
    for (const v of prods) {
      out.push({ id: v.id, at: p.created_at, tipo: "producto", concepto: `${v.name}${v.quantity > 1 ? ` ×${v.quantity}` : ""}`, cliente: p.clients?.name ?? null, proId: v.professional_id, metodo: p.method, ...parte(Number(v.amount)) });
    }
  }
  return out;
}

export default function Reportes() {
  const { business, gestor } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]>("semana");
  const [propio, setPropio] = useState<Rango>({ desde: addDays(hoy, -13), hasta: hoy });
  const [tipo, setTipo] = useState("todo");
  const [metodo, setMetodo] = useState("todos");
  const [quien, setQuien] = useState("todos");
  const [datos, setDatos] = useState<{ ventas: Venta[]; pros: Professional[] } | null>(null);
  const [bajando, setBajando] = useState(false);
  const rango = useMemo(() => rangoDe(periodo, propio, hoy), [periodo, propio, hoy]);

  const load = useCallback(async () => {
    const { from, to } = instantes(rango);
    const [pagos, ventas, cat] = await Promise.all([loadPayments(b.id, from, to), loadProductSales(b.id, from, to), loadCatalog(b.id, true)]);
    setDatos({ ventas: aVentas(pagos, ventas), pros: cat.professionals });
  }, [b.id, rango]);
  useEffect(() => { if (gestor) { setDatos(null); load(); } }, [load, gestor]);

  const nombre = useCallback((id: string | null) => (id ? datos?.pros.find((p) => p.id === id)?.name ?? "–" : "El local"), [datos]);
  const filas = useMemo(() => (datos?.ventas ?? []).filter((v) =>
    (tipo === "todo" || v.tipo === tipo) && (metodo === "todos" || v.metodo === metodo) && (quien === "todos" || (quien === "local" ? !v.proId : v.proId === quien))), [datos, tipo, metodo, quien]);
  const t = useMemo(() => ({
    total: filas.reduce((s, v) => s + v.monto, 0), efectivo: filas.reduce((s, v) => s + v.efectivo, 0), transferencia: filas.reduce((s, v) => s + v.transferencia, 0),
    servicios: filas.filter((v) => v.tipo === "servicio").reduce((s, v) => s + v.monto, 0), productos: filas.filter((v) => v.tipo === "producto").reduce((s, v) => s + v.monto, 0),
  }), [filas]);

  if (!gestor) return <Card className="max-w-[680px]"><Empty img={ICONO.candado} title="Los reportes son del dueño" text="Tus números están en Caja y en Comisiones." /></Card>;

  const filtros = [tipo !== "todo" && (tipo === "servicio" ? "Solo servicios" : "Solo productos"), metodo !== "todos" && METODO[metodo], quien !== "todos" && nombre(quien === "local" ? null : quien)].filter(Boolean) as string[];
  async function exportar() {
    setBajando(true);
    try {
      const { pdfVentas } = await import("@/lib/pdf");
      await pdfVentas({
        marca: marcaDe(b), periodo: rangoTexto(rango), filtros, ...t,
        filas: [...filas].reverse().map((v) => ({ fecha: dayShort(v.at), hora: timeOf(v.at), concepto: v.concepto, cliente: v.cliente ?? "–", quien: nombre(v.proId), tipo: v.tipo === "servicio" ? "Servicio" : "Producto", metodo: METODO[v.metodo] ?? v.metodo, monto: v.monto })),
      });
    } catch (e) { toast.error(errorMsg(e)); } finally { setBajando(false); }
  }
  const conVentas = datos?.pros.filter((p) => !p.archived_at || datos.ventas.some((v) => v.proId === p.id)) ?? [];

  return (
    <div className="space-y-5 max-w-[1040px]">
      <PageHeader eyebrow="Reportes" title="Tus ventas">
        <Button variant="secundario" loading={bajando} disabled={!filas.length} onClick={exportar}><FileDown className="size-4" /> <span className="max-sm:hidden">Exportar</span> PDF</Button>
      </PageHeader>
      <NavReportes activa="reportes" />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-3 items-start">
        <ElegirPeriodo opciones={PERIODOS} value={periodo} onChange={setPeriodo} rango={propio} onRango={setPropio} />
        <div className="grid grid-cols-3 gap-2.5">
          <Select aria-label="Qué se vendió" className="!h-12 !pl-3 !pr-8 text-[14px] bg-[right_10px_center]" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="todo">Todo</option><option value="servicio">Servicios</option><option value="producto">Productos</option>
          </Select>
          <Select aria-label="Forma de pago" className="!h-12 !pl-3 !pr-8 text-[14px] bg-[right_10px_center]" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
            <option value="todos">Pagos</option><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="mixto">Mixto</option>
          </Select>
          <Select aria-label="Quién atendió o vendió" className="!h-12 !pl-3 !pr-8 text-[14px] bg-[right_10px_center]" value={quien} onChange={(e) => setQuien(e.target.value)}>
            <option value="todos">Equipo</option>
            {conVentas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="local">El local</option>
          </Select>
        </div>
      </div>

      <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden" aria-label="Totales">
        <Icon3D src={ICONO.barras} size={76} className="absolute -top-1 right-2 rotate-6 animate-flota" />
        <p className="text-[13px] text-white/60 num">Vendido · {rangoTexto(rango)}{filtros.length ? ` · ${filtros.join(" · ")}` : ""}</p>
        <Money value={t.total} className="block text-[48px] mt-2" />
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-5 pt-4 border-t border-white/10 max-w-[720px]">
          {[{ l: "Efectivo", v: t.efectivo }, { l: "Transferencia", v: t.transferencia }, { l: "Servicios", v: t.servicios }, { l: "Productos", v: t.productos }].map((x) => (
            <div key={x.l}><dt className="text-[12px] text-white/60">{x.l}</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(x.v)}</dd></div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="subtitulo mb-3">Detalle{datos && filas.length > 0 && <span className="text-tinta-3 font-medium num"> · {plural(filas.length, "venta", "ventas")}</span>}</h2>
        {datos === null ? <SkeletonRows n={4} /> : filas.length === 0 ? (
          <Card><Empty img={ICONO.recibo} title="No hay ventas con esos filtros" text="Probá con otro período o sacá algún filtro." /></Card>
        ) : (
          <Card className="overflow-hidden animate-aparece">
            <table className="w-full text-left">
              <thead className="max-md:hidden">
                <tr className="text-[12px] text-tinta-3 border-b border-linea bg-hueso/50">
                  {["Fecha", "Concepto", "Cliente", "Atendió / vendió", "Pago"].map((h) => <th key={h} className="font-medium px-4 h-10">{h}</th>)}
                  <th className="font-medium px-4 h-10 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {filas.map((v) => (
                  <tr key={v.id} className="max-md:flex max-md:items-center max-md:gap-3 max-md:px-4 max-md:min-h-[68px] max-md:py-2.5 md:h-[52px] text-[14.5px]">
                    <td className="md:px-4 num text-tinta-3 whitespace-nowrap max-md:hidden">{dayShort(v.at)} · {timeOf(v.at)}</td>
                    <td className="md:px-4 max-md:flex-1 max-md:min-w-0">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className={cx("shrink-0 size-2 rounded-full", v.tipo === "producto" ? "border-[1.5px] border-tinta" : "bg-tinta")} title={v.tipo === "producto" ? "Producto" : "Servicio"} />
                        <span className="font-medium truncate">{v.concepto}</span>
                      </span>
                      <span className="md:hidden block text-[12.5px] text-tinta-3 truncate num pl-4">{dayShort(v.at)} {timeOf(v.at)} · {nombre(v.proId)}{v.cliente ? ` · ${v.cliente}` : ""}</span>
                    </td>
                    <td className="md:px-4 max-md:hidden truncate max-w-[180px] text-tinta-2">{v.cliente ?? "–"}</td>
                    <td className="md:px-4 max-md:hidden truncate max-w-[160px] text-tinta-2">{nombre(v.proId)}</td>
                    <td className="md:px-4 max-md:hidden text-tinta-2">{METODO[v.metodo] ?? v.metodo}</td>
                    <td className="md:px-4 text-right whitespace-nowrap"><span className="num font-semibold tracking-[-0.01em]">{money(v.monto)}</span><span className="md:hidden block text-[12px] text-tinta-3">{METODO[v.metodo] ?? v.metodo}</span></td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="max-md:hidden">
                <tr className="border-t border-linea bg-hueso/50 h-12 text-[14.5px] font-semibold"><td className="px-4" colSpan={5}>Total</td><td className="px-4 text-right num">{money(t.total)}</td></tr>
              </tfoot>
            </table>
          </Card>
        )}
        {datos && filas.length > 0 && <p className="text-[12.5px] text-tinta-3 mt-2.5 px-1 flex items-center gap-3"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-tinta" />Servicio</span><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full border-[1.5px] border-tinta" />Producto</span><span>Los cobros anulados no figuran.</span></p>}
      </section>
    </div>
  );
}
