"use client";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Search, UserPlus } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { duration, money, toISO, timeOf, STATUS_LABEL } from "@/lib/format";
import type { Appointment, Client, Professional, Service } from "@/lib/data";
import { Button, Chip, Field, Input, Sheet, cx } from "./ui";

/* ---------- Nuevo turno ---------- */
export function NewAppointmentSheet({ open, onClose, businessId, professionals, services, defaultDate, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; professionals: Professional[]; services: Service[]; defaultDate: string; onSaved: () => void;
}) {
  const activos = services.filter((s) => s.active);
  const [serviceId, setServiceId] = useState("");
  const [proId, setProId] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("10:00");
  const [q, setQ] = useState("");
  const [clients, setClients] = useState<Client[]>([]);
  const [client, setClient] = useState<Client | null>(null);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoTel, setNuevoTel] = useState("");
  const [ocasional, setOcasional] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDate(defaultDate); setServiceId(activos[0]?.id ?? ""); setProId(professionals[0]?.id ?? "");
    setClient(null); setQ(""); setNuevoNombre(""); setNuevoTel(""); setOcasional(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      let qb = supabase.from("clients").select("*").eq("business_id", businessId).order("name").limit(6);
      if (q.trim()) qb = qb.or(`name.ilike.%${q.trim()}%,phone.ilike.%${q.trim()}%`);
      const { data } = await qb;
      setClients((data ?? []) as Client[]);
    }, 200);
    return () => clearTimeout(t);
  }, [q, open, businessId]);

  const svc = activos.find((s) => s.id === serviceId);

  async function guardar() {
    if (!svc) return toast.error("Elegí un servicio");
    setSaving(true);
    try {
      let clientId = client?.id ?? null;
      if (!clientId && !ocasional && nuevoNombre.trim()) {
        const { data, error } = await supabase.from("clients")
          .insert({ business_id: businessId, name: nuevoNombre.trim(), phone: nuevoTel.trim() || null }).select("id").single();
        if (error) throw error;
        clientId = data.id;
      }
      if (!clientId && !ocasional) throw new Error("Elegí un cliente o marcá 'Ocasional'");
      const start = toISO(date, time);
      const end = new Date(new Date(start).getTime() + svc.duration_min * 60000).toISOString();
      const { error } = await supabase.from("appointments").insert({
        business_id: businessId, professional_id: proId, service_id: svc.id, client_id: clientId,
        service_name: svc.name, price: svc.price, starts_at: start, ends_at: end, status: "confirmado", source: "panel",
        notes: ocasional ? "Cliente ocasional" : null,
      });
      if (error) throw error;
      toast.success("Turno agendado");
      onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(false); }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Nuevo turno">
      <div className="space-y-5">
        <div>
          <p className="text-[13px] font-medium text-tinta-2 mb-2">Servicio</p>
          <div className="flex flex-wrap gap-2">
            {activos.map((s) => <Chip key={s.id} active={serviceId === s.id} onClick={() => setServiceId(s.id)}>{s.name}</Chip>)}
          </div>
          {svc && <p className="text-[13px] text-gris mt-2 num">{duration(svc.duration_min)} · {money(svc.price)}</p>}
        </div>
        {professionals.length > 1 && (
          <div>
            <p className="text-[13px] font-medium text-tinta-2 mb-2">Con quién</p>
            <div className="flex flex-wrap gap-2">
              {professionals.filter((p) => p.active).map((p) => <Chip key={p.id} active={proId === p.id} onClick={() => setProId(p.id)}>{p.name}</Chip>)}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Día"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Hora"><Input type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[13px] font-medium text-tinta-2">Cliente</p>
            <button onClick={() => { setOcasional(!ocasional); setClient(null); }}
              className={cx("text-[13px] font-medium px-3 h-8 rounded-full border", ocasional ? "bg-tinta text-white border-tinta" : "border-linea bg-white")}>
              Ocasional
            </button>
          </div>
          {!ocasional && (client ? (
            <div className="flex items-center justify-between bg-white border border-tinta rounded-xl px-4 h-12">
              <span className="font-medium">{client.name}</span>
              <button className="text-[13px] text-tinta-2 underline" onClick={() => setClient(null)}>Cambiar</button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search className="size-4 text-gris absolute left-4 top-4" />
                <Input className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o teléfono" />
              </div>
              {clients.map((c) => (
                <button key={c.id} onClick={() => setClient(c)} className="w-full text-left px-4 py-3 bg-white border border-linea rounded-xl">
                  <span className="font-medium">{c.name}</span>{c.phone && <span className="text-gris text-[13px]"> · {c.phone}</span>}
                </button>
              ))}
              <div className="bg-white border border-dashed border-linea rounded-xl p-3 space-y-2">
                <p className="text-[13px] font-medium flex items-center gap-2"><UserPlus className="size-4" /> Cliente nuevo</p>
                <Input value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} placeholder="Nombre" />
                <Input inputMode="tel" value={nuevoTel} onChange={(e) => setNuevoTel(e.target.value)} placeholder="Teléfono (opcional)" />
              </div>
            </div>
          ))}
        </div>
        <Button size="lg" className="w-full" loading={saving} onClick={guardar}>Agendar turno</Button>
      </div>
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
  const [todoElDia, setTodoElDia] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setDate(defaultDate); }, [open, defaultDate]);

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
    <Sheet open={open} onClose={onClose} title="Bloquear horario">
      <div className="space-y-4">
        <Field label="Día"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <div className="flex gap-2">
          <Chip active={!todoElDia} onClick={() => setTodoElDia(false)}>Un rango</Chip>
          <Chip active={todoElDia} onClick={() => setTodoElDia(true)}>Todo el día</Chip>
        </div>
        {!todoElDia && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde"><Input type="time" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
            <Field label="Hasta"><Input type="time" value={hasta} onChange={(e) => setHasta(e.target.value)} /></Field>
          </div>
        )}
        <Field label="Motivo (opcional)"><Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Almuerzo, trámite…" /></Field>
        <p className="text-[13px] text-gris">En ese horario no se va a poder reservar desde la web.</p>
        <Button size="lg" className="w-full" loading={saving} onClick={guardar}>Bloquear</Button>
      </div>
    </Sheet>
  );
}

