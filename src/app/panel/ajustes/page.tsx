"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, LogOut, Paintbrush } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { ROL, useBusiness } from "@/lib/useBusiness";
import { loadCatalog, loadHorarios, type Horarios, type Professional, type Service } from "@/lib/data";
import { aSemana, aTramos, conHorarioPropio, diaMal, type Semana } from "@/lib/agenda";
import { duration } from "@/lib/format";
import { ICONO, RUBROS, rubroIcon } from "@/lib/rubros";
import { Avatar, Button, Card, Field, Icon3D, Img, PageHeader, Seccion, Toggle, inputCls } from "@/components/ui";
import { DIAS, EditorHorario } from "@/components/ajustes/horario-editor";
import { SeccionServicios } from "@/components/ajustes/servicios";
import { SeccionEquipo } from "@/components/ajustes/equipo";

function Select({ label, value, onChange, options, fmt }: { label: string; value: number; onChange: (n: number) => void; options: number[]; fmt: (n: number) => string }) {
  const opts = options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={inputCls}>
        {opts.map((o) => <option key={o} value={o}>{fmt(o)}</option>)}
      </select>
    </Field>
  );
}
const limite = (n: number) => (n === 0 ? "Último momento" : `${n} h antes`);

function Cuenta() {
  const router = useRouter();
  const { user, rol } = useBusiness();
  return (
    <Seccion icon={ICONO.candado} title="Tu cuenta">
      <Card className="p-4 flex items-center gap-3">
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] text-tinta-3">Entraste como {ROL[rol].nombre.toLowerCase()}</span>
          <span className="block font-medium truncate">{user?.email ?? "–"}</span>
        </span>
        <Button variant="secundario" size="sm" onClick={async () => { await supabase.auth.signOut(); router.replace("/ingresar/"); }}>
          <LogOut className="size-4" /> Salir
        </Button>
      </Card>
    </Seccion>
  );
}

/** Lo que ve un profesional: su ficha, su horario y su cuenta. El resto lo maneja el dueño. */
function MiCuenta() {
  const { business, proId } = useBusiness();
  const b = business!;
  const [yo, setYo] = useState<Professional | null>(null);
  const [horarios, setHorarios] = useState<Horarios | null>(null);
  useEffect(() => {
    loadCatalog(b.id).then((c) => setYo(c.professionals.find((p) => p.id === proId) ?? null));
    loadHorarios(b.id).then(setHorarios);
  }, [b.id, proId]);
  const semana = horarios && proId ? aSemana(conHorarioPropio(horarios, proId) ? horarios.pros[proId] : horarios.local) : null;
  return (
    <div className="space-y-9 max-w-[680px]">
      <PageHeader eyebrow={b.name} title="Mi cuenta" />
      <div className="tarjeta-tinta rounded-[var(--radius-card)] flex items-center gap-4 p-4">
        {yo?.photo_url ? <Img src={yo.photo_url} className="size-14 rounded-2xl object-cover" /> : <Avatar name={yo?.name ?? "·"} size={56} className="!rounded-2xl" />}
        <span className="flex-1 min-w-0">
          <span className="block font-semibold tracking-[-0.01em] truncate">{yo?.name ?? "…"}</span>
          <span className="block text-[13px] text-white/60 truncate">Profesional en {b.name}</span>
        </span>
      </div>
      <Seccion icon={ICONO.reloj} title="Tu horario" text={horarios && proId && conHorarioPropio(horarios, proId) ? "Tenés un horario propio." : "Atendés en el horario del local."}>
        <Card className="divide-y divide-linea">
          {DIAS.map(({ n, l }) => (
            <div key={n} className="flex items-center justify-between gap-4 px-4 min-h-[48px] py-2 text-[15px]">
              <span className="font-medium">{l}</span>
              {semana?.[n] ? (
                <span className="num text-right">
                  <span className="block text-tinta-2">{semana[n]!.abre.replace(/^0/, "")} a {semana[n]!.cierra.replace(/^0/, "")}</span>
                  {semana[n]!.recesos.map((r) => <span key={r.desde} className="block text-[13px] text-tinta-3">receso {r.desde.replace(/^0/, "")} a {r.hasta.replace(/^0/, "")}</span>)}
                </span>
              ) : <span className="text-tinta-3">{semana ? "Cerrado" : "…"}</span>}
            </div>
          ))}
        </Card>
        <p className="text-[13px] text-tinta-3 mt-2.5 px-1">Si necesitás cambiarlo, pedíselo al dueño o a un encargado. Para un rato puntual, bloqueá el horario desde la Agenda.</p>
      </Seccion>
      <Cuenta />
    </div>
  );
}

