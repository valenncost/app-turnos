"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarPlus, Check, ChevronRight, Clock, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { addDays, dayLong, dayNum, duration, localDate, money, timeOf, waLink, weekdayShort } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { normalizarSitio, porCategoria, serviciosDelSitio, type Preseleccion, type Publico } from "@/lib/sitio";
import { bajarIcs, googleCalendar, type Evento } from "@/lib/agenda";
import { Avatar, Empty, Field, Icon3D, IconButton, Img, Input, Sheet, Skeleton, StatusPill, WhatsAppButton, btnBase, btnSize, cx } from "./ui";
import { LogoMini } from "./sitio-publico";
import { TarjetaEnTurno } from "./sellos";
import { Confeti } from "./confeti";
import type { TarjetaMini } from "@/lib/data";

type Slot = { starts_at: string; professional_id: string };
const marca = "bg-marca text-marca-texto hover:brightness-110";
const opcion = "w-full flex items-center gap-3.5 bg-tarjeta border border-linea shadow-card rounded-[18px] p-3.5 text-left transition-[transform,border-color] duration-200 hover:border-gris active:scale-[0.98]";

/** Flujo de reserva: se abre arriba del sitio (pantalla completa en el celu, ventana en escritorio) */
export function Reserva({ data, pre, vista, onClose }: { data: Publico; pre: Preseleccion; vista: boolean; onClose: () => void }) {
  const b = data.business;
  const varios = data.professionals.length > 1;
  const pasos = useMemo(() => [0, ...(varios && !pre.proId ? [1] : []), 2, 3], [varios, pre.proId]);
  const [step, setPaso] = useState(pre.serviceId ? pasos[1] : 0);
  const [sentido, setSentido] = useState<1 | -1>(1); // hacia dónde se mueve entre pasos (para la transición)
  const setStep = (n: number) => { setSentido(pasos.indexOf(n) >= pasos.indexOf(step) ? 1 : -1); setPaso(n); };
  const [serviceId, setServiceId] = useState<string | null>(pre.serviceId ?? null);
  const [proId, setProId] = useState<string | null>(pre.proId ?? null); // null = cualquiera
  const [dia, setDia] = useState(localDate());
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deuda, setDeuda] = useState(false);
  const [done, setDone] = useState<{ token: string; status: string; card?: TarjetaMini | null } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const cerrar = useRef(onClose);
  cerrar.current = onClose;

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem("cliente") ?? "{}"); setForm((f) => ({ ...f, ...saved })); } catch {}
    const prev = document.activeElement as HTMLElement | null;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar.current(); };
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; prev?.focus?.({ preventScroll: true }); };
  }, []);
  useEffect(() => { cuerpo.current?.scrollTo({ top: 0 }); }, [step, done]);

  const svc = data.services.find((s) => s.id === serviceId);
  // mismo orden que en la web; si hay más de una categoría, van agrupados
  const grupos = useMemo(() => {
    const sitio = normalizarSitio(b.site);
    const cats = porCategoria(serviciosDelSitio(data.services, sitio, true));
    return cats.filter((g) => g.cat).length > 1 ? cats : [{ cat: null, items: cats.flatMap((g) => g.items) }];
  }, [data.services, b.site]);
  const dias = useMemo(() => Array.from({ length: b.days_ahead ?? 14 }, (_, i) => addDays(localDate(), i)), [b.days_ahead]);

  useEffect(() => {
    if (!serviceId || step < 2) return;
    setSlots(null);
    supabase.rpc("public_slots", { p_slug: b.slug, p_service: serviceId, p_date: dia, p_professional: proId }).then(({ data, error }) => {
      setSlots(error ? [] : ((data ?? []) as Slot[]));
    });
  }, [b.slug, serviceId, proId, dia, step]);

  // sacar horarios repetidos cuando es "cualquiera"
  const horarios = useMemo(() => {
    const m = new Map<string, Slot>();
    (slots ?? []).forEach((s) => { if (!m.has(s.starts_at)) m.set(s.starts_at, s); });
    return [...m.values()];
  }, [slots]);

  async function confirmar() {
    if (!svc || !slot) return;
    if (vista) { setError("Esto es la vista previa: acá no se reservan turnos."); return; }
    setSending(true); setError(null); setDeuda(false);
    const { data: r, error } = await supabase.rpc("public_book", {
      p_slug: b.slug, p_service: svc.id, p_professional: proId ?? slot.professional_id, p_starts_at: slot.starts_at,
      p_name: form.name.trim(), p_phone: form.phone.trim(), p_email: form.email.trim() || null, p_notes: form.notes.trim() || null,
    });
    setSending(false);
    if (error) {
      const m = error.message;
      if (m.includes("saldo pendiente")) setDeuda(true);
      else if (m.includes("no está disponible") || m.includes("no_overlap")) { setError("Ese horario se acaba de ocupar. Elegí otro."); setStep(2); setSlot(null); }
      else setError(m.length < 140 && !m.includes("fetch") ? m : errorMsg(error));
      return;
    }
    try { localStorage.setItem("cliente", JSON.stringify({ name: form.name, phone: form.phone, email: form.email })); } catch {}
    const res = r as { token: string; status: string; card?: TarjetaMini | null };
    try {
      const mis = JSON.parse(localStorage.getItem("mis_turnos") ?? "[]");
      localStorage.setItem("mis_turnos", JSON.stringify([res.token, ...mis].slice(0, 20)));
    } catch {}
    setDone(res);
  }

  const idx = pasos.indexOf(step);
  const atras = () => { setError(null); setDeuda(false); if (idx > 0) setStep(pasos[idx - 1]); else onClose(); };
  const pro = data.professionals.find((p) => p.id === (proId ?? slot?.professional_id));
  const manana = horarios.filter((s) => Number(timeOf(s.starts_at).slice(0, 2)) < 13);
  const tarde = horarios.filter((s) => Number(timeOf(s.starts_at).slice(0, 2)) >= 13);
  const h2 = "titular text-[24px] leading-tight mb-4";

  return (
    <div className="fixed inset-0 z-50 flex sm:items-center justify-center sm:p-6">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-aparece max-sm:hidden" onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={`Reservar turno en ${b.name}`} tabIndex={-1}
        className="relative w-full sm:max-w-[520px] h-dvh sm:h-[min(780px,calc(100dvh-48px))] bg-hueso text-tinta sm:rounded-[28px] flex flex-col shadow-hoja outline-none overflow-hidden animate-sube">
        <header className="shrink-0 flex items-center gap-2 h-16 px-3 border-b border-linea">
          {done ? <span className="w-2" /> : <IconButton label={idx > 0 ? "Volver" : "Cerrar"} onClick={atras}><ArrowLeft className="size-5" /></IconButton>}
          <LogoMini logo={b.logo_url} name={b.name} size={32} />
          <p className="font-semibold tracking-[-0.01em] truncate flex-1">{b.name}</p>
          <IconButton label="Cerrar" onClick={onClose}><X className="size-5" /></IconButton>
        </header>

        {done && <Confeti color={b.brand_color ?? undefined} />}
        <div ref={cuerpo} className="flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-8">
          {done && svc && slot ? (
            <div className="animate-sube space-y-6">
              <div className="relative w-fit">
                <Icon3D src={ICONO.check} size={76} className="animate-pop" />
                <Icon3D src={ICONO.fiesta} size={40} className="absolute -top-3 -right-8 animate-pop [animation-delay:150ms]" />
              </div>
              <div>
                <h2 className="titular text-[32px] leading-[1.05]">{done.status === "confirmado" ? "¡Listo, te esperamos!" : "¡Reserva enviada!"}</h2>
                <p className="text-tinta-2 mt-2">{done.status === "confirmado" ? "Tu turno quedó confirmado." : `${b.name} te la tiene que confirmar.`}</p>
              </div>
              <div className="bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] overflow-hidden">
                <div className="bg-marca text-marca-texto p-5">
                  <p className="text-[13px] opacity-70 first-letter:uppercase">{dayLong(slot.starts_at)}</p>
                  <p className="num text-[44px] font-semibold tracking-[-0.04em] leading-none mt-1.5">{timeOf(slot.starts_at)}</p>
                </div>
                <dl className="p-5 space-y-3 text-[15px]">
                  <div className="flex justify-between gap-4"><dt className="text-tinta-3">Servicio</dt><dd className="font-medium text-right">{svc.name}</dd></div>
                  {pro && varios && <div className="flex justify-between gap-4"><dt className="text-tinta-3">Con</dt><dd className="font-medium text-right">{pro.name}</dd></div>}
                  <div className="flex justify-between gap-4"><dt className="text-tinta-3">Lugar</dt><dd className="font-medium text-right">{b.name}{b.address ? ` · ${b.address}` : ""}</dd></div>
                  <div className="flex justify-between gap-4 pt-3 border-t border-linea"><dt className="text-tinta-3">Precio</dt><dd className="num font-semibold text-right">{money(svc.price)}</dd></div>
                </dl>
              </div>
              <AgregarAlCalendario evento={{
                titulo: `${svc.name} en ${b.name}`, inicio: slot.starts_at, fin: new Date(new Date(slot.starts_at).getTime() + svc.duration_min * 60000).toISOString(),
                lugar: b.address, detalle: `${pro && varios ? `Con ${pro.name}. ` : ""}Para cambiarlo o cancelarlo: ${typeof window !== "undefined" ? window.location.origin : ""}/turno/${done.token}`, uid: done.token,
              }} />
              {done.card && <TarjetaEnTurno card={done.card} negocio={b.name} color={b.brand_color} conQR />}
              <div className="space-y-2">
                <Link href={`/turno/${done.token}`} className={cx(btnBase, btnSize.lg, marca, "w-full")}>Ver, cambiar o cancelar mi turno</Link>
                <button type="button" onClick={onClose} className={cx(btnBase, btnSize.md, "w-full text-tinta-2 hover:bg-hueso-2")}>Listo</button>
              </div>
              <p className="text-[13px] text-tinta-3 text-center">Lo encontrás cuando quieras en “Mis turnos”, arriba de todo.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="flex gap-1.5 flex-1" role="progressbar" aria-label="Avance de la reserva" aria-valuemin={1} aria-valuemax={pasos.length} aria-valuenow={idx + 1}>
                  {pasos.map((p, i) => (
                    <span key={p} className="h-1.5 flex-1 rounded-full bg-hueso-2 overflow-hidden">
                      <span className={cx("block h-full rounded-full bg-marca origin-left transition-transform duration-500 ease-[var(--ease-salida)]", i <= idx ? "scale-x-100" : "scale-x-0")} />
                    </span>
                  ))}
                </div>
                <span className="eyebrow num">{idx + 1} de {pasos.length}</span>
              </div>

              {svc && step > 0 && (
                <div className="mb-6 flex items-center gap-3 bg-tarjeta border border-linea shadow-card rounded-[18px] px-4 py-3 animate-aparece">
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold tracking-[-0.01em] truncate">{svc.name}</span>
                    <span className="block text-[13px] text-tinta-3 num truncate first-letter:uppercase">
                      {slot && step > 2 ? `${weekdayShort(dia)} ${dayNum(dia)} · ${timeOf(slot.starts_at)}${pro && varios ? ` · con ${pro.name}` : ""}` : `${duration(svc.duration_min)}${pro && varios && proId ? ` · con ${pro.name}` : ""}`}
                    </span>
                  </span>
                  <span className="num font-semibold tracking-[-0.02em]">{money(svc.price)}</span>
                </div>
              )}

              <div key={step} className={sentido > 0 ? "paso-entra" : "paso-vuelve"}>
              {step === 0 && (
                <section className="space-y-2.5">
                  <h2 className={h2}>¿Qué te querés hacer?</h2>
                  {data.services.length === 0 && <Empty img={ICONO.reloj} title="Todavía no hay servicios" text="Este negocio está terminando de armar su agenda. Volvé a probar en un rato." />}
                  {grupos.map((g, gi) => (
                    <div key={g.cat ?? "resto"} className="space-y-2.5">
                      {grupos.length > 1 && <p className={cx("eyebrow", gi > 0 && "pt-3")}>{g.cat ?? "Otros"}</p>}
                      {g.items.map((s, i) => (
                        <button key={s.id} type="button" onClick={() => { setServiceId(s.id); setSlot(null); setStep(pasos[1]); }}
                          style={{ "--i": gi * 3 + i } as React.CSSProperties} className={cx(opcion, "escalona min-h-[72px]", s.id === serviceId && "!border-marca")}>
                          <span className="flex-1 min-w-0">
                            <span className="block font-semibold tracking-[-0.01em]">{s.name}</span>
                            <span className="text-[13px] text-tinta-3 flex items-center gap-1 mt-0.5"><Clock className="size-3.5" />{duration(s.duration_min)}</span>
                          </span>
                          <span className="num font-semibold text-[17px] tracking-[-0.02em]">{money(s.price)}</span>
                          <ChevronRight className="size-5 text-gris -ml-1" />
                        </button>
                      ))}
                    </div>
                  ))}
                </section>
              )}

              {step === 1 && (
                <section className="space-y-2.5">
                  <h2 className={h2}>¿Con quién?</h2>
                  {[{ id: null as string | null, name: "Con quien esté libre", photo_url: null as string | null | undefined }, ...data.professionals].map((p, i) => (
                    <button key={p.id ?? "any"} type="button" onClick={() => { setProId(p.id); setSlot(null); setStep(2); }}
                      style={{ "--i": i } as React.CSSProperties} className={cx(opcion, "escalona min-h-[72px]")}>
                      {!p.id ? <span className="size-11 rounded-full bg-hueso grid place-items-center shrink-0"><Icon3D src={ICONO.estrella} size={28} className="!drop-shadow-none" /></span>
                        : p.photo_url ? <Img src={p.photo_url} alt="" className="size-11 rounded-full object-cover shrink-0" /> : <Avatar name={p.name} />}
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold tracking-[-0.01em]">{p.name}</span>
                        {!p.id && <span className="block text-[13px] text-tinta-3">Te mostramos más horarios</span>}
                      </span>
                      <ChevronRight className="size-5 text-gris" />
                    </button>
                  ))}
                </section>
              )}

              {step === 2 && (
                <section>
                  <h2 className={h2}>¿Cuándo te queda bien?</h2>
                  <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-2 sin-scrollbar snap-x scroll-px-5" role="listbox" aria-label="Día">
                    {dias.map((d) => {
                      const on = d === dia;
                      return (
                        <button key={d} type="button" role="option" aria-selected={on} aria-label={dayLong(`${d}T15:00:00Z`)} onClick={() => { setDia(d); setSlot(null); }}
                          className={cx("snap-start shrink-0 w-[58px] h-[72px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 border transition-[background-color,border-color,transform] duration-200 ease-[var(--ease-salida)] active:scale-90",
                            on ? "bg-marca text-marca-texto border-marca shadow-flota" : "bg-tarjeta border-linea hover:border-gris")}>
                          <span className={cx("text-[11px] font-medium capitalize", on ? "opacity-70" : "text-tinta-3")}>{d === localDate() ? "Hoy" : weekdayShort(d)}</span>
                          <span className="num text-[19px] font-semibold tracking-[-0.02em]">{dayNum(d)}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[15px] font-medium text-tinta-2 mt-3 mb-5 first-letter:uppercase">{dayLong(`${dia}T15:00:00Z`)}</p>
                  {error && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3 mb-4">{error}</p>}
                  {slots === null ? (
                    <div className="grid grid-cols-4 gap-2" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 !rounded-[12px]" />)}</div>
                  ) : horarios.length === 0 ? (
                    <Empty img={ICONO.zzz} title="Ese día no hay lugar" text="Probá con otro día de la lista." />
                  ) : (
                    <div className="space-y-5 animate-aparece">
                      {[{ l: "Mañana", h: manana }, { l: "Tarde", h: tarde }].filter((g) => g.h.length > 0).map((g) => (
                        <div key={g.l}>
                          <p className="eyebrow mb-2.5">{g.l}</p>
                          <div className="grid grid-cols-4 gap-2">
                            {g.h.map((s) => (
                              <button key={s.starts_at} type="button" onClick={() => { setSlot(s); setError(null); setStep(3); }}
                                className="h-12 rounded-[12px] bg-tarjeta border border-linea shadow-card num font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,transform] duration-150 hover:border-marca active:scale-90 active:bg-marca active:text-marca-texto">
                                {timeOf(s.starts_at)}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {step === 3 && (
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); confirmar(); }}>
                  <h2 className={h2}>Tus datos</h2>
                  <Field label="Nombre y apellido"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required maxLength={80} /></Field>
                  <Field label="Celular" hint="Para avisarte si hay algún cambio."><Input inputMode="tel" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" placeholder="291 512 3456" required /></Field>
                  {b.require_email && <Field label="Mail"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" required /></Field>}
                  <Field label="¿Algo que tengamos que saber? (opcional)"><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={200} /></Field>
                  {error && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3">{error}</p>}
                  {deuda ? <SaldoPendiente data={data} /> : (
                    <button type="submit" aria-busy={sending || undefined}
                      disabled={sending || form.name.trim().length < 2 || form.phone.replace(/\D/g, "").length < 8 || (b.require_email && !form.email.includes("@"))}
                      className={cx(btnBase, btnSize.lg, marca, "w-full !mt-6", sending && "!opacity-100")}>
                      <span className={cx("inline-flex items-center gap-2", sending && "invisible")}>Confirmar turno <ArrowRight className="size-[18px]" /></span>
                      {sending && <span className="absolute size-[18px] rounded-full border-2 border-current border-t-transparent animate-spin" />}
                    </button>
                  )}
                </form>
              )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** "Agregar a mi calendario": baja el .ics (Apple, Outlook) o abre Google Calendar */
export function AgregarAlCalendario({ evento, className }: { evento: Evento; className?: string }) {
  const b = "flex-1 inline-flex items-center justify-center gap-2 h-12 px-3 rounded-[var(--radius-boton)] bg-tarjeta border border-linea text-[14px] font-semibold tracking-[-0.01em] whitespace-nowrap transition-[border-color,transform] duration-150 hover:border-gris active:scale-[0.97]";
  return (
    <div className={cx("flex gap-2", className)}>
      <button type="button" onClick={() => bajarIcs(evento)} className={b}><CalendarPlus className="size-[18px]" /> Agregar a mi calendario</button>
      <a href={googleCalendar(evento)} target="_blank" rel="noreferrer" className={cx(b, "!flex-none")} aria-label="Agregar a Google Calendar">Google</a>
    </div>
  );
}

/** Cuando el negocio frena a quien debe: sin monto, con cómo resolverlo */
function SaldoPendiente({ data }: { data: Publico }) {
  const b = data.business;
  const wa = waLink(b.whatsapp, "Hola! Quiero reservar y me figura un saldo pendiente, ¿cómo lo pago?");
  const alias = b.transfer_alias?.trim();
  async function copiar() {
    try { await navigator.clipboard.writeText(alias!); toast.success("Alias copiado"); }
    catch { toast.error("No se pudo copiar. Mantené apretado el alias para copiarlo"); }
  }
  return (
    <div role="alert" className="bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] p-5 !mt-6 animate-sube">
      <div className="flex items-start gap-3.5">
        <Icon3D src={ICONO.recibo} size={44} className="shrink-0 !drop-shadow-none" />
        <div>
          <p className="font-semibold text-[17px] tracking-[-0.015em] leading-snug">Tenés un saldo pendiente con {b.name}</p>
          <p className="text-[14px] text-tinta-2 mt-1">Para sacar un turno nuevo, primero tenés que ponerte al día. Después reservás como siempre.</p>
        </div>
      </div>
      {alias && (
        <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-hueso border border-linea pl-4 pr-1.5 py-1.5">
          <div className="flex-1 min-w-0">
            <p className="text-[12px] text-tinta-3">Alias para transferir</p>
            <p className="font-semibold tracking-[-0.01em] truncate select-all">{alias}</p>
          </div>
          <button type="button" onClick={copiar} className={cx(btnBase, btnSize.sm, "bg-tarjeta border border-linea hover:border-gris")}><Copy className="size-4" /> Copiar</button>
        </div>
      )}
      {wa && <WhatsAppButton href={wa} size="lg" className="w-full mt-3">Escribirle por WhatsApp</WhatsAppButton>}
      {!wa && !alias && <p className="text-[14px] text-tinta-3 mt-3">Acercate al local para saldarlo.</p>}
    </div>
  );
}

/* ---------- Mis turnos: los que se sacaron desde este celular ---------- */
type Mio = { token: string; service: string; starts_at: string; status: string; professional: string };
export function MisTurnos({ open, onClose, slug }: { open: boolean; onClose: () => void; slug: string }) {
  const [items, setItems] = useState<Mio[] | null>(null);
  useEffect(() => {
    if (!open) return;
    setItems(null);
    let tokens: string[] = [];
    try { tokens = (JSON.parse(localStorage.getItem("mis_turnos") ?? "[]") as string[]).slice(0, 8); } catch {}
    Promise.all(tokens.map(async (token) => {
      const { data } = await supabase.rpc("public_my_appointment", { p_token: token });
      const t = data as (Omit<Mio, "token"> & { slug: string }) | null;
      return t && t.slug === slug ? [{ ...t, token }] : [];
    })).then((r) => setItems(r.flat().sort((a, z) => z.starts_at.localeCompare(a.starts_at))));
  }, [open, slug]);
  return (
    <Sheet open={open} onClose={onClose} title="Mis turnos">
      {items === null ? <div className="space-y-2" aria-busy="true"><Skeleton className="h-[72px] !rounded-[18px]" /><Skeleton className="h-[72px] !rounded-[18px]" /></div>
        : items.length === 0 ? <Empty img={ICONO.calendario} title="Todavía no sacaste turnos acá" text="Cuando reserves desde este celular, tus turnos aparecen en esta lista." />
        : (
          <div className="space-y-2.5">
            {items.map((t) => (
              <Link key={t.token} href={`/turno/${t.token}`} className={cx(opcion, "min-h-[72px]")}>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold tracking-[-0.01em] truncate">{t.service}</span>
                  <span className="block text-[13px] text-tinta-3 num first-letter:uppercase truncate">{dayLong(t.starts_at)} · {timeOf(t.starts_at)}</span>
                </span>
                <StatusPill status={t.status} />
                <ChevronRight className="size-5 text-gris -ml-1" />
              </Link>
            ))}
            <p className="text-[13px] text-tinta-3 pt-2 flex items-center gap-1.5"><Check className="size-4" /> Solo se ven en este celular.</p>
          </div>
        )}
    </Sheet>
  );
}
