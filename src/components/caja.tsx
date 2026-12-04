"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, Check, FileDown, History, Lock } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness, type Business } from "@/lib/useBusiness";
import { loadClosings, loadExpenses, loadPayments, vigentes, type Closing, type Expense, type Payment, type Product } from "@/lib/data";
import { addDays, dayLong, dayRange, dayShort, localDate, money, timeOf, toISO } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import type { Marca } from "@/lib/pdf";
import { Aviso, Button, Card, Empty, Field, Icon3D, Img, Input, MoneyInput, Sheet, Skeleton, Stepper, Textarea, cx, useLast } from "./ui";

export const METODO: Record<string, string> = { efectivo: "Efectivo", transferencia: "Transferencia", mixto: "Mixto" };
export const marcaDe = (b: Business): Marca => ({ nombre: b.name, color: b.brand_color, logo: b.logo_url, direccion: b.address });
const fechaLarga = (d: string) => { const t = dayLong(toISO(d, "12:00")); return t[0].toUpperCase() + t.slice(1); };

/* ---------- Elegir productos para vender ---------- */
export type Carrito = Record<string, number>;
export const totalCarrito = (productos: Product[], c: Carrito) => productos.reduce((s, p) => s + Number(p.price) * (c[p.id] ?? 0), 0);
export const itemsCarrito = (c: Carrito) => Object.entries(c).filter(([, q]) => q > 0).map(([product_id, quantity]) => ({ product_id, quantity }));

export function ProductoFoto({ p, size = 44 }: { p: Pick<Product, "photo_url" | "name">; size?: number }) {
  return p.photo_url
    ? <Img src={p.photo_url} alt="" className="rounded-[12px] object-cover shrink-0 bg-hueso-2" style={{ width: size, height: size }} />
    : <span className="rounded-[12px] bg-hueso grid place-items-center shrink-0" style={{ width: size, height: size }}><Icon3D src={ICONO.paquete} size={Math.round(size * 0.6)} className="!drop-shadow-none" /></span>;
}

