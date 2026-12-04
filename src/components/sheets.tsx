"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CalendarClock, Check, ChevronRight, Plus, Search, Trash2 } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { addDays, dayNum, duration, localDate, money, toISO, timeOf, dayLong, waLink, weekdayShort } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { useBusiness } from "@/lib/useBusiness";
import { loadAppointments, loadBlocks, loadCatalog, loadHorarios, loadProducts, type Appointment, type Block, type Client, type Expense, type Horarios, type Product, type Professional, type Service } from "@/lib/data";
import { aHora, horaCorta, libres, minDelDia, ocupadosDe, tramosDe } from "@/lib/agenda";
import { Avatar, Aviso, Button, Chip, Empty, Field, Input, Money, MoneyInput, Segmented, Sheet, Skeleton, StatusPill, WhatsAppButton, btnBase, btnSize, btnVariant, cx, useLast } from "./ui";
import { ElegirProductos, itemsCarrito, totalCarrito, type Carrito } from "./caja";

const Label = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] font-medium text-tinta-2 mb-2">{children}</p>;

/** Próxima media hora (si el día es hoy); si no, las 10 */
function proximaHora(date: string) {
  if (date !== localDate()) return "10:00";
  const [h, m] = timeOf(new Date().toISOString()).split(":").map(Number);
  const t = Math.min(23 * 60 + 30, Math.ceil((h * 60 + m + 1) / 30) * 30);
  return aHora(t);
}

