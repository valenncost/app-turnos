"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, ChevronRight, Search, Trash2 } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { duration, localDate, money, toISO, timeOf, dayLong, waLink } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import type { Appointment, Client, Expense, Professional, Service } from "@/lib/data";
import { Avatar, Button, Chip, Field, Input, MoneyInput, Segmented, Sheet, StatusPill, WhatsAppButton, btnBase, btnSize, btnVariant, cx, useLast } from "./ui";

const Label = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] font-medium text-tinta-2 mb-2">{children}</p>;

/* ---------- Nuevo turno ---------- */
export function NewAppointmentSheet({ open, onClose, businessId, professionals, services, defaultDate, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; professionals: Professional[]; services: Service[]; defaultDate: string; onSaved: () => void;
}) {
  const activos = services.filter((s) => s.active);
  const pros = professionals.filter((p) => p.active);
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
    setDate(defaultDate); setServiceId(activos[0]?.id ?? ""); setProId(pros[0]?.id ?? "");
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
  const listo = Boolean(svc && proId && date && time && (modo === "ocasional" || (modo === "buscar" && client) || (modo === "nuevo" && nuevoNombre.trim().length >= 2)));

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
            <Field label="Día"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Hora"><Input type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} className="num" /></Field>
          </div>
          <div>
            <Label>Cliente</Label>
            <Segmented label="Tipo de cliente" value={modo} onChange={(m) => { setModo(m); setClient(null); }}
              options={[{ value: "buscar", label: "De tu base" }, { value: "nuevo", label: "Nuevo" }, { value: "ocasional", label: "Sin datos" }]} />
            <div className="mt-3">
              {modo === "buscar" && (client ? (
                <div className="flex items-center gap-3 bg-white border border-tinta rounded-[var(--radius-control)] pl-3 pr-2 h-[60px] animate-aparece">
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
                      className="w-full flex items-center gap-3 text-left pl-3 pr-4 h-14 bg-white border border-linea rounded-[var(--radius-control)] transition-[border-color,transform] duration-150 hover:border-gris active:scale-[0.99]">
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
export function BlockSheet({ open, onClose, businessId, defaultDate, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; defaultDate: string; onSaved: () => void;
}) {
  const [date, setDate] = useState(defaultDate);
  const [desde, setDesde] = useState("13:00");
  const [hasta, setHasta] = useState("14:00");
  const [tipo, setTipo] = useState<"rango" | "dia">("rango");
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setDate(defaultDate); setMotivo(""); setTipo("rango"); } }, [open, defaultDate]);

  const todoElDia = tipo === "dia";
  const mal = !todoElDia && hasta <= desde;

  async function guardar() {
    setSaving(true);
    const { error } = await supabase.from("blocks").insert({
      business_id: businessId,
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

/* ---------- Cobrar (turno, deuda o cobro suelto) ---------- */
export function CobrarSheet({ open, onClose, businessId, appointment, clientId, suggested, title, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; appointment?: Appointment | null; clientId?: string | null;
  suggested: number; title: string; onSaved: () => void;
}) {
  const [metodo, setMetodo] = useState<"efectivo" | "transferencia" | "mixto">("efectivo");
  const [monto, setMonto] = useState(0);
  const [efectivo, setEfectivo] = useState(0);
  const [concepto, setConcepto] = useState("");
  const [saving, setSaving] = useState<"cobrar" | "deuda" | null>(null);
  const appt = useLast(appointment);
  useEffect(() => { if (open) { setMonto(suggested); setEfectivo(Math.round(suggested / 2)); setMetodo("efectivo"); setConcepto(""); } }, [open, suggested]);

  const a = appointment === undefined ? null : appt;
  const cash = metodo === "efectivo" ? monto : metodo === "mixto" ? Math.min(efectivo, monto) : 0;
  const transfer = monto - cash;
  const suelto = !a && !clientId;

  async function guardar(dejarDeuda = false) {
    setSaving(dejarDeuda ? "deuda" : "cobrar");
    try {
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
      toast.success(dejarDeuda ? "Quedó anotado como deuda" : `Cobraste ${money(monto)}`);
      onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(null); }
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<>
        <Button size="lg" variant="acento" className="w-full" loading={saving === "cobrar"} disabled={monto <= 0 || saving === "deuda"} onClick={() => guardar(false)}>
          Cobrar <span className="num">{money(monto)}</span>
        </Button>
        {a?.client_id && (
          <Button variant="fantasma" className="w-full" loading={saving === "deuda"} disabled={saving === "cobrar"} onClick={() => guardar(true)}>
            No pagó: anotar como deuda
          </Button>
        )}
      </>}>
      <div className="space-y-5">
        {a && (
          <div className="flex items-center gap-3 bg-white border border-linea rounded-2xl p-3.5">
            <Avatar name={a.clients?.name ?? "?"} size={40} />
            <div className="min-w-0">
              <p className="font-medium truncate">{a.clients?.name ?? "Cliente ocasional"}</p>
              <p className="text-[13px] text-tinta-3 truncate num">{a.service_name} · {timeOf(a.starts_at)}</p>
            </div>
          </div>
        )}
        <label className="block text-center py-3">
          <span className="eyebrow block mb-1">Monto</span>
          <MoneyInput value={monto} onChange={setMonto} autoComplete="off"
            className="!h-[68px] !text-[44px] font-semibold tracking-[-0.04em] text-center !bg-transparent !border-0 !shadow-none !px-0 caret-acento" />
        </label>
        <Segmented label="Forma de pago" value={metodo} onChange={setMetodo}
          options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }, { value: "mixto", label: "Mixto" }]} />
        {metodo === "mixto" && (
          <div className="grid grid-cols-2 gap-3 animate-aparece">
            <Field label="En efectivo"><MoneyInput value={efectivo} onChange={(n) => setEfectivo(Math.min(n, monto))} /></Field>
            <Field label="Por transferencia"><Input disabled className="num" value={money(transfer)} readOnly /></Field>
          </div>
        )}
        {suelto && <Field label="Concepto (opcional)"><Input value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Venta de producto, seña…" /></Field>}
      </div>
    </Sheet>
  );
}

/* ---------- Detalle de turno ---------- */
const TOAST: Record<string, string> = { confirmado: "Turno confirmado", no_asistio: "Anotado: no vino", cancelado: "Turno cancelado" };

export function AppointmentSheet({ appointment, onClose, onCobrar, onSaved }: {
  appointment: Appointment | null; onClose: () => void; onCobrar: (a: Appointment) => void; onSaved: () => void;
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
            {a.status === "reservado"
              ? <Button variant="secundario" loading={saving === "confirmado"} onClick={() => cambiar("confirmado")}><Check className="size-4" /> Confirmar</Button>
              : <Button variant="secundario" loading={saving === "no_asistio"} onClick={() => cambiar("no_asistio")}>No vino</Button>}
            <Button variant="fantasma" className="text-mal" onClick={() => setConfirmar(true)}>Cancelar turno</Button>
          </div>
        </>
      )) : undefined}>
      <div className="space-y-3">
        <div className="bg-white border border-linea rounded-[var(--radius-card)] p-5">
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
          {a.notes && <p className="text-[14px] text-tinta-2 mt-4 p-3 rounded-xl bg-hueso">“{a.notes}”</p>}
        </div>

        {a.client_id ? (
          <Link href={`/panel/clientes/?id=${a.client_id}`} className="flex items-center gap-3 bg-white border border-linea rounded-[var(--radius-card)] p-4 min-h-[68px] transition-colors hover:border-gris">
            <Avatar name={a.clients?.name ?? "?"} size={40} />
            <span className="flex-1 min-w-0">
              <span className="block font-medium truncate">{a.clients?.name ?? "Cliente"}</span>
              <span className="block text-[13px] text-tinta-3 num">{a.clients?.phone ?? "Ver ficha"}</span>
            </span>
            <ChevronRight className="size-5 text-gris" />
          </Link>
        ) : (
          <div className="flex items-center gap-3 bg-white border border-linea rounded-[var(--radius-card)] p-4">
            <Avatar name="?" size={40} /><span className="font-medium">Cliente ocasional</span>
          </div>
        )}
        {wa && <WhatsAppButton href={wa} className="w-full" />}
      </div>
    </Sheet>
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
  { id: "otros", label: "Otros", icon: ICONO.recibo },
] as const;
export const categoria = (id: string) => CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS[CATEGORIAS.length - 1];