export function ElegirProductos({ productos, value, onChange }: { productos: Product[]; value: Carrito; onChange: (c: Carrito) => void }) {
  const lista = productos.filter((p) => p.active);
  if (!lista.length) return <p className="text-[14px] text-tinta-3">Todavía no cargaste productos.</p>;
  return (
    <ul className="bg-tarjeta border border-linea rounded-[var(--radius-card)] divide-y divide-linea overflow-hidden">
      {lista.map((p) => {
        const q = value[p.id] ?? 0, sin = p.stock <= 0;
        return (
          <li key={p.id} className={cx("flex items-center gap-3 pl-3 pr-2 min-h-[64px] py-2", sin && "opacity-50")}>
            <ProductoFoto p={p} size={40} />
            <span className="flex-1 min-w-0">
              <span className="block font-medium truncate">{p.name}</span>
              <span className="block text-[13px] text-tinta-3 num">{money(p.price)} · {sin ? "sin stock" : p.stock === 1 ? "queda 1" : `quedan ${p.stock}`}</span>
            </span>
            <Stepper chico label={p.name} value={q} max={p.stock} onChange={(n) => onChange({ ...value, [p.id]: n })} />
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Detalle de un cobro + anular ---------- */
export function CobroSheet({ pago, onClose, puedeAnular, onSaved }: { pago: Payment | null; onClose: () => void; puedeAnular: boolean; onSaved: () => void }) {
  const p = useLast(pago);
  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (pago) { setAnulando(false); setMotivo(""); } }, [pago]);
  if (!p) return null;
  const anulado = !!p.voided_at;

  async function anular() {
    setSaving(true);
    const { error } = await supabase.rpc("void_payment", { p_id: p!.id, p_reason: motivo.trim() });
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success("Cobro anulado", { description: p!.appointment_id ? "El turno volvió a Por cobrar." : undefined });
    onSaved(); onClose();
  }

  return (
    <Sheet open={!!pago} onClose={onClose} title={anulado ? "Cobro anulado" : "Cobro"}
      footer={anulado || !puedeAnular ? undefined : anulando ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secundario" onClick={() => setAnulando(false)}>Volver</Button>
          <Button variant="peligro" loading={saving} disabled={motivo.trim().length < 3} onClick={anular}>Anular cobro</Button>
        </div>
      ) : <Button variant="fantasma" className="w-full text-mal" onClick={() => setAnulando(true)}><Ban className="size-4" /> Anular este cobro</Button>}>
      <div className="space-y-4">
        <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-5">
          <p className="text-[13px] text-tinta-3 first-letter:uppercase num">{dayLong(p.created_at)} · {timeOf(p.created_at)}</p>
          <p className={cx("num text-[40px] font-semibold tracking-[-0.04em] leading-none mt-2", anulado && "line-through decoration-2 text-tinta-3")}>{money(p.amount)}</p>
          <dl className="mt-4 pt-4 border-t border-linea grid grid-cols-2 gap-y-3 gap-x-4 text-[15px]">
            <div className="col-span-2"><dt className="text-tinta-3 text-[12px]">Concepto</dt><dd className="font-medium">{p.concept ?? "Cobro"}</dd></div>
            <div><dt className="text-tinta-3 text-[12px]">Cliente</dt><dd className="font-medium truncate">{p.clients?.name ?? "Sin datos"}</dd></div>
            <div><dt className="text-tinta-3 text-[12px]">Forma de pago</dt><dd className="font-medium">{METODO[p.method] ?? p.method}</dd></div>
            {p.method === "mixto" && <>
              <div><dt className="text-tinta-3 text-[12px]">Efectivo</dt><dd className="num font-medium">{money(p.cash_amount)}</dd></div>
              <div><dt className="text-tinta-3 text-[12px]">Transferencia</dt><dd className="num font-medium">{money(p.transfer_amount)}</dd></div>
            </>}
          </dl>
        </div>
        {anulado && <Aviso tono="mal"><span className="font-semibold">Anulado el {dayShort(p.voided_at!)} a las {timeOf(p.voided_at!)}.</span> Motivo: {p.void_reason}. No cuenta en la caja ni en los reportes.</Aviso>}
        {anulando && (
          <div className="space-y-3 animate-aparece">
            <Field label="¿Por qué lo anulás?" hint="Queda guardado junto con tu usuario. El cobro no se borra: se tacha y deja de sumar.">
              <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Cobré de más, era de otro cliente…" maxLength={120} autoFocus />
            </Field>
            {p.appointment_id && <Aviso>El turno vuelve a “Por cobrar” para que lo cobres bien. Si tenía productos, vuelven al stock.</Aviso>}
          </div>
        )}
        {!anulado && !puedeAnular && <p className="text-[13px] text-tinta-3">Para anular un cobro, pedíselo al dueño o a un encargado.</p>}
      </div>
    </Sheet>
  );
}

/* ---------- Cierre de caja ---------- */
type DatosDia = { pagos: Payment[]; gastos: Expense[] };
const sumar = (d: DatosDia) => {
  const v = vigentes(d.pagos);
  const ef = (g: Expense) => (g.method ?? "efectivo") === "efectivo";
  return {
    efectivo: v.reduce((s, p) => s + Number(p.cash_amount), 0),
    transferencias: v.reduce((s, p) => s + Number(p.transfer_amount), 0),
    gastosEfectivo: d.gastos.filter(ef).reduce((s, g) => s + Number(g.amount), 0),
    gastosTransferencia: d.gastos.filter((g) => !ef(g)).reduce((s, g) => s + Number(g.amount), 0),
    cobros: v.length, anulados: d.pagos.length - v.length,
  };
};
async function datosDelDia(businessId: string, dia: string): Promise<DatosDia> {
  const r = dayRange(dia);
  const [pagos, gastos] = await Promise.all([loadPayments(businessId, r.from, r.to), loadExpenses(businessId, dia, dia)]);
  return { pagos, gastos };
}

/** Arma y baja el PDF de un cierre guardado */
export async function bajarCierre(b: Business, c: Closing, quien?: string | null) {
  const d = await datosDelDia(b.id, c.day);
  const { pdfCierre } = await import("@/lib/pdf");
  await pdfCierre({
    marca: marcaDe(b), dia: fechaLarga(c.day), cerradoA: `${dayShort(c.closed_at)} a las ${timeOf(c.closed_at)}`, cerradoPor: quien,
    inicial: Number(c.opening_cash), efectivo: Number(c.cash_in), transferencias: Number(c.transfer_in), gastosEfectivo: Number(c.cash_out), gastosTransferencia: Number(c.transfer_out),
    esperado: Number(c.cash_expected), contado: Number(c.cash_counted), diferencia: Number(c.difference), nota: c.note,
    movimientos: vigentes(d.pagos).slice().reverse().map((p) => ({ hora: timeOf(p.created_at), concepto: [p.clients?.name, p.concept].filter(Boolean).join(" · ") || "Cobro", metodo: METODO[p.method] ?? p.method, monto: Number(p.amount) })),
    gastos: d.gastos.slice().reverse().map((g) => ({ hora: timeOf(g.created_at), concepto: g.concept, metodo: METODO[g.method ?? "efectivo"], monto: Number(g.amount) })),
    archivo: `cierre-${c.day}.pdf`,
  });
}

function Renglon({ l, v, fuerte, apagado }: { l: string; v: string; fuerte?: boolean; apagado?: boolean }) {
  return (
    <div className={cx("flex items-baseline justify-between gap-4 min-h-[44px] py-2.5", fuerte && "font-semibold")}>
      <dt className={cx("text-[15px]", !fuerte && "text-tinta-2")}>{l}</dt>
      <dd className={cx("num text-[16px] tracking-[-0.01em]", apagado && "text-tinta-3")}>{v}</dd>
    </div>
  );
}
export function Diferencia({ n, className }: { n: number; className?: string }) {
  const t = n === 0 ? "bg-ok-suave text-ok" : n > 0 ? "bg-alerta-suave text-alerta" : "bg-mal-suave text-mal";
  return <span className={cx("inline-flex items-center gap-1 h-[26px] px-2.5 rounded-full text-[12px] font-semibold num whitespace-nowrap", t, className)}>{n === 0 ? <><Check className="size-3.5" strokeWidth={3} /> Cierra justo</> : n > 0 ? `Sobran ${money(n)}` : `Faltan ${money(-n)}`}</span>;
}

/** "Cerrar el día": efectivo esperado contra lo que hay en la caja. Si el día ya se cerró, muestra el cierre guardado. */
export function CierreSheet({ open, onClose, dia, onSaved }: { open: boolean; onClose: () => void; dia: string; onSaved: () => void }) {
  const { business, user } = useBusiness();
  const b = business!;
  const [datos, setDatos] = useState<DatosDia | null>(null);
  const [guardado, setGuardado] = useState<Closing | null>(null);
  const [editar, setEditar] = useState(false);
  const [inicial, setInicial] = useState(0);
  const [contado, setContado] = useState<number | null>(null);
  const [nota, setNota] = useState("");
  const [saving, setSaving] = useState(false);
  const [bajando, setBajando] = useState(false);

  const cargar = useCallback(async () => {
    const [d, cs] = await Promise.all([datosDelDia(b.id, dia), loadClosings(b.id, 8)]);
    const hoy = cs.find((c) => c.day === dia) ?? null;
    const previo = cs.find((c) => c.day < dia);
    setDatos(d); setGuardado(hoy); setEditar(!hoy);
    setInicial(Number(hoy?.opening_cash ?? previo?.opening_cash ?? 0)); setContado(hoy ? Number(hoy.cash_counted) : null); setNota(hoy?.note ?? "");
  }, [b.id, dia]);
  useEffect(() => { if (open) { setDatos(null); cargar(); } }, [open, cargar]);

  const t = useMemo(() => (datos ? sumar(datos) : null), [datos]);
  const esperado = t ? inicial + t.efectivo - t.gastosEfectivo : 0;
  const dif = contado === null ? null : contado - esperado;
  const despues = guardado && datos ? [...datos.pagos, ...datos.gastos].filter((x) => x.created_at > guardado.closed_at).length : 0;

  async function guardar() {
    if (!t || contado === null) return;
    setSaving(true);
    const fila = {
      business_id: b.id, day: dia, opening_cash: inicial, cash_in: t.efectivo, transfer_in: t.transferencias, cash_out: t.gastosEfectivo, transfer_out: t.gastosTransferencia,
      cash_counted: contado, note: nota.trim() || null, detail: { cobros: t.cobros, anulados: t.anulados }, closed_at: new Date().toISOString(), closed_by: user?.id ?? null,
    };
    const { data, error } = await supabase.from("cash_closings").upsert(fila, { onConflict: "business_id,day" }).select("*").single();
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    setGuardado(data as Closing); setEditar(false);
    toast.success("Día cerrado"); onSaved();
  }
  async function pdf() {
    if (!guardado) return;
    setBajando(true);
    try { await bajarCierre(b, guardado, user?.email); } catch (e) { toast.error(errorMsg(e)); } finally { setBajando(false); }
  }

  const titulo = dia === localDate() ? "Cerrar el día" : `Cierre del ${dayShort(toISO(dia, "12:00"))}`;
  return (
    <Sheet open={open} onClose={onClose} title={guardado && !editar ? "Día cerrado" : titulo}
      footer={!t ? undefined : guardado && !editar ? (
        <>
          <Button size="lg" className="w-full" loading={bajando} onClick={pdf}><FileDown className="size-[18px]" /> Descargar PDF</Button>
          <Button variant="fantasma" className="w-full" onClick={() => setEditar(true)}>Volver a contar</Button>
        </>
      ) : (
        <Button size="lg" variant="acento" className="w-full" loading={saving} disabled={contado === null} onClick={guardar}>
          <Lock className="size-[18px]" /> {contado === null ? "Cargá cuánto hay en la caja" : guardado ? "Guardar el cierre de nuevo" : "Cerrar el día"}
        </Button>
      )}>
      {!t ? (
        <div className="space-y-3" aria-busy="true"><Skeleton className="h-[120px] !rounded-[22px]" /><Skeleton className="h-[220px] !rounded-[22px]" /></div>
      ) : guardado && !editar ? (
        <div className="space-y-4 animate-aparece">
          <div className="tarjeta-tinta rounded-[var(--radius-card)] p-5">
            <p className="text-[13px] text-white/60 first-letter:uppercase">{fechaLarga(dia)}</p>
            <p className="num text-[44px] font-semibold tracking-[-0.04em] leading-none mt-2"><span className="text-[0.55em] font-medium opacity-60 mr-[0.12em] align-[0.42em]">$</span>{Number(guardado.cash_counted).toLocaleString("es-AR")}</p>
            <div className="flex items-center justify-between gap-3 mt-3">
              <p className="text-[13px] text-white/60">en la caja · cerrado {timeOf(guardado.closed_at)}</p>
              <Diferencia n={Number(guardado.difference)} />
            </div>
          </div>
          {despues > 0 && <Aviso tono="alerta">Hubo {despues === 1 ? "un movimiento" : `${despues} movimientos`} después del cierre. Volvé a contar para que quede al día.</Aviso>}
          <dl className="bg-tarjeta border border-linea rounded-[var(--radius-card)] px-4 divide-y divide-linea">
            <Renglon l="Arrancaste con" v={money(guardado.opening_cash)} />
            <Renglon l="Cobrado en efectivo" v={`+${money(guardado.cash_in)}`} />
            <Renglon l="Gastos en efectivo" v={`−${money(guardado.cash_out)}`} />
            <Renglon l="Efectivo esperado" v={money(guardado.cash_expected)} fuerte />
            <Renglon l="Transferencias" v={money(guardado.transfer_in)} apagado />
          </dl>
          {guardado.note && <p className="text-[14px] text-tinta-2 p-3.5 rounded-[12px] bg-hueso-2/70">“{guardado.note}”</p>}
        </div>
      ) : (
        <div className="space-y-5">
          <dl className="bg-tarjeta border border-linea rounded-[var(--radius-card)] px-4 divide-y divide-linea">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[15px] text-tinta-2">Arrancaste con<span className="block text-[12px] text-tinta-3">El cambio que había en la caja</span></dt>
              <dd className="w-[132px]"><MoneyInput value={inicial} onChange={setInicial} aria-label="Cambio con el que arrancó la caja" className="!h-11 text-right" /></dd>
            </div>
            <Renglon l={`Cobrado en efectivo`} v={`+${money(t.efectivo)}`} />
            <Renglon l="Gastos en efectivo" v={`−${money(t.gastosEfectivo)}`} />
            <Renglon l="Efectivo esperado" v={money(esperado)} fuerte />
          </dl>
          <label className="block text-center">
            <span className="eyebrow block mb-1">Contá la caja: ¿cuánto hay?</span>
            <MoneyInput value={contado ?? 0} onChange={setContado} autoComplete="off" aria-label="Efectivo contado"
              className="!h-[68px] !text-[44px] font-semibold tracking-[-0.04em] text-center !bg-transparent !border-0 !shadow-none !px-0 caret-acento" />
            <span className="flex justify-center min-h-[26px]">{dif !== null && <Diferencia n={dif} className="animate-aparece" />}</span>
          </label>
          <dl className="grid grid-cols-2 gap-3">
            <div className="bg-tarjeta border border-linea rounded-[16px] p-3.5"><dt className="text-[12px] text-tinta-3">Transferencias</dt><dd className="num text-[18px] font-semibold tracking-[-0.02em] mt-0.5">{money(t.transferencias)}</dd></div>
            <div className="bg-tarjeta border border-linea rounded-[16px] p-3.5"><dt className="text-[12px] text-tinta-3">Vendido en el día</dt><dd className="num text-[18px] font-semibold tracking-[-0.02em] mt-0.5">{money(t.efectivo + t.transferencias)}</dd></div>
          </dl>
          <Field label="Nota (opcional)"><Textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Faltó cambio, se retiró plata para el banco…" maxLength={300} /></Field>
          <p className="text-[13px] text-tinta-3 num">{t.cobros === 1 ? "1 cobro" : `${t.cobros} cobros`}{t.anulados ? ` · ${t.anulados} ${t.anulados === 1 ? "anulado" : "anulados"} (no ${t.anulados === 1 ? "cuenta" : "cuentan"})` : ""}{t.gastosTransferencia ? ` · gastos por transferencia ${money(t.gastosTransferencia)}` : ""}</p>
        </div>
      )}
    </Sheet>
  );
}

/** Cierres anteriores, con su PDF */
export function CierresSheet({ open, onClose, onAbrir }: { open: boolean; onClose: () => void; onAbrir: (dia: string) => void }) {
  const { business, user } = useBusiness();
  const b = business!;
  const [lista, setLista] = useState<Closing[] | null>(null);
  const [bajando, setBajando] = useState<string | null>(null);
  useEffect(() => { if (open) { setLista(null); loadClosings(b.id, 60).then(setLista); } }, [open, b.id]);
  const hoy = localDate();
  async function pdf(c: Closing) {
    setBajando(c.id);
    try { await bajarCierre(b, c, user?.email); } catch (e) { toast.error(errorMsg(e)); } finally { setBajando(null); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Cierres de caja">
      {lista === null ? <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[68px] !rounded-[16px]" />)}</div>
        : lista.length === 0 ? <Empty img={ICONO.candado} title="Todavía no cerraste ningún día" text="Cuando cierres la caja, el resumen queda guardado acá con su PDF." />
        : (
          <Card className="divide-y divide-linea overflow-hidden">
            {lista.map((c) => (
              <div key={c.id} className="flex items-center gap-2 pl-4 pr-2 min-h-[68px]">
                <button type="button" onClick={() => onAbrir(c.day)} className="flex-1 min-w-0 flex items-center gap-3 text-left py-2.5 min-h-[60px]">
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium first-letter:uppercase truncate">{c.day === hoy ? "Hoy" : c.day === addDays(hoy, -1) ? "Ayer" : dayLong(toISO(c.day, "12:00"))}</span>
                    <span className="block text-[13px] text-tinta-3 num truncate">Contado {money(c.cash_counted)} · transf. {money(c.transfer_in)}</span>
                  </span>
                  <Diferencia n={Number(c.difference)} />
                </button>
                <Button variant="fantasma" size="sm" className="!px-0 w-11 shrink-0" aria-label={`Descargar PDF del ${dayShort(toISO(c.day, "12:00"))}`} loading={bajando === c.id} onClick={() => pdf(c)}><FileDown className="size-[18px]" /></Button>
              </div>
            ))}
          </Card>
        )}
    </Sheet>
  );
}

/** Tarjeta de la caja de hoy: abre el cierre, o muestra cómo quedó */
export function CierreDeHoy({ dia, version, onCerrar, onHistorial }: { dia: string; version: number; onCerrar: () => void; onHistorial: () => void }) {
  const { business } = useBusiness();
  const [c, setC] = useState<Closing | null | undefined>(undefined);
  useEffect(() => {
    supabase.from("cash_closings").select("*").eq("business_id", business!.id).eq("day", dia).maybeSingle().then(({ data }) => setC((data as Closing | null) ?? null));
  }, [business, dia, version]);
  return (
    <Card className="flex items-center gap-1 pl-4 pr-2 min-h-[68px]">
      <button type="button" onClick={onCerrar} className="flex-1 min-w-0 flex items-center gap-3 text-left py-2.5 min-h-[60px]">
        <span className="size-10 rounded-[12px] bg-hueso grid place-items-center shrink-0"><Icon3D src={ICONO.candado} size={24} className="!drop-shadow-none" /></span>
        <span className="flex-1 min-w-0">
          <span className="block font-semibold tracking-[-0.01em]">{c ? "Día cerrado" : "Cerrar el día"}</span>
          <span className="block text-[13px] text-tinta-3 truncate num">{c ? `Contaste ${money(c.cash_counted)} a las ${timeOf(c.closed_at)}` : "Contá la caja y guardá el resumen"}</span>
        </span>
        {c && <Diferencia n={Number(c.difference)} className="max-sm:hidden" />}
      </button>
      <Button variant="fantasma" size="sm" className="!px-0 w-11 shrink-0" aria-label="Cierres anteriores" title="Cierres anteriores" onClick={onHistorial}><History className="size-[18px]" /></Button>
    </Card>
  );
}