/* ---------- Nuevo turno ---------- */
export function NewAppointmentSheet({ open, onClose, businessId, professionals, services, defaultDate, defaultTime, defaultProId, soloPro, allowPast, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; professionals: Professional[]; services: Service[]; defaultDate: string; onSaved: () => void;
  /** hora y profesional del hueco que se tocó en la grilla */
  defaultTime?: string | null; defaultProId?: string | null;
  /** rol profesional: solo puede agendarse a sí mismo */
  soloPro?: string | null;
  /** Ajustes → "Permitir cargar turnos pasados" */
  allowPast?: boolean;
}) {
  const activos = services.filter((s) => s.active);
  const pros = professionals.filter((p) => p.active && (!soloPro || p.id === soloPro));
  const [serviceId, setServiceId] = useState("");
  const [proId, setProId] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("10:00");
  const [modo, setModo] = useState<"buscar" | "nuevo" | "ocasional">("buscar");
  const [q, setQ] = useState("");
  const [clients, setClients] = useState<Client[] | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoTel, setNuevoTel] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDate(defaultDate); setServiceId(activos[0]?.id ?? "");
    setProId(pros.find((p) => p.id === defaultProId)?.id ?? pros[0]?.id ?? "");
    setTime(defaultTime ?? proximaHora(defaultDate));
    setClient(null); setQ(""); setNuevoNombre(""); setNuevoTel(""); setModo("buscar");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      let qb = supabase.from("clients").select("*").eq("business_id", businessId).order("name").limit(5);
      const term = q.trim().replace(/[%,()]/g, "");
      if (term) qb = qb.or(`name.ilike.%${term}%,phone.ilike.%${term}%`);
      const { data } = await qb;
      setClients((data ?? []) as Client[]);
    }, 200);
    return () => clearTimeout(t);
  }, [q, open, businessId]);

  const svc = activos.find((s) => s.id === serviceId);
  const pasado = Boolean(date && time) && !allowPast && new Date(toISO(date, time)).getTime() < Date.now() - 5 * 60000;
  const listo = Boolean(svc && proId && date && time && !pasado && (modo === "ocasional" || (modo === "buscar" && client) || (modo === "nuevo" && nuevoNombre.trim().length >= 2)));

  async function guardar() {
    if (!svc) return toast.error("Elegí un servicio");
    setSaving(true);
    try {
      let clientId = modo === "buscar" ? client?.id ?? null : null;
      if (modo === "nuevo") {
        const { data, error } = await supabase.from("clients")
          .insert({ business_id: businessId, name: nuevoNombre.trim(), phone: nuevoTel.trim() || null }).select("id").single();
        if (error) throw error;
        clientId = data.id;
      }
      const start = toISO(date, time);
      const end = new Date(new Date(start).getTime() + svc.duration_min * 60000).toISOString();
      const { error } = await supabase.from("appointments").insert({
        business_id: businessId, professional_id: proId, service_id: svc.id, client_id: clientId,
        service_name: svc.name, price: svc.price, starts_at: start, ends_at: end, status: "confirmado", source: "panel",
        notes: modo === "ocasional" ? "Cliente ocasional" : null,
      });
      if (error) throw error;
      toast.success("Turno agendado");
      onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(false); }
  }

  const sinServicios = activos.length === 0;
  return (
    <Sheet open={open} onClose={onClose} title="Nuevo turno"
      footer={sinServicios ? undefined : (
        <Button size="lg" className="w-full" loading={saving} disabled={!listo} onClick={guardar}>
          Agendar{svc ? <span className="num opacity-60 font-medium">· {time} · {money(svc.price)}</span> : null}
        </Button>
      )}>
      {sinServicios ? (
        <div className="text-center py-6">
          <p className="font-semibold">Primero cargá un servicio</p>
          <p className="text-[14px] text-tinta-3 mt-1 mb-5">Para agendar un turno necesitás al menos un servicio activo.</p>
          <Link href="/panel/ajustes/" className={cx(btnBase, btnSize.md, btnVariant.primario)}>Ir a Ajustes</Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <Label>Servicio</Label>
            <div className="flex flex-wrap gap-2">
              {activos.map((s) => <Chip key={s.id} active={serviceId === s.id} onClick={() => setServiceId(s.id)}>{s.name}</Chip>)}
            </div>
            {svc && <p className="text-[13px] text-tinta-3 mt-2.5 num">Dura {duration(svc.duration_min)} · {money(svc.price)}</p>}
          </div>
          {pros.length > 1 && (
            <div>
              <Label>Con quién</Label>
              <div className="flex flex-wrap gap-2">
                {pros.map((p) => <Chip key={p.id} active={proId === p.id} onClick={() => setProId(p.id)}>{p.name}</Chip>)}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Día"><Input type="date" value={date} min={allowPast ? undefined : localDate()} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Hora"><Input type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} className={cx("num", pasado && "!border-mal")} /></Field>
            {pasado && <p role="alert" className="col-span-2 -mt-1 text-[13px] text-mal">Esa hora ya pasó. Para cargar turnos viejos, activá “Permitir cargar turnos pasados” en Ajustes.</p>}
          </div>
          <div>
            <Label>Cliente</Label>
            <Segmented label="Tipo de cliente" value={modo} onChange={(m) => { setModo(m); setClient(null); }}
              options={[{ value: "buscar", label: "De tu base" }, { value: "nuevo", label: "Nuevo" }, { value: "ocasional", label: "Sin datos" }]} />
            <div className="mt-3">
              {modo === "buscar" && (client ? (
                <div className="flex items-center gap-3 bg-tarjeta border border-tinta rounded-[var(--radius-control)] pl-3 pr-2 h-[60px] animate-aparece">
                  <Avatar name={client.name} size={36} />
                  <span className="flex-1 min-w-0"><span className="block font-medium truncate">{client.name}</span>{client.phone && <span className="block text-[13px] text-tinta-3 num">{client.phone}</span>}</span>
                  <Button variant="fantasma" size="sm" onClick={() => setClient(null)}>Cambiar</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="size-[18px] text-tinta-3 absolute left-4 top-[17px] pointer-events-none" />
                    <Input className="pl-11" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o teléfono" aria-label="Buscar cliente" />
                  </div>
                  {clients?.map((c) => (
                    <button key={c.id} type="button" onClick={() => setClient(c)}
                      className="w-full flex items-center gap-3 text-left pl-3 pr-4 h-14 bg-tarjeta border border-linea rounded-[var(--radius-control)] transition-[border-color,transform] duration-150 hover:border-gris active:scale-[0.99]">
                      <Avatar name={c.name} size={32} />
                      <span className="flex-1 font-medium truncate">{c.name}</span>
                      {c.phone && <span className="text-tinta-3 text-[13px] num">{c.phone}</span>}
                    </button>
                  ))}
                  {clients?.length === 0 && (
                    <p className="text-[14px] text-tinta-3 py-2">
                      {q.trim() ? "No hay nadie con ese nombre. " : "Todavía no tenés clientes cargados. "}
                      <button type="button" className="font-medium text-tinta underline underline-offset-4" onClick={() => { setModo("nuevo"); setNuevoNombre(q.trim()); }}>Cargalo como nuevo</button>
                    </p>
                  )}
                </div>
              ))}
              {modo === "nuevo" && (
                <div className="space-y-2 animate-aparece">
                  <Input value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} placeholder="Nombre y apellido" aria-label="Nombre del cliente" autoComplete="off" />
                  <Input inputMode="tel" value={nuevoTel} onChange={(e) => setNuevoTel(e.target.value)} placeholder="Celular (opcional)" aria-label="Celular del cliente" autoComplete="off" />
                  <p className="text-[13px] text-tinta-3">Queda guardado en Clientes con su historial.</p>
                </div>
              )}
              {modo === "ocasional" && <p className="text-[14px] text-tinta-3 animate-aparece">Para alguien de paso: el turno se agenda sin guardar sus datos.</p>}
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/* ---------- Bloquear horario ---------- */
export function BlockSheet({ open, onClose, businessId, defaultDate, defaultProId, professionals = [], soloPro, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; defaultDate: string; onSaved: () => void;
  professionals?: Professional[]; defaultProId?: string | null; soloPro?: string | null;
}) {
  const pros = professionals.filter((p) => p.active && (!soloPro || p.id === soloPro));
  const [quien, setQuien] = useState<string | null>(null); // null = todo el local
  const [date, setDate] = useState(defaultDate);
  const [desde, setDesde] = useState("13:00");
  const [hasta, setHasta] = useState("14:00");
  const [tipo, setTipo] = useState<"rango" | "dia">("rango");
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) { setDate(defaultDate); setMotivo(""); setTipo("rango"); setQuien(soloPro ?? defaultProId ?? null); }
  }, [open, defaultDate, defaultProId, soloPro]);

  const todoElDia = tipo === "dia";
  const mal = !todoElDia && hasta <= desde;

  async function guardar() {
    setSaving(true);
    const { error } = await supabase.from("blocks").insert({
      business_id: businessId, professional_id: quien,
      starts_at: toISO(date, todoElDia ? "00:00" : desde),
      ends_at: todoElDia ? new Date(new Date(toISO(date, "00:00")).getTime() + 86400000).toISOString() : toISO(date, hasta),
      reason: motivo.trim() || null,
    });
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success("Horario bloqueado"); onSaved(); onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Bloquear horario"
      footer={<Button size="lg" className="w-full" loading={saving} disabled={mal || !date} onClick={guardar}>Bloquear</Button>}>
      <div className="space-y-5">
        <p className="text-[14px] text-tinta-3 -mt-1">En ese horario nadie va a poder reservar desde tu link.</p>
        {pros.length > 1 && !soloPro && (
          <div>
            <Label>A quién</Label>
            <div className="flex flex-wrap gap-2">
              <Chip active={quien === null} onClick={() => setQuien(null)}>Todo el local</Chip>
              {pros.map((p) => <Chip key={p.id} active={quien === p.id} onClick={() => setQuien(p.id)}>{p.name}</Chip>)}
            </div>
          </div>
        )}
        <Field label="Día"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Segmented label="Cuánto bloquear" value={tipo} onChange={setTipo} options={[{ value: "rango", label: "Un rato" }, { value: "dia", label: "Todo el día" }]} />
        {!todoElDia && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde"><Input type="time" className="num" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
            <Field label="Hasta" error={mal ? "Tiene que ser después" : null}><Input type="time" className="num" value={hasta} onChange={(e) => setHasta(e.target.value)} /></Field>
          </div>
        )}
        <Field label="Motivo (opcional)"><Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Almuerzo, trámite, feriado…" /></Field>
      </div>
    </Sheet>
  );
}

