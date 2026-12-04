"use client";
import { useCallback, useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useBusiness } from "@/lib/useBusiness";
import { useLive } from "@/lib/useLive";
import { loadExpenses, loadPayments, loadPorCobrar, vigentes, type Appointment, type Expense, type Payment } from "@/lib/data";
import { addDays, dayRange, localDate, money, timeOf, dayShort, dayLong, plural, toISO } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Avatar, Button, Card, Empty, Icon3D, Money, PageHeader, Segmented, SkeletonRows, cx } from "@/components/ui";
import { CobrarSheet, ExpenseSheet, categoria } from "@/components/sheets";
import { CierreDeHoy, CierreSheet, CierresSheet, CobroSheet, METODO } from "@/components/caja";

type Rango = "hoy" | "semana" | "treinta" | "mes";
const RANGO: Record<Rango, string> = { hoy: "hoy", semana: "en 7 días", treinta: "en 30 días", mes: "este mes" };
const VIVO = ["payments", "expenses", "appointments"] as const;

export default function Caja() {
  const { business, user, gestor, proId } = useBusiness();
  const soloPro = gestor ? null : proId;
  const b = business!;
  const hoy = localDate();
  const [rango, setRango] = useState<Rango>("hoy");
  const [ver, setVer] = useState<"ingresos" | "gastos">("ingresos");
  const [pagos, setPagos] = useState<Payment[] | null>(null);
  const [gastos, setGastos] = useState<Expense[]>([]);
  const [pendientes, setPendientes] = useState<Appointment[]>([]);
  const [cobrar, setCobrar] = useState<Appointment | null>(null);
  const [suelto, setSuelto] = useState(false);
  const [gasto, setGasto] = useState<Expense | null | undefined>(undefined); // undefined = cerrado, null = nuevo
  const [verPago, setVerPago] = useState<Payment | null>(null);
  const [cierre, setCierre] = useState<string | null>(null); // día que se está cerrando o mirando
  const [cierres, setCierres] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    const desde = rango === "hoy" ? hoy : rango === "semana" ? addDays(hoy, -6) : rango === "treinta" ? addDays(hoy, -29) : `${hoy.slice(0, 8)}01`;
    const from = dayRange(desde).from, to = dayRange(hoy).to;
    // gastos: solo dueño y encargado (el profesional ve nada más que lo que cobró él)
    const [p, t, g] = await Promise.all([loadPayments(b.id, from, to), loadPorCobrar(b.id, dayRange(addDays(hoy, -7)).from, soloPro), gestor ? loadExpenses(b.id, desde, hoy) : []]);
    setPagos(p); setGastos(g); setPendientes(t);
  }, [b.id, hoy, rango, gestor, soloPro]);
  useEffect(() => { load(); }, [load]);
  useLive(b.id, VIVO, load);

  const todos = pagos ?? [];
  const lista = vigentes(todos);
  const total = lista.reduce((s, p) => s + Number(p.amount), 0);
  const efectivo = lista.reduce((s, p) => s + Number(p.cash_amount), 0);
  const transf = lista.reduce((s, p) => s + Number(p.transfer_amount), 0);
  const pctEf = total > 0 ? Math.round((efectivo / total) * 100) : 0;
  const gastado = gastos.reduce((s, g) => s + Number(g.amount), 0);
  const porDia = [...new Set(gastos.map((g) => g.spent_on))].map((d) => ({ d, items: gastos.filter((g) => g.spent_on === d) }));
  const nombreDia = (d: string) => (d === hoy ? "Hoy" : d === addDays(hoy, -1) ? "Ayer" : dayLong(toISO(d, "12:00")));

  return (
    <div className="space-y-5 max-w-[680px]">
      <PageHeader eyebrow="Caja" title={gestor ? "Tu caja" : "Tus cobros"}>
        {gestor && <Button variant="secundario" onClick={() => setGasto(null)}><Minus className="size-4" /> Gasto</Button>}
        <Button onClick={() => setSuelto(true)}><Plus className="size-4" /> Cobro</Button>
      </PageHeader>

      <Segmented label="Período" value={rango} onChange={setRango}
        options={[{ value: "hoy", label: "Hoy" }, { value: "semana", label: "7 días" }, { value: "treinta", label: "30 días" }, { value: "mes", label: "Este mes" }]} />

      <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden" aria-label="Resumen del período">
        <Icon3D src={ICONO.bolsa} size={80} className="absolute -top-1 right-1 rotate-6 animate-flota" />
        <p className="text-[13px] text-white/60">{gestor ? "Ganancia" : "Cobraste"} {RANGO[rango]}</p>
        <Money value={total - gastado} className="block text-[48px] mt-2" />
        <p className="text-[13px] text-white/60 mt-2">{pagos === null ? " " : gestor ? "Lo que cobraste menos lo que gastaste" : "Solo lo que cobraste vos"}</p>
        <dl className="grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-white/10">
          <div>
            <dt className="text-[12px] text-white/60">{gestor ? "Cobrado" : "Efectivo"}</dt>
            <dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(gestor ? total : efectivo)}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-white/60">{gestor ? "Gastado" : "Transferencia"}</dt>
            <dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{gestor ? `${gastado > 0 ? "−" : ""}${money(gastado)}` : money(transf)}</dd>
          </div>
        </dl>
      </section>

      {gestor && rango === "hoy" && <CierreDeHoy dia={hoy} version={version} onCerrar={() => setCierre(hoy)} onHistorial={() => setCierres(true)} />}

      {gestor && (
        <Segmented label="Qué ver" value={ver} onChange={setVer}
          options={[{ value: "ingresos", label: `Ingresos${pagos && lista.length ? ` · ${lista.length}` : ""}` }, { value: "gastos", label: `Gastos${gastos.length ? ` · ${gastos.length}` : ""}` }]} />
      )}

      {ver === "ingresos" && (
        <>
          {total > 0 && gestor && (
            <Card className="p-4">
              <div className="h-1.5 rounded-full bg-hueso-2 overflow-hidden" aria-hidden>
                <div className="h-full bg-tinta rounded-full transition-[width] duration-700 ease-[var(--ease-salida)]" style={{ width: `${pctEf}%` }} />
              </div>
              <dl className="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <dt className="text-[12px] text-tinta-3 flex items-center gap-1.5"><span className="size-2 rounded-full bg-tinta" />Efectivo</dt>
                  <dd className="num text-[18px] font-semibold tracking-[-0.02em] mt-0.5">{money(efectivo)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-tinta-3 flex items-center gap-1.5"><span className="size-2 rounded-full bg-gris/60" />Transferencia</dt>
                  <dd className="num text-[18px] font-semibold tracking-[-0.02em] mt-0.5">{money(transf)}</dd>
                </div>
              </dl>
            </Card>
          )}

          {pendientes.length > 0 && (
            <section>
              <h2 className="subtitulo mb-3 flex items-center gap-2"><Icon3D src={ICONO.campana} size={22} className="!drop-shadow-none" /> Por cobrar<span className="text-tinta-3 font-medium num -ml-0.5">· {money(pendientes.reduce((s, t) => s + Number(t.price), 0))}</span></h2>
              <Card className="divide-y divide-linea">
                {pendientes.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-4 min-h-[76px] py-3">
                    <span className="w-12 shrink-0">
                      <span className="num block font-semibold text-[17px] tracking-[-0.02em]">{timeOf(t.starts_at)}</span>
                      {localDate(new Date(t.starts_at)) !== hoy && <span className="num block text-[12px] text-tinta-3">{dayShort(t.starts_at)}</span>}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium truncate">{t.clients?.name ?? "Cliente ocasional"}</span>
                      <span className="block text-[13px] text-tinta-3 truncate num">{t.service_name} · {money(t.price)}</span>
                    </span>
                    <Button size="sm" variant="acento" onClick={() => setCobrar(t)}>Cobrar</Button>
                  </div>
                ))}
              </Card>
            </section>
          )}

          <section>
            <h2 className="subtitulo mb-3">Cobros</h2>
            {pagos === null ? <SkeletonRows n={3} avatar /> : todos.length === 0 ? (
              <Card>
                <Empty img={ICONO.recibo} title={rango === "hoy" ? "Hoy todavía no cobraste nada" : "No hay cobros en este período"} text="Cuando cobres un turno o registres un cobro suelto, aparece acá." />
              </Card>
            ) : (
              <Card className="divide-y divide-linea animate-aparece overflow-hidden">
                {todos.map((p) => {
                  const anulado = !!p.voided_at;
                  return (
                    <button key={p.id} type="button" onClick={() => setVerPago(p)} aria-label={`${p.clients?.name ?? p.concept ?? "Cobro"}, ${money(p.amount)}${anulado ? ", anulado" : ""}: ver`}
                      className="w-full flex items-center gap-3 px-4 min-h-[72px] py-3 text-left transition-colors duration-150 hover:bg-hueso/60 active:bg-hueso">
                      <span className={cx("shrink-0", anulado && "opacity-40")}>
                        {p.clients?.name ? <Avatar name={p.clients.name} size={40} />
                          : <span className="size-10 rounded-full bg-hueso grid place-items-center"><Icon3D src={ICONO.billete} size={24} className="!drop-shadow-none" /></span>}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className={cx("block font-medium truncate", anulado && "text-tinta-3 line-through")}>{p.clients?.name ?? p.concept ?? "Cobro"}</span>
                        <span className="block text-[13px] text-tinta-3 truncate">{anulado ? `Anulado: ${p.void_reason ?? "sin motivo"}` : `${p.clients?.name && p.concept ? `${p.concept} · ` : ""}${METODO[p.method] ?? p.method}`}</span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className={cx("num block font-semibold text-[16px] tracking-[-0.02em]", anulado ? "text-tinta-3 line-through" : "text-ok")}>{anulado ? "" : "+"}{money(p.amount)}</span>
                        <span className="num block text-[12px] text-tinta-3">{rango === "hoy" ? timeOf(p.created_at) : `${dayShort(p.created_at)} · ${timeOf(p.created_at)}`}</span>
                      </span>
                    </button>
                  );
                })}
              </Card>
            )}
          </section>
        </>
      )}

      {ver === "gastos" && (pagos === null ? <SkeletonRows n={3} avatar /> : gastos.length === 0 ? (
        <Card>
          <Empty img={ICONO.recibo} title={rango === "hoy" ? "Hoy no anotaste gastos" : "No hay gastos en este período"} text="Anotá lo que gastás (insumos, alquiler, productos) y te mostramos cuánto ganás de verdad.">
            <Button size="sm" onClick={() => setGasto(null)}><Minus className="size-4" /> Anotar un gasto</Button>
          </Empty>
        </Card>
      ) : (
        <div className="space-y-5 animate-aparece">
          {porDia.map(({ d, items }) => (
            <section key={d}>
              <div className="flex items-baseline justify-between mb-2.5 px-1">
                <h2 className="text-[14px] font-semibold first-letter:uppercase">{nombreDia(d)}</h2>
                <p className="num text-[13px] text-tinta-3">−{money(items.reduce((s, g) => s + Number(g.amount), 0))}</p>
              </div>
              <Card className="divide-y divide-linea overflow-hidden">
                {items.map((g) => {
                  const c = categoria(g.category);
                  return (
                    <button key={g.id} type="button" onClick={() => setGasto(g)} aria-label={`${g.concept}, ${money(g.amount)}: editar`}
                      className="w-full flex items-center gap-3 px-4 min-h-[72px] py-3 text-left transition-colors duration-150 hover:bg-hueso/60 active:bg-hueso">
                      <span className="size-10 rounded-[12px] bg-hueso grid place-items-center shrink-0"><Icon3D src={c.icon} size={26} className="!drop-shadow-none" /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-medium truncate">{g.concept}</span>
                        <span className="block text-[13px] text-tinta-3 truncate">{c.label}{g.method === "transferencia" ? " · por transferencia" : ""}{g.payout_id ? " · liquidado" : ""}</span>
                      </span>
                      <span className="num font-semibold text-[16px] tracking-[-0.02em] shrink-0">−{money(g.amount)}</span>
                    </button>
                  );
                })}
              </Card>
            </section>
          ))}
          <p className="text-[13px] text-tinta-3 px-1">{plural(gastos.length, "gasto", "gastos")} {RANGO[rango]}. Tocá uno para editarlo o borrarlo.</p>
        </div>
      ))}

      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={b.id} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={load} />
      <CobrarSheet open={suelto} onClose={() => setSuelto(false)} businessId={b.id} suggested={0} title="Cobro suelto" onSaved={load} />
      <CobroSheet pago={verPago} onClose={() => setVerPago(null)} puedeAnular={gestor} onSaved={load} />
      {gestor && <CierreSheet open={!!cierre} onClose={() => setCierre(null)} dia={cierre ?? hoy} onSaved={() => setVersion((n) => n + 1)} />}
      {gestor && <CierresSheet open={cierres} onClose={() => setCierres(false)} onAbrir={(d) => { setCierres(false); setCierre(d); }} />}
      <ExpenseSheet open={gasto !== undefined} onClose={() => setGasto(undefined)} businessId={b.id} userId={user?.id} expense={gasto} onSaved={load} />
    </div>
  );
}