/* ---------- Cobrar (turno o deuda) ---------- */
export function CobrarSheet({ open, onClose, businessId, appointment, clientId, suggested, title, onSaved }: {
  open: boolean; onClose: () => void; businessId: string; appointment?: Appointment | null; clientId?: string | null;
  suggested: number; title: string; onSaved: () => void;
}) {
  const [metodo, setMetodo] = useState<"efectivo" | "transferencia" | "mixto">("efectivo");
  const [monto, setMonto] = useState(0);
  const [efectivo, setEfectivo] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setMonto(suggested); setEfectivo(suggested); setMetodo("efectivo"); } }, [open, suggested]);

  const cash = metodo === "efectivo" ? monto : metodo === "mixto" ? Math.min(efectivo, monto) : 0;
  const transfer = monto - cash;

  async function guardar(dejarDeuda = false) {
    setSaving(true);
    try {
      if (appointment) {
        const { error } = await supabase.from("appointments").update({ status: "completado" }).eq("id", appointment.id);
        if (error) throw error;
      }
      if (!dejarDeuda && monto > 0) {
        const { error } = await supabase.from("payments").insert({
          business_id: businessId, appointment_id: appointment?.id ?? null, client_id: appointment?.client_id ?? clientId ?? null,
          method: metodo, cash_amount: cash, transfer_amount: transfer,
          concept: appointment ? appointment.service_name : "Pago de deuda",
        });
        if (error) throw error;
      }
      toast.success(dejarDeuda ? "Quedó como deuda en la ficha del cliente" : `Cobrado ${money(monto)}`);
      onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(false); }
  }

  const tieneCliente = Boolean(appointment?.client_id);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="space-y-5">
        {appointment && (
          <div className="bg-white border border-linea rounded-2xl p-4">
            <p className="font-medium">{appointment.service_name}</p>
            <p className="text-[13px] text-gris">{appointment.clients?.name ?? "Cliente ocasional"} · {timeOf(appointment.starts_at)}</p>
          </div>
        )}
        <Field label="Monto">
          <Input inputMode="numeric" className="num text-[22px] font-semibold h-14" value={monto ? money(monto) : ""}
            onChange={(e) => setMonto(Number(e.target.value.replace(/\D/g, "")))} placeholder="$0" />
        </Field>
        <div className="flex gap-2">
          {(["efectivo", "transferencia", "mixto"] as const).map((m) => (
            <Chip key={m} active={metodo === m} onClick={() => setMetodo(m)}>{m[0].toUpperCase() + m.slice(1)}</Chip>
          ))}
        </div>
        {metodo === "mixto" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="En efectivo"><Input inputMode="numeric" className="num" value={efectivo || ""} onChange={(e) => setEfectivo(Number(e.target.value.replace(/\D/g, "")))} /></Field>
            <Field label="Por transferencia"><Input disabled className="num" value={money(transfer)} /></Field>
          </div>
        )}
        <Button size="lg" className="w-full" loading={saving} disabled={monto <= 0} onClick={() => guardar(false)}>Cobrar {money(monto)}</Button>
        {appointment && tieneCliente && (
          <Button variant="secundario" className="w-full" disabled={saving} onClick={() => guardar(true)}>
            No pagó ahora: dejar como deuda
          </Button>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- Detalle de turno ---------- */
export function AppointmentSheet({ appointment, onClose, onCobrar, onSaved }: {
  appointment: Appointment | null; onClose: () => void; onCobrar: (a: Appointment) => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState<string | null>(null);
  const a = appointment;
  const acciones = useMemo(() => {
    if (!a) return [];
    if (a.status === "cancelado" || a.status === "completado") return [];
    return [
      ...(a.status === "reservado" ? [{ s: "confirmado", l: "Confirmar" }] : []),
      { s: "no_asistio", l: "No vino" },
      { s: "cancelado", l: "Cancelar turno" },
    ];
  }, [a]);
  if (!a) return null;

  async function cambiar(s: string) {
    setSaving(s);
    const { error } = await supabase.from("appointments").update({ status: s }).eq("id", a!.id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(STATUS_LABEL[s]); onSaved(); onClose();
  }

  const wa = a.clients?.phone ? `https://wa.me/${a.clients.phone.replace(/\D/g, "").replace(/^0/, "549")}` : null;
  return (
    <Sheet open={!!a} onClose={onClose} title={a.service_name}>
      <div className="space-y-4">
        <div className="bg-white border border-linea rounded-2xl p-4 space-y-1">
          <p className="num text-[22px] font-semibold">{timeOf(a.starts_at)} – {timeOf(a.ends_at)}</p>
          <p className="text-tinta-2">{a.clients?.name ?? "Cliente ocasional"}{a.professionals?.name ? ` · con ${a.professionals.name}` : ""}</p>
          <p className="text-tinta-2 num">{money(a.price)} · {STATUS_LABEL[a.status]}{a.source === "web" ? " · reservó por la web" : ""}</p>
          {a.notes && <p className="text-[14px] text-gris pt-1">{a.notes}</p>}
        </div>
        {a.status !== "cancelado" && a.status !== "completado" && (
          <Button size="lg" className="w-full" onClick={() => onCobrar(a)}>Cobrar</Button>
        )}
        {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center rounded-full bg-white border border-linea font-medium">Escribirle por WhatsApp</a>}
        <div className="grid grid-cols-2 gap-2">
          {acciones.map((x) => (
            <Button key={x.s} variant={x.s === "cancelado" ? "peligro" : "secundario"} loading={saving === x.s} onClick={() => cambiar(x.s)}>{x.l}</Button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

