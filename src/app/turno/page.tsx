"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, MapPin } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { addDays, dayLong, dayNum, localDate, money, timeOf, waLink, weekdayShort } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Brand, Button, Card, Chip, Empty, FullMessage, Icon3D, Sheet, Skeleton, StatusPill, btnBase, btnSize, btnVariant, cx, WhatsAppButton } from "@/components/ui";
import { AgregarAlCalendario } from "@/components/reserva";
import { TarjetaEnTurno } from "@/components/sellos";
import { MarcaLink } from "@/components/marca";
import type { TarjetaMini } from "@/lib/data";

type Turno = {
  service: string; price: number; starts_at: string; ends_at: string; status: string; professional: string;
  business: string; slug: string; address: string | null; whatsapp: string | null; cancel_limit_hours: number;
  // migración 0003
  professional_id?: string; reschedule_limit_hours?: number; days_ahead?: number; professionals?: { id: string; name: string }[];
  // migración 0004: tarjeta de sellos del cliente (si el negocio la tiene activa)
  brand_color?: string | null; card?: TarjetaMini | null;
};
type Slot = { starts_at: string; professional_id: string };
const corto = (m: string) => (m.length < 140 && !m.includes("fetch") ? m : null);

/** Cambiar el día y la hora de mi turno: muestra los horarios libres de verdad */
function Reprogramar({ open, onClose, token, t, onListo }: { open: boolean; onClose: () => void; token: string; t: Turno; onListo: () => void }) {
  const hoy = localDate();
  const dias = useMemo(() => Array.from({ length: (t.days_ahead ?? 14) + 1 }, (_, i) => addDays(hoy, i)), [hoy, t.days_ahead]);
  const pros = t.professionals ?? [];
  const [dia, setDia] = useState(hoy);
  const [proId, setProId] = useState<string | null>(null); // null = con quien ya lo tenía
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const d = localDate(new Date(t.starts_at));
    setDia(d < hoy ? hoy : d); setProId(null); setSlot(null); setErr(null);
  }, [open, t.starts_at, hoy]);
  useEffect(() => {
    if (!open) return;
    setSlots(null);
    let vivo = true;
    supabase.rpc("public_reschedule_slots", { p_token: token, p_date: dia, p_professional: proId }).then(({ data, error }) => {
      if (vivo) setSlots(error ? [] : ((data ?? []) as Slot[]));
    });
    return () => { vivo = false; };
  }, [open, token, dia, proId]);

  async function mover() {
    if (!slot) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.rpc("public_reschedule", { p_token: token, p_starts_at: slot.starts_at, p_professional: proId });
    setBusy(false);
    if (error) {
      if (error.message.includes("no está disponible") || error.message.includes("no_overlap")) { setErr("Ese horario se acaba de ocupar. Elegí otro."); setSlot(null); setSlots((s) => (s ?? []).filter((x) => x.starts_at !== slot.starts_at)); }
      else setErr(corto(error.message) ?? errorMsg(error));
      return;
    }
    toast.success("Listo, cambiamos tu turno");
    onListo(); onClose();
  }

  const grupos = [{ l: "Mañana", h: (slots ?? []).filter((s) => Number(timeOf(s.starts_at).slice(0, 2)) < 13) }, { l: "Tarde", h: (slots ?? []).filter((s) => Number(timeOf(s.starts_at).slice(0, 2)) >= 13) }].filter((g) => g.h.length);
  return (
    <Sheet open={open} onClose={onClose} title="Cambiar mi turno"
      footer={<Button size="lg" variant="acento" className="w-full" loading={busy} disabled={!slot} onClick={mover}>
        {slot ? <>Cambiar <span className="num font-medium first-letter:uppercase">· {weekdayShort(dia)} {dayNum(dia)} · {timeOf(slot.starts_at)}</span></> : "Elegí un horario"}
      </Button>}>
      <div className="space-y-5">
        <p className="text-[14px] text-tinta-3 -mt-1 num">Hoy lo tenés el <span className="text-tinta-2 font-medium">{dayLong(t.starts_at)} a las {timeOf(t.starts_at)}</span>.</p>
        <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-1 sin-scrollbar snap-x scroll-px-5" role="listbox" aria-label="Día">
          {dias.map((d) => {
            const on = d === dia;
            return (
              <button key={d} type="button" role="option" aria-selected={on} aria-label={dayLong(`${d}T15:00:00Z`)} onClick={() => { setDia(d); setSlot(null); }}
                className={cx("snap-start shrink-0 w-[56px] h-[68px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 border transition-[background-color,border-color,transform] duration-200 ease-[var(--ease-salida)] active:scale-90",
                  on ? "bg-tinta text-sobre border-tinta shadow-flota" : "bg-tarjeta border-linea hover:border-gris")}>
                <span className={cx("text-[11px] font-medium capitalize", on ? "text-sobre/60" : "text-tinta-3")}>{d === hoy ? "Hoy" : weekdayShort(d)}</span>
                <span className="num text-[18px] font-semibold tracking-[-0.02em]">{dayNum(d)}</span>
              </button>
            );
          })}
        </div>
        {pros.length > 1 && (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Con quién">
            {pros.map((p) => {
              const on = (proId ?? t.professional_id) === p.id;
              return <Chip key={p.id} active={on} onClick={() => { setProId(p.id === t.professional_id ? null : p.id); setSlot(null); }}>Con {p.name}</Chip>;
            })}
          </div>
        )}
        {err && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3">{err}</p>}
        {slots === null ? (
          <div className="grid grid-cols-4 gap-2" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 !rounded-[12px]" />)}</div>
        ) : grupos.length === 0 ? (
          <Empty img={ICONO.zzz} title="Ese día no hay lugar" text="Probá con otro día de la lista." />
        ) : (
          <div className="space-y-5 animate-aparece">
            {grupos.map((g) => (
              <div key={g.l}>
                <p className="eyebrow mb-2.5">{g.l}</p>
                <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={`Horarios de la ${g.l.toLowerCase()}`}>
                  {g.h.map((s) => {
                    const on = slot?.starts_at === s.starts_at;
                    return (
                      <button key={s.starts_at} type="button" role="radio" aria-checked={on} onClick={() => { setSlot(s); setErr(null); }}
                        className={cx("h-12 rounded-[12px] border num font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,transform] duration-150 active:scale-90",
                          on ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta border-linea shadow-card hover:border-gris")}>
                        {timeOf(s.starts_at)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}

const ESTADO: Record<string, { icon: string; t: string; d: string }> = {
  reservado: { icon: ICONO.cronometro, t: "Falta que te lo confirmen", d: "Te avisan apenas lo acepten." },
  confirmado: { icon: ICONO.check, t: "Tu turno está confirmado", d: "Te esperamos." },
  completado: { icon: ICONO.estrella, t: "Ya te atendieron", d: "¡Gracias por venir!" },
  cancelado: { icon: ICONO.zzz, t: "Este turno está cancelado", d: "Si querés, sacá otro cuando te quede bien." },
  no_asistio: { icon: ICONO.zzz, t: "No llegaste a este turno", d: "Podés sacar otro cuando quieras." },
};

export default function MiTurno() {
  const [token, setToken] = useState<string | null>(null);
  const [t, setT] = useState<Turno | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [mover, setMover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function load(tk: string) {
    const { data } = await supabase.rpc("public_my_appointment", { p_token: tk });
    if (!data) setNotFound(true); else setT(data as Turno);
  }
  useEffect(() => {
    const tk = window.location.pathname.split("/").filter(Boolean)[1] ?? new URLSearchParams(location.search).get("t");
    if (!tk || !/^[0-9a-f-]{36}$/i.test(tk)) { setNotFound(true); return; }
    setToken(tk); load(tk);
  }, []);

  async function cancelar() {
    if (!token) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.rpc("public_cancel", { p_token: token });
    setBusy(false); setConfirm(false);
    if (error) return setErr(corto(error.message) ?? errorMsg(error));
    load(token);
  }

  if (notFound) return <FullMessage img={ICONO.lupa} title="No encontramos este turno" text="Revisá el link: puede que esté incompleto." />;
  if (!t) return (
    <main className="min-h-dvh max-w-[480px] mx-auto px-5 pt-2.5 pb-10 space-y-5" aria-busy="true">
      <div className="h-11 flex items-center"><MarcaLink size={26} /></div>
      <Skeleton className="size-[72px] !rounded-[20px]" /><Skeleton className="h-9 w-64" /><Skeleton className="h-[280px] !rounded-[22px]" />
      <span className="sr-only" role="status">Cargando…</span>
    </main>
  );

  const wa = waLink(t.whatsapp, `Hola! Te escribo por mi turno de ${t.service} del ${dayLong(t.starts_at)} a las ${timeOf(t.starts_at)}.`);
  const activo = t.status === "reservado" || t.status === "confirmado";
  const futuro = new Date(t.starts_at) > new Date();
  const e = ESTADO[t.status] ?? ESTADO.confirmado;
  const horas = (new Date(t.starts_at).getTime() - Date.now()) / 3600000;
  const limMover = t.reschedule_limit_hours ?? 2;
  const puedeMover = activo && futuro && t.professional_id !== undefined && horas >= limMover;
  const puedeCancelar = activo && futuro && horas >= t.cancel_limit_hours;
  const hasta = (n: number) => (n > 0 ? `hasta ${n} h antes` : "hasta último momento");

  return (
    <main className="min-h-dvh max-w-[480px] mx-auto px-5 pt-2.5 pb-10">
      <div className="h-11 flex items-center mb-5"><MarcaLink size={26} /></div>
      <div className="animate-sube space-y-6">
        <header>
          <Icon3D src={e.icon} size={72} className="animate-pop mb-5" key={t.status} />
          <p className="eyebrow">Tu turno en {t.business}</p>
          <h1 className="titulo mt-2">{e.t}</h1>
          <p className="text-tinta-2 mt-2">{e.d}</p>
        </header>

        <Card className="overflow-hidden">
          <div className={cx("p-5 flex items-start justify-between gap-3", activo ? "tarjeta-tinta" : "bg-hueso-2 text-tinta-2")}>
            <div>
              <p className={cx("text-[13px] first-letter:uppercase", activo ? "text-white/60" : "text-tinta-3")}>{dayLong(t.starts_at)}</p>
              <p className={cx("num text-[48px] font-semibold tracking-[-0.04em] leading-none mt-1.5", !activo && t.status !== "completado" && "line-through decoration-2")}>{timeOf(t.starts_at)}</p>
            </div>
            <StatusPill status={t.status} />
          </div>
          <dl className="p-5 space-y-3 text-[15px]">
            <div className="flex justify-between gap-4"><dt className="text-tinta-3">Servicio</dt><dd className="font-medium text-right">{t.service}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-tinta-3">Con</dt><dd className="font-medium text-right">{t.professional}</dd></div>
            {t.address && <div className="flex justify-between gap-4"><dt className="text-tinta-3">Dónde</dt><dd className="font-medium text-right flex items-center gap-1"><MapPin className="size-4 text-tinta-3" />{t.address}</dd></div>}
            <div className="flex justify-between gap-4 pt-3 border-t border-linea"><dt className="text-tinta-3">Precio</dt><dd className="num font-semibold text-right">{money(t.price)}</dd></div>
          </dl>
        </Card>

        {err && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3">{err}</p>}

        {activo && futuro && token && (
          <AgregarAlCalendario evento={{
            titulo: `${t.service} en ${t.business}`, inicio: t.starts_at, fin: t.ends_at, lugar: t.address,
            detalle: `Con ${t.professional}. Para cambiarlo o cancelarlo: ${window.location.origin}/turno/${token}`, uid: token,
          }} />
        )}

        {t.card && t.status !== "cancelado" && <TarjetaEnTurno card={t.card} negocio={t.business} color={t.brand_color} conQR />}

        <div className="space-y-2">
          {puedeMover && <Button size="lg" className="w-full" onClick={() => setMover(true)}><CalendarClock className="size-[18px]" /> Cambiar día u horario</Button>}
          {wa && <WhatsAppButton href={wa} size="lg" className="w-full">Escribirle al local</WhatsAppButton>}
          {!activo && <Link href={`/r/${t.slug}`} className={cx(btnBase, btnSize.lg, btnVariant.primario, "w-full")}>Sacar otro turno</Link>}
          {puedeCancelar && (confirm ? (
            <Card className="p-4 space-y-3 animate-aparece">
              <p className="font-semibold text-center">¿Seguro que lo cancelás?</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secundario" onClick={() => setConfirm(false)}>No, lo dejo</Button>
                <Button variant="peligro" loading={busy} onClick={cancelar}>Sí, cancelar</Button>
              </div>
            </Card>
          ) : (
            <Button variant="fantasma" className="w-full text-mal" onClick={() => setConfirm(true)}>Cancelar turno</Button>
          ))}
        </div>
        {activo && futuro && (
          <p className="text-[13px] text-tinta-3 text-center text-balance">
            {puedeMover || puedeCancelar
              ? (limMover === t.cancel_limit_hours || t.professional_id === undefined
                ? `Podés ${t.professional_id === undefined ? "cancelarlo" : "cambiarlo o cancelarlo"} ${hasta(t.cancel_limit_hours)}.`
                : `Podés cambiarlo ${hasta(limMover)} y cancelarlo ${hasta(t.cancel_limit_hours)}.`)
              : "Ya falta muy poco: para cambiarlo o cancelarlo, escribile al local."}
          </p>
        )}
        {activo && <Link href={`/r/${t.slug}`} className="flex items-center justify-center min-h-11 text-[14px] font-medium text-tinta-2 underline underline-offset-4 hover:text-tinta">Sacar otro turno</Link>}
      </div>
      <p className="text-center text-[12px] text-tinta-3 pt-10">Reservas con <Brand className="!text-[13px] text-tinta" /></p>
      {token && <Reprogramar open={mover} onClose={() => setMover(false)} token={token} t={t} onListo={() => load(token)} />}
    </main>
  );
}