export default function Ajustes() {
  const { business, gestor, reload } = useBusiness();
  const b = business!;
  const [services, setServices] = useState<Service[] | null>(null);
  const [pros, setPros] = useState<Professional[]>([]);
  const [horarios, setHorarios] = useState<Horarios>({ local: [], pros: {} });
  const [semana, setSemana] = useState<Semana>({});
  const [guardada, setGuardada] = useState("");
  const [reglas, setReglas] = useState({
    online_booking: b.online_booking ?? true, autoconfirm: b.autoconfirm, block_if_debt: b.block_if_debt, require_email: b.require_email,
    min_advance_minutes: b.min_advance_minutes, days_ahead: b.days_ahead, cancel_limit_hours: b.cancel_limit_hours,
    reschedule_limit_hours: b.reschedule_limit_hours ?? 2, allow_past: b.allow_past ?? false,
  });
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [c, h] = await Promise.all([loadCatalog(b.id), loadHorarios(b.id)]);
    setServices(c.services); setPros(c.professionals); setHorarios(h);
    const s = aSemana(h.local);
    setSemana(s); setGuardada(JSON.stringify(s));
  }, [b.id]);
  useEffect(() => { if (gestor) load(); }, [load, gestor]);

  const horasMal = useMemo(() => Object.values(semana).some((d) => d && diaMal(d)), [semana]);
  const horasCambiadas = guardada !== "" && JSON.stringify(semana) !== guardada;
  if (!gestor) return <MiCuenta />;

  async function guardarReglas() {
    setSaving("reglas");
    const { error } = await supabase.from("businesses").update(reglas).eq("id", b.id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Guardado"); reload();
  }
  async function guardarHorarios() {
    setSaving("hours");
    const del = await supabase.from("business_hours").delete().eq("business_id", b.id);
    if (del.error) { setSaving(null); return toast.error(errorMsg(del.error)); }
    const rows = aTramos(semana).map((h) => ({ ...h, business_id: b.id }));
    const { error } = rows.length ? await supabase.from("business_hours").insert(rows) : { error: null };
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Horarios guardados"); load();
  }

  const reglasCambiadas = JSON.stringify(reglas) !== JSON.stringify({
    online_booking: b.online_booking ?? true, autoconfirm: b.autoconfirm, block_if_debt: b.block_if_debt, require_email: b.require_email,
    min_advance_minutes: b.min_advance_minutes, days_ahead: b.days_ahead, cancel_limit_hours: b.cancel_limit_hours,
    reschedule_limit_hours: b.reschedule_limit_hours ?? 2, allow_past: b.allow_past ?? false,
  });
  const conPropio = pros.filter((p) => p.active && conHorarioPropio(horarios, p.id));
  return (
    <div className="space-y-9 max-w-[680px]">
      <PageHeader eyebrow="Ajustes" title="Tu negocio" />

      <div className="tarjeta-tinta rounded-[var(--radius-card)] overflow-hidden">
        <div className="flex items-center gap-4 p-4">
          <span className="size-14 rounded-2xl bg-white/10 grid place-items-center shrink-0 overflow-hidden">
            {b.logo_url ? <Img src={b.logo_url} className="size-full object-cover" /> : <Icon3D src={rubroIcon(b.rubro)} size={38} />}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold tracking-[-0.01em] truncate">{b.name}</span>
            <span className="block text-[13px] text-white/60 truncate">{RUBROS.find((r) => r.id === b.rubro)?.label ?? "Negocio"} · /r/{b.slug}</span>
          </span>
        </div>
        <div className="grid grid-cols-2 border-t border-white/10 divide-x divide-white/10 text-[14px] font-semibold">
          <Link href="/panel/sitio/" className="h-12 flex items-center justify-center gap-2 hover:bg-white/5 transition-colors"><Paintbrush className="size-4 text-acento" /> Editar mi sitio</Link>
          <a href={`/r/${b.slug}`} target="_blank" rel="noreferrer" className="h-12 flex items-center justify-center gap-1.5 hover:bg-white/5 transition-colors">Ver web <ArrowUpRight className="size-4" /></a>
        </div>
      </div>

      <Seccion id="servicios" icon={ICONO.etiqueta} title="Servicios" text="Lo que se puede reservar, con su precio y duración.">
        <SeccionServicios businessId={b.id} services={services} onChange={load} />
      </Seccion>

      <Seccion id="equipo" icon={ICONO.equipo} title="Equipo" text="Quiénes atienden, su horario y qué puede ver cada uno.">
        <SeccionEquipo businessId={b.id} pros={pros} horarios={horarios} onChange={load} />
      </Seccion>

      <Seccion id="horarios" icon={ICONO.reloj} title="Horarios" text="Cuándo se puede reservar. Si cortás al mediodía, añadí un receso.">
        <Card className="overflow-hidden">
          <EditorHorario value={semana} onChange={setSemana} />
          <div className="p-4 border-t border-linea">
            <Button className="w-full" loading={saving === "hours"} disabled={horasMal || !horasCambiadas} onClick={guardarHorarios}>{horasCambiadas ? "Guardar horarios" : "Horarios guardados"}</Button>
          </div>
        </Card>
        {conPropio.length > 0 && (
          <p className="text-[13px] text-tinta-3 mt-2.5 px-1">
            {conPropio.map((p) => p.name).join(", ")} {conPropio.length === 1 ? "tiene" : "tienen"} horario propio: se cambia desde su ficha, en Equipo.
          </p>
        )}
      </Seccion>

      <Seccion id="reservas" icon={ICONO.mundo} title="Reservas online" text="Las reglas de tu link.">
        <Card className="px-4 divide-y divide-linea">
          <Toggle on={reglas.online_booking} onChange={(v) => setReglas({ ...reglas, online_booking: v })} label="Recibir reservas online"
            hint={reglas.online_booking ? "Tus clientes sacan turno solos desde tu web." : "Apagado: tu web muestra los servicios y un botón para escribirte por WhatsApp."} />
          <Toggle on={reglas.autoconfirm} onChange={(v) => setReglas({ ...reglas, autoconfirm: v })} label="Confirmar solo" hint="Apagado, cada reserva queda a confirmar hasta que la aceptes." />
          <Toggle on={reglas.block_if_debt} onChange={(v) => setReglas({ ...reglas, block_if_debt: v })} label="Frenar a quien debe" hint="Si un cliente tiene deuda, no puede reservar hasta saldarla." />
          <Toggle on={reglas.require_email} onChange={(v) => setReglas({ ...reglas, require_email: v })} label="Pedir mail" hint="Además del nombre y el celular." />
          <div className="py-4 grid grid-cols-2 gap-3">
            <Select label="Anticipación mínima" value={reglas.min_advance_minutes} onChange={(n) => setReglas({ ...reglas, min_advance_minutes: n })}
              options={[0, 30, 60, 120, 240, 720, 1440]} fmt={(n) => (n === 0 ? "Sin mínimo" : duration(n))} />
            <Select label="Se reserva hasta" value={reglas.days_ahead} onChange={(n) => setReglas({ ...reglas, days_ahead: n })}
              options={[7, 14, 21, 30, 60]} fmt={(n) => `${n} días adelante`} />
            <Select label="El cliente cancela hasta" value={reglas.cancel_limit_hours} onChange={(n) => setReglas({ ...reglas, cancel_limit_hours: n })}
              options={[0, 1, 2, 6, 12, 24, 48]} fmt={limite} />
            <Select label="El cliente reprograma hasta" value={reglas.reschedule_limit_hours} onChange={(n) => setReglas({ ...reglas, reschedule_limit_hours: n })}
              options={[0, 1, 2, 6, 12, 24, 48]} fmt={limite} />
          </div>
        </Card>
      </Seccion>

      <Seccion id="agenda" icon={ICONO.calendario} title="Agenda" text="Cómo cargan turnos vos y tu equipo.">
        <Card className="px-4">
          <Toggle on={reglas.allow_past} onChange={(v) => setReglas({ ...reglas, allow_past: v })} label="Permitir cargar turnos pasados"
            hint="Para anotar después lo que ya atendiste. Apagado, solo se agenda de ahora en adelante." />
        </Card>
        <Button className="w-full mt-4" loading={saving === "reglas"} disabled={!reglasCambiadas} onClick={guardarReglas}>{reglasCambiadas ? "Guardar reglas" : "Reglas guardadas"}</Button>
      </Seccion>

      <Cuenta />
    </div>
  );
}