/** Anotar un gasto nuevo, o editar / borrar uno que ya está */
export function ExpenseSheet({ open, onClose, businessId, userId, expense, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; userId?: string; expense?: Expense | null; onSaved: () => void;
}) {
  const hoy = localDate();
  const [monto, setMonto] = useState(0);
  const [concepto, setConcepto] = useState("");
  const [cat, setCat] = useState("insumos");
  const [fecha, setFecha] = useState(hoy);
  const [saving, setSaving] = useState<"guardar" | "borrar" | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  // undefined = cerrada; mientras se cierra sigue mostrando lo último (nuevo o el gasto que se editaba)
  const ultimo = useRef<Expense | null>(null);
  if (expense !== undefined) ultimo.current = expense;
  const editando = ultimo.current;
  useEffect(() => {
    if (!open) return;
    setMonto(expense ? Number(expense.amount) : 0); setConcepto(expense?.concept ?? ""); setCat(expense?.category ?? "insumos");
    setFecha(expense?.spent_on ?? localDate()); setConfirmar(false);
  }, [open, expense]);

  async function guardar() {
    setSaving("guardar");
    const fila = { amount: monto, concept: concepto.trim(), category: cat, spent_on: fecha };
    const { error } = editando
      ? await supabase.from("expenses").update(fila).eq("id", editando.id)
      : await supabase.from("expenses").insert({ ...fila, business_id: businessId, created_by: userId ?? null });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(editando ? "Gasto actualizado" : `Anotaste un gasto de ${money(monto)}`);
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

  return (
    <Sheet open={open} onClose={onClose} title={editando ? "Editar gasto" : "Nuevo gasto"}
      footer={confirmar ? (
        <div className="space-y-3">
          <p className="text-center font-medium">¿Borrás este gasto?</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirmar(false)}>No, dejarlo</Button>
            <Button variant="peligro" loading={saving === "borrar"} onClick={borrar}>Sí, borrar</Button>
          </div>
        </div>
      ) : (
        <>
          <Button size="lg" className="w-full" loading={saving === "guardar"} disabled={monto <= 0 || concepto.trim().length < 2 || !fecha} onClick={guardar}>
            {editando ? "Guardar cambios" : <>Anotar gasto <span className="num opacity-60 font-medium">· {money(monto)}</span></>}
          </Button>
          {editando && <Button variant="fantasma" className="w-full text-mal" onClick={() => setConfirmar(true)}><Trash2 className="size-4" /> Borrar gasto</Button>}
        </>
      )}>
      <div className="space-y-5">
        <label className="block text-center py-3">
          <span className="eyebrow block mb-1">Monto</span>
          <MoneyInput value={monto} onChange={setMonto} autoComplete="off"
            className="!h-[68px] !text-[44px] font-semibold tracking-[-0.04em] text-center !bg-transparent !border-0 !shadow-none !px-0 caret-acento" />
        </label>
        <Field label="¿En qué gastaste?"><Input value={concepto} onChange={(ev) => setConcepto(ev.target.value)} placeholder="Tintura, cinta para el cuello, alquiler…" maxLength={80} /></Field>
        <div>
          <Label>Categoría</Label>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Categoría">
            {CATEGORIAS.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</Chip>)}
          </div>
        </div>
        <Field label="Fecha"><Input type="date" value={fecha} max={hoy} onChange={(ev) => setFecha(ev.target.value)} /></Field>
      </div>
    </Sheet>
  );
}