/* ---------- Cobrar (turno, deuda, cobro suelto o productos) ---------- */
export function CobrarSheet({ open, onClose, businessId, appointment, clientId, suggested, title, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; appointment?: Appointment | null; clientId?: string | null;
  suggested: number; title: string; onSaved: () => void;
}) {
  const { gestor, proId: miPro } = useBusiness();
  const [metodo, setMetodo] = useState<"efectivo" | "transferencia" | "mixto">("efectivo");
  const [monto, setMonto] = useState(0);
  const [efectivo, setEfectivo] = useState(0);
  const [concepto, setConcepto] = useState("");
  const [saving, setSaving] = useState<"cobrar" | "deuda" | null>(null);
  // productos: se venden solos (cobro suelto) o sumados al cobro de un turno
  const [que, setQue] = useState<"monto" | "productos">("monto");
  const [productos, setProductos] = useState<Product[]>([]);
  const [pros, setPros] = useState<Professional[]>([]);
  const [carrito, setCarrito] = useState<Carrito>({});
  const [sumar, setSumar] = useState(false);
  const [vendedor, setVendedor] = useState<string | null>(null);
  const appt = useLast(appointment);
  const a = appointment === undefined ? null : appt;
  const suelto = !a && !clientId;
  const turnoId = appointment?.id, turnoPro = appointment?.professional_id;
  useEffect(() => {
    if (!open) return;
    setMonto(suggested); setEfectivo(Math.round(suggested / 2)); setMetodo("efectivo"); setConcepto(""); setQue("monto"); setCarrito({}); setSumar(false);
    setVendedor(turnoPro ?? miPro ?? null);
    if (clientId && !turnoId) return; // saldar una deuda: sin productos
    loadProducts(businessId).then((p) => setProductos(p.filter((x) => x.active)));
    loadCatalog(businessId).then((c) => setPros(c.professionals.filter((x) => x.active)));
  }, [open, suggested, businessId, clientId, turnoId, turnoPro, miPro]);

  const hayProductos = productos.length > 0 && !(clientId && !a);
  const soloProductos = suelto && que === "productos";
  const conProductos = soloProductos || (!!a && sumar);
  const items = conProductos ? itemsCarrito(carrito) : [];
  const deProductos = conProductos ? totalCarrito(productos, carrito) : 0;
  const base = soloProductos ? 0 : monto;
  const total = base + deProductos;
  const cash = metodo === "efectivo" ? total : metodo === "mixto" ? Math.min(efectivo, total) : 0;
  const transfer = total - cash;

  async function guardar(dejarDeuda = false) {
    setSaving(dejarDeuda ? "deuda" : "cobrar");
    try {
      if (!dejarDeuda && items.length) {
        // con productos, todo va junto por la base: cobro, venta y stock (y el turno queda atendido)
        const { error } = await supabase.rpc("sell", {
          p_business: businessId, p_items: items, p_method: metodo, p_cash: cash, p_transfer: transfer, p_seller: vendedor,
          p_appointment: a?.id ?? null, p_client: null, p_service_amount: base, p_concept: null,
        });
        if (error) throw error;
      } else {
        if (a) {
          const { error } = await supabase.from("appointments").update({ status: "completado" }).eq("id", a.id);
          if (error) throw error;
        }
        if (!dejarDeuda && monto > 0) {
          const { error } = await supabase.from("payments").insert({
            business_id: businessId, appointment_id: a?.id ?? null, client_id: a?.client_id ?? clientId ?? null,
            method: metodo, cash_amount: cash, transfer_amount: transfer,
            concept: a ? a.service_name : suelto ? concepto.trim() || "Cobro suelto" : "Pago de deuda",
          });
          if (error) throw error;
        }
      }
      toast.success(dejarDeuda ? "Quedó anotado como deuda" : `Cobraste ${money(total)}`);
      onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(null); }
  }

  const quienVende = hayProductos && conProductos && gestor && pros.length > 1;
  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<>
        {conProductos && !!a && deProductos > 0 && <p className="text-[13px] text-tinta-3 text-center num -mt-0.5 mb-1">{a.service_name} {money(base)} + productos {money(deProductos)}</p>}
        <Button size="lg" variant="acento" className="w-full" loading={saving === "cobrar"} disabled={total <= 0 || saving === "deuda" || (soloProductos && !items.length)} onClick={() => guardar(false)}>
          Cobrar <span className="num">{money(total)}</span>
        </Button>
        {a?.client_id && (
          <Button variant="fantasma" className="w-full" loading={saving === "deuda"} disabled={saving === "cobrar"} onClick={() => guardar(true)}>
            No pagó: anotar como deuda
          </Button>
        )}
      </>}>
      <div className="space-y-5">
        {a && (
          <div className="flex items-center gap-3 bg-tarjeta border border-linea rounded-2xl p-3.5">
            <Avatar name={a.clients?.name ?? "?"} size={40} />
            <div className="min-w-0">
              <p className="font-medium truncate">{a.clients?.name ?? "Cliente ocasional"}</p>
              <p className="text-[13px] text-tinta-3 truncate num">{a.service_name} · {timeOf(a.starts_at)}</p>
            </div>
          </div>
        )}
        {suelto && hayProductos && (
          <Segmented label="Qué cobrás" value={que} onChange={setQue} options={[{ value: "monto", label: "Un monto" }, { value: "productos", label: "Productos" }]} />
        )}
        {soloProductos ? (
          <div className="text-center py-3" aria-live="polite">
            <span className="eyebrow block mb-1">Total</span>
            <Money value={total} className={cx("block text-[44px] h-[68px] leading-[68px]", total === 0 && "text-gris")} />
          </div>
        ) : (
          <label className="block text-center py-3">
            <span className="eyebrow block mb-1">{conProductos ? "Por el turno" : "Monto"}</span>
            <MoneyInput value={monto} onChange={setMonto} autoComplete="off"
              className="!h-[68px] !text-[44px] font-semibold tracking-[-0.04em] text-center !bg-transparent !border-0 !shadow-none !px-0 caret-acento" />
          </label>
        )}
        {conProductos && (
          <div className="space-y-4 animate-aparece">
            <ElegirProductos productos={productos} value={carrito} onChange={setCarrito} />
            {quienVende && (
              <div>
                <Label>Quién lo vendió</Label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Quién lo vendió">
                  {pros.map((p) => <Chip key={p.id} active={vendedor === p.id} onClick={() => setVendedor(p.id)}>{p.name}</Chip>)}
                  <Chip active={vendedor === null} onClick={() => setVendedor(null)}>El local</Chip>
                </div>
              </div>
            )}
          </div>
        )}
        {!!a && hayProductos && !sumar && (
          <button type="button" onClick={() => setSumar(true)}
            className="w-full flex items-center gap-3 bg-tarjeta border border-dashed border-gris/70 rounded-[var(--radius-control)] pl-3 pr-4 min-h-[52px] text-left text-[15px] font-medium transition-colors hover:border-tinta">
            <span className="size-8 rounded-[10px] bg-hueso grid place-items-center"><Plus className="size-4" /></span> ¿Se lleva un producto?
          </button>
        )}
        <Segmented label="Forma de pago" value={metodo} onChange={setMetodo}
          options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }, { value: "mixto", label: "Mixto" }]} />
        {metodo === "mixto" && (
          <div className="grid grid-cols-2 gap-3 animate-aparece">
            <Field label="En efectivo"><MoneyInput value={Math.min(efectivo, total)} onChange={(n) => setEfectivo(Math.min(n, total))} /></Field>
            <Field label="Por transferencia"><Input disabled className="num" value={money(transfer)} readOnly /></Field>
          </div>
        )}
        {suelto && !soloProductos && <Field label="Concepto (opcional)"><Input value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Seña, propina, venta de mostrador…" /></Field>}
      </div>
    </Sheet>
  );
}

