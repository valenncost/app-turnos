"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, HandCoins, History, Minus, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { loadCatalog, loadPayLines, loadPayouts, loadPaySettings, type Ciclo, type PayLine, type Payout, type PaySettings, type Professional, type Service } from "@/lib/data";
import { addDays, dayShort, localDate, money, plural, toISO } from "@/lib/format";
import { CICLO, SEMANA, SIN_AJUSTE, cierreTexto, periodoActual, resumir, type Resumen } from "@/lib/sueldos";
import { rangoTexto } from "@/lib/periodos";
import { ICONO } from "@/lib/rubros";
import { Avatar, Aviso, Button, Card, Empty, Field, Icon3D, Img, Input, Money, MoneyInput, PageHeader, PctInput, Segmented, Select, Sheet, Skeleton, Toggle, cx, useLast } from "@/components/ui";
import { ExpenseSheet } from "@/components/sheets";

const TIPO: Record<PayLine["kind"], string> = { servicio: "Servicios", producto: "Productos", adelanto: "Adelantos", descuento: "Descuentos" };
const corto = (d: string) => dayShort(toISO(d, "12:00"));
const dias = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86400000);
function faltan(hasta: string, hoy: string) {
  const n = dias(hoy, hasta);
  return n <= 0 ? "Cierra hoy" : n === 1 ? "Cierra mañana" : `Cierra en ${n} días`;
}
const Foto = ({ p, size = 44 }: { p: Professional; size?: number }) =>
  p.photo_url ? <Img src={p.photo_url} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} /> : <Avatar name={p.name} size={size} />;