/* ---------- Detalle de turno ---------- */
const TOAST: Record<string, string> = { confirmado: "Turno confirmado", no_asistio: "Anotado: no vino", cancelado: "Turno cancelado" };

export function AppointmentSheet({ appointment, onClose, onCobrar, onReprogramar, onSaved }: {
  appointment: Appointment | null; onClose: () => void; onCobrar: (a: Appointment) => void; onReprogramar?: (a: Appointment) => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const a = useLast(appointment);
  useEffect(() => { if (appointment) setConfirmar(false); }, [appointment]);
  const abierto = useMemo(() => Boolean(a && a.status !== "cancelado" && a.status !== "completado" && a.status !== "no_asistio"), [a]);
  if (!a) return null;

  async function cambiar(s: string) {
    setSaving(s);
    const { error } = await supabase.from("appointments").update({ status: s }).eq("id", a!.id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(TOAST[s] ?? "Guardado"); onSaved(); onClose();
  }

  const wa = waLink(a.clients?.phone);
  return (
    <Sheet open={!!appointment} onClose={onClose} title={a.service_name}
      footer={abierto ? (confirmar ? (
        <div className="space-y-3">
          <p className="text-center font-medium">¿Cancelás este turno?</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirmar(false)}>No, dejarlo</Button>
            <Button variant="peligro" loading={saving === "cancelado"} onClick={() => cambiar("cancelado")}>Sí, cancelar</Button>
          </div>
        </div>
      ) : (
        <>
          <Button size="lg" variant="acento" className="w-full" onClick={() => onCobrar(a)}>Cobrar <span className="num">{money(a.price)}</span></Button>
          <div className="grid grid-cols-2 gap-2">
            {onReprogramar && <Button variant="secundario" onClick={() => onReprogramar(a)}><CalendarClock className="size-4" /> Reprogramar</Button>}
            {a.status === "reservado"
              ? <Button variant="secundario" loading={saving === "confirmado"} onClick={() => cambiar("confirmado")}><Check className="size-4" /> Confirmar</Button>
              : <Button variant="secundario" loading={saving === "no_asistio"} onClick={() => cambiar("no_asistio")}>No vino</Button>}
            <Button variant="fantasma" className={cx("text-mal", onReprogramar && "col-span-2")} onClick={() => setConfirmar(true)}>Cancelar turno</Button>
          </div>
        </>
      )) : undefined}>
      <div className="space-y-3">
        <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-tinta-3 first-letter:uppercase">{dayLong(a.starts_at)}</p>
            <StatusPill status={a.status} />
          </div>
          <p className="num text-[36px] font-semibold tracking-[-0.04em] leading-none mt-2 whitespace-nowrap">{timeOf(a.starts_at)}<span className="text-gris font-medium"> – {timeOf(a.ends_at)}</span></p>
          <dl className="mt-4 pt-4 border-t border-linea grid grid-cols-2 gap-y-3 text-[14px]">
            <div><dt className="text-tinta-3 text-[12px]">Precio</dt><dd className="num font-semibold text-[16px]">{money(a.price)}</dd></div>
            <div><dt className="text-tinta-3 text-[12px]">Origen</dt><dd className="font-medium text-[16px]">{a.source === "web" ? "Reservó online" : "Cargado a mano"}</dd></div>
            {a.professionals?.name && <div><dt className="text-tinta-3 text-[12px]">Atiende</dt><dd className="font-medium text-[16px]">{a.professionals.name}</dd></div>}
          </dl>
          {a.rescheduled_from && <p className="text-[13px] text-tinta-3 mt-4 flex items-center gap-1.5 num"><CalendarClock className="size-4 shrink-0" /><span className="first-letter:uppercase">Reprogramado: antes era el {dayLong(a.rescheduled_from)} a las {timeOf(a.rescheduled_from)}</span></p>}
          {a.notes && <p className="text-[14px] text-tinta-2 mt-4 p-3 rounded-xl bg-hueso">“{a.notes}”</p>}
        </div>

        {a.client_id ? (
          <Link href={`/panel/clientes/?id=${a.client_id}`} className="flex items-center gap-3 bg-tarjeta border border-linea rounded-[var(--radius-card)] p-4 min-h-[68px] transition-colors hover:border-gris">
            <Avatar name={a.clients?.name ?? "?"} size={40} />
            <span className="flex-1 min-w-0">
              <span className="block font-medium truncate">{a.clients?.name ?? "Cliente"}</span>
              <span className="block text-[13px] text-tinta-3 num">{a.clients?.phone ?? "Ver ficha"}</span>
            </span>
            <ChevronRight className="size-5 text-gris" />
          </Link>
        ) : (
          <div className="flex items-center gap-3 bg-tarjeta border border-linea rounded-[var(--radius-card)] p-4">
            <Avatar name="?" size={40} /><span className="font-medium">Cliente ocasional</span>
          </div>
        )}
        {wa && <WhatsAppButton href={wa} className="w-full" />}
      </div>
    </Sheet>
  );
}

/* ---------- Reprogramar: día, con quién y los horarios libres ---------- */
export function ReprogramarSheet({ appointment, onClose, businessId, professionals, soloPro, allowPast, paso = 15, onSaved }: {
  appointment: Appointment | null; onClose: () => void; businessId: string; professionals: Professional[];
  soloPro?: string | null; allowPast?: boolean; paso?: number; onSaved: () => void;
}) {
  const a = useLast(appointment);
  const hoy = localDate();
  const pros = professionals.filter((p) => p.active && (!soloPro || p.id === soloPro));
  const [dia, setDia] = useState(hoy);
  const [proId, setProId] = useState("");
  const [horarios, setHorarios] = useState<Horarios | null>(null);
  const [delDia, setDelDia] = useState<{ turnos: Appointment[]; bloqueos: Block[] } | null>(null);
  const [min, setMin] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const abierto = !!appointment;

  useEffect(() => {
    if (!appointment) return;
    const d = localDate(new Date(appointment.starts_at));
    setDia(d < hoy ? hoy : d); setProId(appointment.professional_id); setMin(null);
    loadHorarios(businessId).then(setHorarios);
  }, [appointment, businessId, hoy]);
  useEffect(() => {
    if (!abierto) return;
    setDelDia(null);
    let vivo = true;
    const from = toISO(dia, "00:00"), to = toISO(addDays(dia, 1), "00:00");
    Promise.all([loadAppointments(businessId, from, to), loadBlocks(businessId, from, to)]).then(([turnos, bloqueos]) => { if (vivo) setDelDia({ turnos, bloqueos }); });
    return () => { vivo = false; };
  }, [abierto, businessId, dia]);

  const dur = a ? Math.round((new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime()) / 60000) : 30;
  const dias = useMemo(() => Array.from({ length: 21 }, (_, i) => addDays(hoy, i)), [hoy]);
  const opciones = useMemo(() => {
    if (!a || !horarios || !delDia || !proId) return null;
    const desde = !allowPast && dia === hoy ? minDelDia(new Date().toISOString(), dia) : 0;
    const actual = a.professional_id === proId && localDate(new Date(a.starts_at)) === dia ? minDelDia(a.starts_at, dia) : -1;
    return libres({ tramos: tramosDe(horarios, proId, dia), dur, paso, desde, ocupados: ocupadosDe(delDia.turnos, delDia.bloqueos, proId, dia, a.id) }).filter((m) => m !== actual);
  }, [a, horarios, delDia, proId, dia, hoy, dur, paso, allowPast]);
  if (!a) return null;

  async function guardar() {
    if (min === null) return;
    setSaving(true);
    const inicio = toISO(dia, aHora(min));
    const cambio = { starts_at: inicio, ends_at: new Date(new Date(inicio).getTime() + dur * 60000).toISOString(), professional_id: proId };
    let { error } = await supabase.from("appointments").update({ ...cambio, rescheduled_from: a!.starts_at }).eq("id", a!.id);
    // base sin la migración 0003: se mueve igual, sin anotar de dónde venía
    if (error?.message.includes("rescheduled_from")) ({ error } = await supabase.from("appointments").update(cambio).eq("id", a!.id));
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success(`Turno movido al ${weekdayShort(dia)} ${dayNum(dia)} a las ${horaCorta(min)}`);
    onSaved(); onClose();
  }

  const grupos = [{ l: "Mañana", h: (opciones ?? []).filter((m) => m < 13 * 60) }, { l: "Tarde", h: (opciones ?? []).filter((m) => m >= 13 * 60) }].filter((g) => g.h.length);
  return (
    <Sheet open={abierto} onClose={onClose} title="Reprogramar turno"
      footer={<Button size="lg" className="w-full" loading={saving} disabled={min === null} onClick={guardar}>
        {min === null ? "Elegí un horario" : <>Mover <span className="num opacity-60 font-medium first-letter:uppercase">· {weekdayShort(dia)} {dayNum(dia)} · {horaCorta(min)}</span></>}
      </Button>}>
      <div className="space-y-5">
        <div className="flex items-center gap-3 bg-tarjeta border border-linea rounded-2xl p-3.5">
          <Avatar name={a.clients?.name ?? "?"} size={40} />
          <div className="min-w-0">
            <p className="font-medium truncate">{a.clients?.name ?? "Cliente ocasional"}</p>
            <p className="text-[13px] text-tinta-3 truncate num">{a.service_name} · {duration(dur)} · ahora {weekdayShort(localDate(new Date(a.starts_at)))} {dayNum(localDate(new Date(a.starts_at)))}, {timeOf(a.starts_at)}</p>
          </div>
        </div>

        <div>
          <Label>Día</Label>
          <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-1 sin-scrollbar snap-x scroll-px-5" role="listbox" aria-label="Día">
            {dias.map((d) => {
              const on = d === dia;
              return (
                <button key={d} type="button" role="option" aria-selected={on} aria-label={dayLong(toISO(d, "12:00"))} onClick={() => { setDia(d); setMin(null); }}
                  className={cx("snap-start shrink-0 w-[54px] h-[64px] rounded-[14px] flex flex-col items-center justify-center gap-0.5 border transition-[background-color,border-color,transform] duration-200 ease-[var(--ease-salida)] active:scale-90",
                    on ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta border-linea hover:border-gris")}>
                  <span className={cx("text-[11px] font-medium capitalize", on ? "text-sobre/60" : "text-tinta-3")}>{d === hoy ? "Hoy" : weekdayShort(d)}</span>
                  <span className="num text-[17px] font-semibold tracking-[-0.02em]">{dayNum(d)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {pros.length > 1 && (
          <div>
            <Label>Con quién</Label>
            <div className="flex flex-wrap gap-2">
              {pros.map((p) => <Chip key={p.id} active={proId === p.id} onClick={() => { setProId(p.id); setMin(null); }}>{p.name}</Chip>)}
            </div>
          </div>
        )}

        <div>
          <Label>Horarios libres</Label>
          {opciones === null ? (
            <div className="grid grid-cols-4 gap-2" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-11 !rounded-[12px]" />)}</div>
          ) : grupos.length === 0 ? (
            <Empty img={ICONO.zzz} title="Ese día no tiene lugar" text="Probá con otro día o con otra persona del equipo." />
          ) : (
            <div className="space-y-4 animate-aparece">
              {grupos.map((g) => (
                <div key={g.l}>
                  <p className="eyebrow mb-2">{g.l}</p>
                  <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={`Horarios de la ${g.l.toLowerCase()}`}>
                    {g.h.map((m) => (
                      <button key={m} type="button" role="radio" aria-checked={min === m} onClick={() => setMin(m)}
                        className={cx("h-11 rounded-[12px] border num font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,transform] duration-150 active:scale-90",
                          min === m ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta border-linea hover:border-gris")}>
                        {horaCorta(m)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Bloqueo: verlo y quitarlo (desde la grilla) ---------- */
export function BloqueoSheet({ bloqueo, onClose, quien, puede = true, onSaved }: {
  bloqueo: Block | null; onClose: () => void; quien?: string; puede?: boolean; onSaved: () => void;
}) {
  const k = useLast(bloqueo);
  const [saving, setSaving] = useState(false);
  if (!k) return null;
  async function quitar() {
    setSaving(true);
    const { error } = await supabase.from("blocks").delete().eq("id", k!.id);
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success("Bloqueo quitado"); onSaved(); onClose();
  }
  const todoElDia = new Date(k.ends_at).getTime() - new Date(k.starts_at).getTime() >= 86400000;
  return (
    <Sheet open={!!bloqueo} onClose={onClose} title="Horario bloqueado"
      footer={puede ? <Button variant="peligro" className="w-full" loading={saving} onClick={quitar}><Trash2 className="size-4" /> Quitar bloqueo</Button> : undefined}>
      <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-5">
        <p className="text-[13px] text-tinta-3 first-letter:uppercase">{dayLong(k.starts_at)}</p>
        <p className="num text-[32px] font-semibold tracking-[-0.04em] leading-none mt-2 whitespace-nowrap">
          {todoElDia ? "Todo el día" : <>{timeOf(k.starts_at)}<span className="text-gris font-medium"> – {timeOf(k.ends_at)}</span></>}
        </p>
        <dl className="mt-4 pt-4 border-t border-linea grid grid-cols-2 gap-y-3">
          <div><dt className="text-tinta-3 text-[12px]">A quién</dt><dd className="font-medium">{quien ?? "Todo el local"}</dd></div>
          <div><dt className="text-tinta-3 text-[12px]">Motivo</dt><dd className="font-medium">{k.reason || "Sin motivo"}</dd></div>
        </dl>
      </div>
      {!puede && <p className="text-[13px] text-tinta-3 mt-3">Este bloqueo es de todo el local: lo quita el dueño o un encargado.</p>}
    </Sheet>
  );
}

/** Todo lo que se hace con un turno: verlo, cobrarlo, reprogramarlo */
export function TurnoAcciones({ turno, onClose, businessId, professionals, soloPro, allowPast, paso, onSaved }: {
  turno: Appointment | null; onClose: () => void; businessId: string; professionals: Professional[];
  soloPro?: string | null; allowPast?: boolean; paso?: number; onSaved: () => void;
}) {
  const [cobrar, setCobrar] = useState<Appointment | null>(null);
  const [mover, setMover] = useState<Appointment | null>(null);
  return (
    <>
      <AppointmentSheet appointment={turno} onClose={onClose} onSaved={onSaved}
        onCobrar={(a) => { onClose(); setCobrar(a); }} onReprogramar={(a) => { onClose(); setMover(a); }} />
      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={businessId} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={onSaved} />
      <ReprogramarSheet appointment={mover} onClose={() => setMover(null)} businessId={businessId} professionals={professionals} soloPro={soloPro} allowPast={allowPast} paso={paso} onSaved={onSaved} />
    </>
  );
}

/* ---------- Fila de turno (Inicio y Agenda) ---------- */
export function TurnoRow({ t, onClick, sub }: { t: Appointment; onClick: () => void; sub?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={cx("w-full flex items-center gap-3 px-4 min-h-[76px] py-3 text-left transition-colors duration-150 hover:bg-hueso/60 active:bg-hueso first:rounded-t-[21px] last:rounded-b-[21px]",
        (t.status === "cancelado" || t.status === "no_asistio") && "opacity-55")}>
      <span className="w-12 shrink-0">
        <span className="num block font-semibold text-[17px] tracking-[-0.02em]">{timeOf(t.starts_at)}</span>
        <span className="num block text-[12px] text-tinta-3">{timeOf(t.ends_at)}</span>
      </span>
      <span className="w-px self-stretch bg-linea" aria-hidden />
      <span className="flex-1 min-w-0">
        <span className="block font-medium truncate">{t.clients?.name ?? "Cliente ocasional"}</span>
        <span className="block text-[13px] text-tinta-3 truncate">{sub ?? t.service_name}</span>
      </span>
      <StatusPill status={t.status} />
    </button>
  );
}


/* ---------- Gastos ---------- */
export const CATEGORIAS = [
  { id: "productos", label: "Productos", icon: ICONO.etiqueta },
  { id: "insumos", label: "Insumos", icon: "/rubros/estetica.webp" },
  { id: "alquiler", label: "Alquiler", icon: ICONO.tienda },
  { id: "servicios", label: "Servicios", icon: ICONO.rayo },
  { id: "sueldos", label: "Sueldos", icon: ICONO.equipo },
  { id: "adelanto", label: "Adelanto", icon: ICONO.moneda },
  { id: "otros", label: "Otros", icon: ICONO.recibo },
] as const;
export const categoria = (id: string) => CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS[CATEGORIAS.length - 1];

/** Anotar un gasto nuevo (o un adelanto a alguien del equipo), o editar / borrar uno que ya está */
export function ExpenseSheet({ open, onClose, businessId, userId, expense, adelantoPara, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; userId?: string; expense?: Expense | null; onSaved: () => void;
  /** abre directo como adelanto para esa persona (desde Sueldos) */
  adelantoPara?: string | null;
}) {
  const hoy = localDate();
  const [monto, setMonto] = useState(0);
  const [concepto, setConcepto] = useState("");
  const [cat, setCat] = useState("insumos");
  const [fecha, setFecha] = useState(hoy);
  const [con, setCon] = useState<"efectivo" | "transferencia">("efectivo");
  const [persona, setPersona] = useState<string | null>(null);
  const [pros, setPros] = useState<Professional[]>([]);
  const [saving, setSaving] = useState<"guardar" | "borrar" | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  // undefined = cerrada; mientras se cierra sigue mostrando lo último (nuevo o el gasto que se editaba)
  const ultimo = useRef<Expense | null>(null);
  if (expense !== undefined) ultimo.current = expense;
  const editando = ultimo.current;
  useEffect(() => {
    if (!open) return;
    setMonto(expense ? Number(expense.amount) : 0); setConcepto(expense?.concept ?? ""); setCat(expense?.category ?? (adelantoPara ? "adelanto" : "insumos"));
    setFecha(expense?.spent_on ?? localDate()); setConfirmar(false);
    setCon(expense?.method === "transferencia" ? "transferencia" : "efectivo"); setPersona(expense?.professional_id ?? adelantoPara ?? null);
    loadCatalog(businessId).then((c) => setPros(c.professionals));
  }, [open, expense, adelantoPara, businessId]);

  const adelanto = cat === "adelanto";
  const quien = pros.find((p) => p.id === persona);
  const texto = concepto.trim() || (adelanto && quien ? `Adelanto a ${quien.name}` : "");
  // lo que ya entró en una liquidación de sueldo no se toca: cambiaría un pago que ya se hizo
  const fijo = !!editando?.payout_id;

  async function guardar() {
    setSaving("guardar");
    const fila: Record<string, unknown> = { amount: monto, concept: texto, category: cat, spent_on: fecha };
    // columnas de la migración 0004: solo viajan cuando hacen falta
    if (adelanto || editando?.professional_id) fila.professional_id = adelanto ? persona : null;
    if (con !== "efectivo" || editando?.method) fila.method = con;
    const { error } = editando
      ? await supabase.from("expenses").update(fila).eq("id", editando.id)
      : await supabase.from("expenses").insert({ ...fila, business_id: businessId, created_by: userId ?? null });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(editando ? "Gasto actualizado" : adelanto ? `Adelanto de ${money(monto)} a ${quien?.name ?? "tu equipo"}` : `Anotaste un gasto de ${money(monto)}`);
    onSaved(); onClose();
  }
  async function borrar() {
    if (!editando) return;
    setSaving("borrar");
    const { error } = await supabase.from("expenses").delete().eq("id", editando.id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Gasto borrado"); onSaved(); onClose();
  }

  const listo = monto > 0 && texto.length >= 2 && !!fecha && (!adelanto || !!persona);
  return (
    <Sheet open={open} onClose={onClose} title={editando ? (fijo ? "Gasto" : "Editar gasto") : adelanto ? "Nuevo adelanto" : "Nuevo gasto"}
      footer={fijo ? undefined : confirmar ? (
        <div className="space-y-3">
          <p className="text-center font-medium">¿Borrás este gasto?</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirmar(false)}>No, dejarlo</Button>
            <Button variant="peligro" loading={saving === "borrar"} onClick={borrar}>Sí, borrar</Button>
          </div>
        </div>
      ) : (
        <>
          <Button size="lg" className="w-full" loading={saving === "guardar"} disabled={!listo} onClick={guardar}>
            {editando ? "Guardar cambios" : <>{adelanto ? "Anotar adelanto" : "Anotar gasto"} <span className="num opacity-60 font-medium">· {money(monto)}</span></>}
          </Button>
          {editando && <Button variant="fantasma" className="w-full text-mal" onClick={() => setConfirmar(true)}><Trash2 className="size-4" /> Borrar gasto</Button>}
        </>
      )}>
      {fijo && editando ? (
        <div className="space-y-4">
          <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-5">
            <p className="text-[13px] text-tinta-3">{categoria(editando.category).label}{quien ? ` · ${quien.name}` : ""}</p>
            <p className="num text-[40px] font-semibold tracking-[-0.04em] leading-none mt-2">{money(editando.amount)}</p>
            <p className="font-medium mt-3">{editando.concept}</p>
          </div>
          <Aviso>Este gasto ya entró en una liquidación de sueldo, así que no se puede cambiar. Lo ves en Sueldos → Historial.</Aviso>
        </div>
      ) : (
        <div className="space-y-5">
          <label className="block text-center py-3">
            <span className="eyebrow block mb-1">Monto</span>
            <MoneyInput value={monto} onChange={setMonto} autoComplete="off"
              className="!h-[68px] !text-[44px] font-semibold tracking-[-0.04em] text-center !bg-transparent !border-0 !shadow-none !px-0 caret-acento" />
          </label>
          <div>
            <Label>Categoría</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Categoría">
              {CATEGORIAS.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</Chip>)}
            </div>
          </div>
          {adelanto && (
            <div className="animate-aparece">
              <Label>¿A quién?</Label>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="A quién le das el adelanto">
                {pros.filter((p) => p.active || p.id === persona).map((p) => <Chip key={p.id} active={persona === p.id} onClick={() => setPersona(p.id)}>{p.name}</Chip>)}
              </div>
              <p className="text-[13px] text-tinta-3 mt-2.5">Se le descuenta solo cuando le liquidás el sueldo.</p>
            </div>
          )}
          <Field label={adelanto ? "Nota (opcional)" : "¿En qué gastaste?"}>
            <Input value={concepto} onChange={(ev) => setConcepto(ev.target.value)} placeholder={adelanto ? (quien ? `Adelanto a ${quien.name}` : "Vale de la semana") : "Tintura, cinta para el cuello, alquiler…"} maxLength={80} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha"><Input type="date" value={fecha} max={hoy} onChange={(ev) => setFecha(ev.target.value)} /></Field>
            <div>
              <span className="block text-[13px] font-medium text-tinta-2 mb-1.5">Pagaste con</span>
              <div role="radiogroup" aria-label="Pagaste con" className="flex h-[52px] p-1 rounded-[14px] bg-hueso-2">
                {(["efectivo", "transferencia"] as const).map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={con === m} onClick={() => setCon(m)}
                    className={cx("flex-1 min-w-0 rounded-[10px] text-[14px] font-medium transition-[background-color,color,box-shadow] duration-200", con === m ? "bg-tarjeta text-tinta shadow-[0_1px_3px_rgba(18,18,18,0.12)]" : "text-tinta-3 hover:text-tinta")}>
                    {m === "efectivo" ? "Efectivo" : "Transf."}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