/** Las líneas de un período, agrupadas: qué produjo y qué se le resta */
function Detalle({ lineas, onBorrar }: { lineas: PayLine[]; onBorrar?: (l: PayLine) => void }) {
  const grupos = (["servicio", "producto", "adelanto", "descuento"] as const).map((k) => ({ k, items: lineas.filter((l) => l.kind === k) })).filter((g) => g.items.length);
  if (!grupos.length) return <p className="text-[14px] text-tinta-3 py-6 text-center">Todavía no hay nada en este período.</p>;
  return (
    <div className="space-y-4">
      {grupos.map((g) => {
        const suma = g.items.reduce((s, l) => s + (g.k === "servicio" || g.k === "producto" ? l.commission : l.amount), 0);
        const resta = g.k === "adelanto" || g.k === "descuento";
        return (
          <section key={g.k}>
            <div className="flex items-baseline justify-between px-1 mb-2">
              <h3 className="eyebrow">{TIPO[g.k]} · {g.items.length}</h3>
              <p className="num text-[13px] font-semibold">{resta ? "−" : "+"}{money(suma)}</p>
            </div>
            <ul className="bg-tarjeta border border-linea rounded-[18px] divide-y divide-linea overflow-hidden">
              {g.items.map((l) => (
                <li key={l.id} className="flex items-center gap-3 pl-4 pr-3 min-h-[56px] py-2">
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium truncate">{l.name}</span>
                    <span className="block text-[12.5px] text-tinta-3 truncate num">
                      {corto(l.day)}{l.detail ? ` · ${l.detail}` : ""}{!resta && ` · ${money(l.amount)}${l.cost > 0 && l.kind === "servicio" ? ` − ${money(l.cost)} de insumos` : ""}`}
                    </span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="num block text-[15px] font-semibold tracking-[-0.01em]">{resta ? `−${money(l.amount)}` : money(l.commission)}</span>
                    {!resta && <span className="num block text-[12px] text-tinta-3">{l.pct}%</span>}
                  </span>
                  {onBorrar && g.k === "descuento" && <button type="button" onClick={() => onBorrar(l)} aria-label={`Quitar el descuento ${l.name}`} className="size-11 -mr-2 grid place-items-center rounded-[10px] text-tinta-3 hover:text-mal hover:bg-mal-suave transition-colors"><Trash2 className="size-4" /></button>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Cifras({ r, className }: { r: Resumen; className?: string }) {
  const items = [
    { l: "Producción", v: money(r.produccion) }, { l: "Comisión", v: money(r.comision) },
    { l: "Adelantos", v: r.adelantos ? `−${money(r.adelantos)}` : "–" }, { l: "Descuentos", v: r.descuentos ? `−${money(r.descuentos)}` : "–" },
  ];
  return (
    <dl className={cx("grid grid-cols-4 gap-2", className)}>
      {items.map((x) => (
        <div key={x.l} className="min-w-0">
          <dt className="text-[11.5px] text-tinta-3 truncate">{x.l}</dt>
          <dd className="num text-[14.5px] font-semibold tracking-[-0.02em] truncate mt-0.5">{x.v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- Liquidación guardada ---------- */
function PagoSheet({ pago, nombre, onClose }: { pago: Payout | null; nombre?: string; onClose: () => void }) {
  const p = useLast(pago);
  if (!p) return null;
  const lineas = (p.detail ?? []).map((l) => ({ ...l, amount: Number(l.amount), cost: Number(l.cost), pct: Number(l.pct), commission: Number(l.commission) }));
  return (
    <Sheet ancha open={!!pago} onClose={onClose} title={nombre ? `Pago a ${nombre}` : "Pago"}>
      <div className="space-y-4">
        <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-5">
          <p className="text-[13px] text-tinta-3 num">{rangoTexto({ desde: p.period_from, hasta: p.period_to })} · pagado el {dayShort(p.paid_at)}</p>
          <Money value={Math.abs(Number(p.total))} className="block text-[40px] mt-2" />
          {Number(p.total) < 0 && <p className="text-[13px] text-alerta mt-1.5">Quedó debiendo: pasó como descuento al período siguiente.</p>}
          <Cifras className="mt-4 pt-4 border-t border-linea" r={{ ...resumir(lineas), produccion: Number(p.production), comision: Number(p.commission), adelantos: Number(p.advances), descuentos: Number(p.deductions) }} />
          {p.note && <p className="text-[14px] text-tinta-2 mt-4 p-3 rounded-xl bg-hueso">“{p.note}”</p>}
        </div>
        <Detalle lineas={lineas} />
      </div>
    </Sheet>
  );
}

function Historial({ pagos, pros, onVer }: { pagos: Payout[]; pros?: Professional[]; onVer: (p: Payout) => void }) {
  if (!pagos.length) return <Card><Empty img={ICONO.recibo} title="Todavía no hay pagos" text="Cada vez que marques un período como pagado, queda guardado acá con su detalle." /></Card>;
  return (
    <Card className="divide-y divide-linea overflow-hidden">
      {pagos.map((p) => {
        const quien = pros?.find((x) => x.id === p.professional_id);
        return (
          <button key={p.id} type="button" onClick={() => onVer(p)} className="w-full flex items-center gap-3 px-4 min-h-[68px] py-2.5 text-left transition-colors hover:bg-hueso/60 active:bg-hueso">
            {pros && (quien ? <Foto p={quien} size={40} /> : <Avatar name="?" size={40} />)}
            <span className="flex-1 min-w-0">
              <span className="block font-medium truncate">{pros ? quien?.name ?? "Alguien que ya no está" : rangoTexto({ desde: p.period_from, hasta: p.period_to })}</span>
              <span className="block text-[13px] text-tinta-3 truncate num">{pros ? `${rangoTexto({ desde: p.period_from, hasta: p.period_to })} · ` : ""}pagado el {dayShort(p.paid_at)}</span>
            </span>
            <span className="num font-semibold text-[16px] tracking-[-0.02em]">{money(p.total)}</span>
            <ChevronRight className="size-5 text-gris -mr-1" />
          </button>
        );
      })}
    </Card>
  );
}

/* ---------- Lo que ve el profesional: solo lo suyo ---------- */
function MisComisiones() {
  const { business, proId } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [d, setD] = useState<{ lineas: PayLine[]; pagos: Payout[]; ajuste: PaySettings | null } | null>(null);
  const [error, setError] = useState(false);
  const [ver, setVer] = useState<Payout | null>(null);
  useEffect(() => {
    if (!proId) { setD({ lineas: [], pagos: [], ajuste: null }); return; }
    Promise.all([loadPayLines(b.id, { proId }), loadPayouts(b.id, proId), loadPaySettings(b.id)])
      .then(([lineas, pagos, aj]) => setD({ lineas: lineas.filter((l) => !l.payout_id), pagos, ajuste: aj.find((a) => a.professional_id === proId) ?? null }))
      .catch(() => setError(true));
  }, [b.id, proId]);

  const aj = d?.ajuste ?? { ...SIN_AJUSTE, professional_id: proId ?? "" };
  const per = periodoActual(aj.cycle, aj.close_day, hoy);
  const r = resumir(d?.lineas ?? []);
  return (
    <div className="space-y-5 max-w-[680px]">
      <PageHeader eyebrow="Comisiones" title="Lo que llevás ganado" />
      {error ? <Card><Empty img={ICONO.lupa} title="No pudimos cargar tus comisiones" text="Probá de nuevo en un rato." /></Card> : d === null ? <Skeleton className="h-[220px] !rounded-[22px]" /> : (
        <>
          <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden">
            <Icon3D src={ICONO.moneda} size={76} className="absolute -top-1 right-2 rotate-6 animate-flota" />
            <p className="text-[13px] text-white/60 num">Este período · {rangoTexto(per)}</p>
            <Money value={r.total} className="block text-[48px] mt-2" />
            <p className="text-[13px] text-white/60 mt-2">{faltan(per.hasta, hoy)} · {cierreTexto(aj.cycle, aj.close_day).toLowerCase()}</p>
            <dl className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/10">
              <div><dt className="text-[12px] text-white/60">Produjiste</dt><dd className="num text-[18px] font-semibold tracking-[-0.02em] mt-0.5">{money(r.produccion)}</dd></div>
              <div><dt className="text-[12px] text-white/60">Comisión</dt><dd className="num text-[18px] font-semibold tracking-[-0.02em] mt-0.5">{money(r.comision)}</dd></div>
              <div><dt className="text-[12px] text-white/60">Adelantos</dt><dd className="num text-[18px] font-semibold tracking-[-0.02em] mt-0.5">{r.adelantos + r.descuentos ? `−${money(r.adelantos + r.descuentos)}` : "–"}</dd></div>
            </dl>
          </section>
          <p className="text-[13px] text-tinta-3 px-1 num">Cobrás el {aj.service_pct}% de cada servicio (sin los insumos){aj.product_pct > 0 ? ` y el ${aj.product_pct}% de lo que vendés` : ""}. {r.n > 0 ? plural(r.n, "turno atendido", "turnos atendidos") + " en este período." : ""}</p>
          <Detalle lineas={d.lineas} />
          <section>
            <h2 className="subtitulo mb-3">Pagos que te hicieron</h2>
            <Historial pagos={d.pagos} onVer={setVer} />
          </section>
        </>
      )}
      <PagoSheet pago={ver} onClose={() => setVer(null)} />
    </div>
  );
}

/* ---------- Dueño y encargado ---------- */
type Datos = { pros: Professional[]; servicios: Service[]; ajustes: PaySettings[]; lineas: PayLine[]; pagos: Payout[]; propios: { professional_id: string; service_id: string; pct: number }[] };

export default function Sueldos() {
  const { business, gestor, user } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<"periodo" | "historial">("periodo");
  const [persona, setPersona] = useState<{ id: string; tab: "periodo" | "cobra" } | null>(null);
  const [pagar, setPagar] = useState<string | null>(null);
  const [adelanto, setAdelanto] = useState<string | null | undefined>(undefined);
  const [descuento, setDescuento] = useState<string | null>(null);
  const [verPago, setVerPago] = useState<Payout | null>(null);

  const load = useCallback(async () => {
    try {
      const [cat, ajustes, lineas, pagos, sc] = await Promise.all([
        loadCatalog(b.id, true), loadPaySettings(b.id), loadPayLines(b.id, { desde: addDays(hoy, -180), hasta: hoy }), loadPayouts(b.id),
        supabase.from("service_commissions").select("professional_id,service_id,pct").eq("business_id", b.id),
      ]);
      setD({ pros: cat.professionals, servicios: cat.services, ajustes, lineas: lineas.filter((l) => !l.payout_id), pagos, propios: ((sc.data ?? []) as Datos["propios"]).map((x) => ({ ...x, pct: Number(x.pct) })) });
    } catch (e) { setError(errorMsg(e)); }
  }, [b.id, hoy]);
  useEffect(() => { if (gestor) load(); }, [load, gestor]);

  const filas = useMemo(() => {
    if (!d) return [];
    return d.pros.map((p) => {
      const aj = d.ajustes.find((a) => a.professional_id === p.id);
      const lineas = d.lineas.filter((l) => l.professional_id === p.id);
      const a = aj ?? { ...SIN_AJUSTE, professional_id: p.id };
      return { p, aj: a, configurado: !!aj, lineas, r: resumir(lineas), per: periodoActual(a.cycle, a.close_day, hoy) };
    }).filter((f) => !f.p.archived_at || f.lineas.length > 0);
  }, [d, hoy]);
  if (!gestor) return <MisComisiones />;

  const aPagar = filas.reduce((s, f) => s + Math.max(0, f.r.total), 0);
  const produccion = filas.reduce((s, f) => s + f.r.produccion, 0);
  const comisiones = filas.reduce((s, f) => s + f.r.comision, 0);
  const sel = filas.find((f) => f.p.id === persona?.id) ?? null;
  const aPagarA = filas.find((f) => f.p.id === pagar) ?? null;

  async function borrarDescuento(l: PayLine) {
    const { error: e } = await supabase.from("deductions").delete().eq("id", l.id);
    if (e) return toast.error(errorMsg(e));
    toast.success("Descuento quitado"); load();
  }

  return (
    <div className="space-y-5 max-w-[1040px]">
      <PageHeader eyebrow="Sueldos" title="Tu equipo">
        <Button variant="secundario" onClick={() => setAdelanto(null)}><HandCoins className="size-4" /> Adelanto</Button>
      </PageHeader>

      {error ? <Card><Empty img={ICONO.lupa} title="No pudimos cargar los sueldos" text={error} /></Card> : d === null ? (
        <div className="space-y-5" aria-busy="true"><Skeleton className="h-[188px] !rounded-[22px]" /><Skeleton className="h-[180px] !rounded-[22px]" /></div>
      ) : (
        <>
          <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden" aria-label="Resumen del período">
            <Icon3D src={ICONO.moneda} size={80} className="absolute -top-1 right-2 rotate-6 animate-flota" />
            <p className="text-[13px] text-white/60">A pagar este período</p>
            <Money value={aPagar} className="block text-[48px] mt-2" />
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5 pt-4 border-t border-white/10 max-w-[560px]">
              <div><dt className="text-[12px] text-white/60">Producción del equipo</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(produccion)}</dd></div>
              <div><dt className="text-[12px] text-white/60">Comisiones</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(comisiones)}</dd></div>
              <div className="max-sm:hidden"><dt className="text-[12px] text-white/60">Queda para el local</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(produccion - comisiones - filas.reduce((s, f) => s + f.r.insumos, 0))}</dd></div>
            </dl>
          </section>

          <Segmented label="Qué ver" value={vista} onChange={setVista}
            options={[{ value: "periodo", label: "Período actual" }, { value: "historial", label: `Historial${d.pagos.length ? ` · ${d.pagos.length}` : ""}` }]} />

          {vista === "historial" ? <Historial pagos={d.pagos} pros={d.pros} onVer={setVerPago} /> : filas.length === 0 ? (
            <Card><Empty img={ICONO.equipo} title="Todavía no hay nadie en el equipo" text="Sumá a tu gente desde Ajustes → Equipo y configurá cómo cobra cada uno." /></Card>
          ) : (
            <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3 animate-aparece">
              {filas.map(({ p, aj, configurado, lineas, r, per }) => (
                <li key={p.id}>
                  <Card className="overflow-hidden h-full flex flex-col">
                    <button type="button" onClick={() => setPersona({ id: p.id, tab: configurado ? "periodo" : "cobra" })} aria-label={`${p.name}: ver detalle`}
                      className="w-full text-left p-4 pb-3.5 transition-colors hover:bg-hueso/50 active:bg-hueso flex-1">
                      <span className="flex items-center gap-3">
                        <Foto p={p} />
                        <span className="flex-1 min-w-0">
                          <span className="block font-semibold tracking-[-0.01em] truncate">{p.name}{p.archived_at && <span className="font-normal text-tinta-3"> · archivado</span>}</span>
                          <span className="block text-[13px] text-tinta-3 truncate num">{configurado ? `${CICLO[aj.cycle].nombre} · ${rangoTexto(per)} · ${faltan(per.hasta, hoy).toLowerCase()}` : "Sin comisión configurada"}</span>
                        </span>
                        <span className="text-right shrink-0">
                          <span className="block text-[11.5px] text-tinta-3">{r.total < 0 ? "Debe" : "A pagar"}</span>
                          <span className={cx("num block text-[22px] font-semibold tracking-[-0.035em] leading-tight", r.total < 0 && "text-alerta")}>{money(Math.abs(r.total))}</span>
                        </span>
                      </span>
                      {configurado ? <Cifras r={r} className="mt-4 pt-3.5 border-t border-linea" />
                        : <span className="block mt-3.5 pt-3.5 border-t border-linea text-[13.5px] text-tinta-3">Decile a la app qué porcentaje se lleva y cada cuánto le pagás.</span>}
                    </button>
                    <div className="grid grid-cols-2 border-t border-linea divide-x divide-linea text-[14px] font-semibold bg-hueso/40">
                      {configurado
                        ? <button type="button" onClick={() => setPersona({ id: p.id, tab: "periodo" })} className="h-12 flex items-center justify-center gap-1.5 hover:bg-hueso transition-colors">Ver detalle <span className="font-medium text-tinta-3 num">· {lineas.length}</span></button>
                        : <button type="button" onClick={() => setPersona({ id: p.id, tab: "cobra" })} className="h-12 flex items-center justify-center gap-1.5 hover:bg-hueso transition-colors"><Settings2 className="size-4" /> Configurar</button>}
                      <button type="button" disabled={lineas.length === 0} onClick={() => setPagar(p.id)} className="h-12 flex items-center justify-center gap-1.5 hover:bg-hueso transition-colors disabled:opacity-40 disabled:hover:bg-transparent"><Check className="size-4" /> Marcar <span className="max-[420px]:hidden">como</span> pagado</button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          {vista === "periodo" && filas.length > 0 && <p className="text-[13px] text-tinta-3 px-1">La comisión de un servicio se calcula sobre el precio menos su costo interno (insumos). La de un producto, sobre lo vendido.</p>}
        </>
      )}

      <PersonaSheet fila={sel} tab={persona?.tab ?? "periodo"} onTab={(tab) => persona && setPersona({ ...persona, tab })} onClose={() => setPersona(null)} businessId={b.id}
        servicios={d?.servicios ?? []} propios={d?.propios ?? []} pagos={(d?.pagos ?? []).filter((x) => x.professional_id === persona?.id)}
        onAdelanto={(id) => { setPersona(null); setAdelanto(id); }} onDescuento={(id) => { setPersona(null); setDescuento(id); }} onPagar={(id) => { setPersona(null); setPagar(id); }}
        onBorrarDescuento={borrarDescuento} onVerPago={(x) => { setPersona(null); setVerPago(x); }} onSaved={load} />
      <PagarSheet fila={aPagarA} onClose={() => setPagar(null)} hoy={hoy} onSaved={load} />
      <DescuentoSheet proId={descuento} nombre={d?.pros.find((p) => p.id === descuento)?.name} onClose={() => setDescuento(null)} businessId={b.id} onSaved={load} />
      <ExpenseSheet open={adelanto !== undefined} onClose={() => setAdelanto(undefined)} businessId={b.id} userId={user?.id} expense={adelanto === undefined ? undefined : null}
        adelantoPara={adelanto ?? d?.pros.find((p) => !p.archived_at)?.id ?? null} onSaved={load} />
      <PagoSheet pago={verPago} nombre={d?.pros.find((p) => p.id === verPago?.professional_id)?.name} onClose={() => setVerPago(null)} />
    </div>
  );
}

type Fila = { p: Professional; aj: PaySettings; configurado: boolean; lineas: PayLine[]; r: Resumen; per: { desde: string; hasta: string } };

/* ---------- Una persona: su período, cómo cobra y lo que ya se le pagó ---------- */
function PersonaSheet({ fila, tab, onTab, onClose, businessId, servicios, propios, pagos, onAdelanto, onDescuento, onPagar, onBorrarDescuento, onVerPago, onSaved }: {
  fila: Fila | null; tab: "periodo" | "cobra"; onTab: (t: "periodo" | "cobra") => void; onClose: () => void; businessId: string;
  servicios: Service[]; propios: Datos["propios"]; pagos: Payout[];
  onAdelanto: (id: string) => void; onDescuento: (id: string) => void; onPagar: (id: string) => void; onBorrarDescuento: (l: PayLine) => void; onVerPago: (p: Payout) => void; onSaved: () => void;
}) {
  const f = useLast(fila);
  const [aj, setAj] = useState<Omit<PaySettings, "professional_id">>(SIN_AJUSTE);
  const [porServicio, setPorServicio] = useState<Record<string, number | null>>({});
  const [verServicios, setVerServicios] = useState(false);
  const [saving, setSaving] = useState(false);
  const id = fila?.p.id;
  useEffect(() => {
    if (!fila) return;
    setAj({ service_pct: fila.aj.service_pct, product_pct: fila.aj.product_pct, cycle: fila.aj.cycle, close_day: fila.aj.close_day });
    const mios = propios.filter((x) => x.professional_id === fila.p.id);
    setPorServicio(Object.fromEntries(mios.map((x) => [x.service_id, x.pct])));
    setVerServicios(mios.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!f) return null;

  async function guardar() {
    setSaving(true);
    try {
      const r1 = await supabase.from("pay_settings").upsert({ professional_id: f!.p.id, business_id: businessId, ...aj, updated_at: new Date().toISOString() }, { onConflict: "professional_id" });
      if (r1.error) throw r1.error;
      const r2 = await supabase.from("service_commissions").delete().eq("professional_id", f!.p.id);
      if (r2.error) throw r2.error;
      const filas = Object.entries(porServicio).filter(([sid, v]) => v !== null && v !== aj.service_pct && servicios.some((s) => s.id === sid))
        .map(([service_id, pct]) => ({ business_id: businessId, professional_id: f!.p.id, service_id, pct }));
      if (filas.length) { const r3 = await supabase.from("service_commissions").insert(filas); if (r3.error) throw r3.error; }
      toast.success(`Listo: así cobra ${f!.p.name}`); onSaved(); onTab("periodo");
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(false); }
  }
  const diasCierre = aj.cycle === "semanal" ? SEMANA.map((l, n) => ({ n, l })) : aj.cycle === "quincenal"
    ? Array.from({ length: 15 }, (_, i) => ({ n: i + 1, l: `El ${i + 1} y el ${i + 16}` }))
    : [{ n: 0, l: "Último día del mes" }, ...Array.from({ length: 28 }, (_, i) => ({ n: i + 1, l: `El ${i + 1}` }))];
  const cambiarCiclo = (c: Ciclo) => setAj({ ...aj, cycle: c, close_day: c === "semanal" ? 6 : c === "quincenal" ? 15 : 0 });

  return (
    <Sheet ancha open={!!fila} onClose={onClose} title={f.p.name}
      footer={tab === "cobra"
        ? <Button size="lg" className="w-full" loading={saving} onClick={guardar}>Guardar</Button>
        : <Button size="lg" className="w-full" disabled={f.lineas.length === 0} onClick={() => onPagar(f.p.id)}><Check className="size-[18px]" /> Marcar como pagado <span className="num opacity-60 font-medium">· {money(Math.max(0, f.r.total))}</span></Button>}>
      <div className="space-y-5">
        <Segmented label="Qué ver" value={tab} onChange={onTab} options={[{ value: "periodo", label: "Este período" }, { value: "cobra", label: "Cómo cobra" }]} />
        {tab === "periodo" ? (
          <>
            <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[13px] text-tinta-3 num">{rangoTexto(f.per)}</p>
                  <Money value={Math.abs(f.r.total)} className={cx("block text-[36px] mt-1.5", f.r.total < 0 && "text-alerta")} />
                </div>
                <p className="text-[13px] text-tinta-3 text-right pb-1">{f.r.total < 0 ? "Debe más de lo que ganó" : "a pagar"}<br />{cierreTexto(f.aj.cycle, f.aj.close_day)}</p>
              </div>
              <Cifras r={f.r} className="mt-4 pt-3.5 border-t border-linea" />
            </div>
            {f.lineas.some((l) => l.day < f.per.desde) && <Aviso>Incluye cosas de antes del {corto(f.per.desde)} que habían quedado sin pagar.</Aviso>}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secundario" size="sm" onClick={() => onAdelanto(f.p.id)}><HandCoins className="size-4" /> Adelanto</Button>
              <Button variant="secundario" size="sm" onClick={() => onDescuento(f.p.id)}><Minus className="size-4" /> Descuento</Button>
            </div>
            <Detalle lineas={f.lineas} onBorrar={onBorrarDescuento} />
            {pagos.length > 0 && (
              <section>
                <h3 className="eyebrow px-1 mb-2 flex items-center gap-1.5"><History className="size-3.5" /> Últimos pagos</h3>
                <Historial pagos={pagos.slice(0, 4)} onVer={onVerPago} />
              </section>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Comisión por servicios" hint="Sobre el precio menos los insumos"><PctInput value={aj.service_pct} onChange={(n) => setAj({ ...aj, service_pct: n ?? 0 })} aria-label="Comisión por servicios" /></Field>
              <Field label="Comisión por productos" hint="Sobre lo que vende"><PctInput value={aj.product_pct} onChange={(n) => setAj({ ...aj, product_pct: n ?? 0 })} aria-label="Comisión por productos" /></Field>
            </div>
            {servicios.length > 0 && (
              <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] overflow-hidden">
                <div className="px-4"><Toggle chico on={verServicios} onChange={(v) => { setVerServicios(v); if (!v) setPorServicio({}); }} label="Otro porcentaje para algunos servicios" hint="Por ejemplo, menos en color porque lleva más insumos." /></div>
                {verServicios && (
                  <ul className="divide-y divide-linea border-t border-linea animate-aparece">
                    {servicios.filter((s) => s.active).map((s) => (
                      <li key={s.id} className="flex items-center gap-3 pl-4 pr-3 min-h-[60px] py-1.5">
                        <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium truncate">{s.name}</span><span className="block text-[12.5px] text-tinta-3 num">{money(s.price)}{s.cost ? ` · insumos ${money(s.cost)}` : ""}</span></span>
                        <PctInput className="w-[92px] [&>input]:!h-11" value={porServicio[s.id] ?? null} placeholder={String(aj.service_pct)} aria-label={`Comisión por ${s.name}`}
                          onChange={(n) => setPorServicio({ ...porServicio, [s.id]: n })} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div>
              <p className="text-[13px] font-medium text-tinta-2 mb-2">Cada cuánto le pagás</p>
              <Segmented label="Ciclo de pago" value={aj.cycle} onChange={cambiarCiclo} options={[{ value: "semanal", label: "Semanal" }, { value: "quincenal", label: "Quincenal" }, { value: "mensual", label: "Mensual" }]} />
            </div>
            <Field label="Día de cierre" hint={`${cierreTexto(aj.cycle, aj.close_day)}. Ese día se corta el período y arranca el siguiente.`}>
              <Select value={aj.close_day} onChange={(e) => setAj({ ...aj, close_day: Number(e.target.value) })}>
                {diasCierre.map((x) => <option key={x.n} value={x.n}>{x.l}</option>)}
              </Select>
            </Field>
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- Marcar como pagado ---------- */
function PagarSheet({ fila, onClose, hoy, onSaved }: { fila: Fila | null; onClose: () => void; hoy: string; onSaved: () => void }) {
  const f = useLast(fila);
  const [con, setCon] = useState<"efectivo" | "transferencia">("efectivo");
  const [gasto, setGasto] = useState(true);
  const [nota, setNota] = useState("");
  const [saving, setSaving] = useState(false);
  const abierto = !!fila;
  useEffect(() => { if (abierto) { setCon("efectivo"); setGasto(true); setNota(""); } }, [abierto]);
  if (!f) return null;
  const debe = f.r.total < 0;

  async function pagar() {
    setSaving(true);
    const { error } = await supabase.rpc("pay_period", { p_professional: f!.p.id, p_until: hoy, p_note: nota.trim() || null, p_expense: gasto, p_method: con });
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success(debe ? "Período cerrado" : `Le pagaste ${money(f!.r.total)} a ${f!.p.name}`, { description: "Quedó guardado en el historial." });
    onSaved(); onClose();
  }
  return (
    <Sheet open={abierto} onClose={onClose} title={`Pagarle a ${f.p.name}`}
      footer={<Button size="lg" variant="acento" className="w-full" loading={saving} onClick={pagar}><Check className="size-[18px]" /> {debe ? "Cerrar el período" : <>Marcar como pagado <span className="num">{money(f.r.total)}</span></>}</Button>}>
      <div className="space-y-5">
        <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-5">
          <p className="text-[13px] text-tinta-3 num">Todo lo que está sin pagar hasta hoy, {corto(hoy)}</p>
          <Money value={Math.abs(f.r.total)} className={cx("block text-[44px] mt-2", debe && "text-alerta")} />
          <dl className="mt-4 pt-3 border-t border-linea text-[15px]">
            {[
              { l: `Comisión de ${plural(f.r.n, "servicio", "servicios")}${f.r.productos ? " y productos" : ""}`, v: money(f.r.comision) },
              ...(f.r.adelantos ? [{ l: "Adelantos que ya le diste", v: `−${money(f.r.adelantos)}` }] : []),
              ...(f.r.descuentos ? [{ l: "Descuentos", v: `−${money(f.r.descuentos)}` }] : []),
            ].map((x) => <div key={x.l} className="flex justify-between gap-4 py-1.5"><dt className="text-tinta-2">{x.l}</dt><dd className="num font-medium">{x.v}</dd></div>)}
          </dl>
        </div>
        {debe ? <Aviso tono="alerta">Los adelantos superan lo que ganó. Si cerrás el período, los {money(-f.r.total)} que debe pasan como descuento al próximo.</Aviso> : (
          <>
            <Segmented label="Con qué le pagás" value={con} onChange={setCon} options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
            <div className="bg-tarjeta border border-linea rounded-[var(--radius-control)] px-4">
              <Toggle on={gasto} onChange={setGasto} label="Anotarlo como gasto en Caja" hint={gasto ? "Así la ganancia del día ya descuenta este sueldo." : "No se descuenta de la caja: anotalo vos si hace falta."} />
            </div>
          </>
        )}
        <Field label="Nota (opcional)"><Input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Semana del 1 al 6, incluye feriado…" maxLength={120} /></Field>
        <p className="text-[13px] text-tinta-3">Se guarda con el detalle de cada turno y venta. Después no se puede deshacer desde la app.</p>
      </div>
    </Sheet>
  );
}

/* ---------- Descuento ---------- */
function DescuentoSheet({ proId, nombre, onClose, businessId, onSaved }: { proId: string | null; nombre?: string; onClose: () => void; businessId: string; onSaved: () => void }) {
  const [monto, setMonto] = useState(0);
  const [concepto, setConcepto] = useState("");
  const [saving, setSaving] = useState(false);
  const n = useLast(nombre);
  useEffect(() => { if (proId) { setMonto(0); setConcepto(""); } }, [proId]);
  async function guardar() {
    setSaving(true);
    const { error } = await supabase.from("deductions").insert({ business_id: businessId, professional_id: proId, amount: monto, concept: concepto.trim(), applies_on: localDate() });
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success(`Descuento de ${money(monto)} anotado`); onSaved(); onClose();
  }
  return (
    <Sheet open={!!proId} onClose={onClose} title={`Descuento a ${n ?? "…"}`}
      footer={<Button size="lg" className="w-full" loading={saving} disabled={monto <= 0 || concepto.trim().length < 2} onClick={guardar}>Anotar descuento <span className="num opacity-60 font-medium">· {money(monto)}</span></Button>}>
      <div className="space-y-5">
        <label className="block text-center py-3">
          <span className="eyebrow block mb-1">Monto</span>
          <MoneyInput value={monto} onChange={setMonto} autoComplete="off"
            className="!h-[68px] !text-[44px] font-semibold tracking-[-0.04em] text-center !bg-transparent !border-0 !shadow-none !px-0 caret-acento" />
        </label>
        <Field label="¿Por qué?" hint="Se resta de lo que le pagás en este período. No es plata que salió de la caja."><Input value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Rompió una máquina, faltó sin avisar…" maxLength={80} /></Field>
      </div>
    </Sheet>
  );
}
