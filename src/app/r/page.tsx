"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, AtSign, ChevronRight, Clock, MapPin, MessageCircle } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { addDays, dayNum, duration, localDate, money, timeOf, weekdayShort, dayLong, waLink } from "@/lib/format";
import { ICONO, rubroIcon } from "@/lib/rubros";
import { Avatar, Brand, Button, Card, Empty, Field, FullMessage, Icon3D, IconButton, Input, Skeleton, btnBase, btnSize, btnVariant, cx } from "@/components/ui";

type Pub = {
  business: { id: string; name: string; slug: string; description: string | null; address: string | null; whatsapp: string | null; instagram: string | null; days_ahead: number; require_email: boolean; rubro: string };
  services: { id: string; name: string; price: number; duration_min: number }[];
  professionals: { id: string; name: string }[];
};
type Slot = { starts_at: string; professional_id: string };

export default function Reservar() {
  const [slug, setSlug] = useState<string | null>(null);
  const [data, setData] = useState<Pub | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [proId, setProId] = useState<string | null>(null); // null = cualquiera
  const [dia, setDia] = useState(localDate());
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ token: string; status: string } | null>(null);

  useEffect(() => {
    const s = window.location.pathname.split("/").filter(Boolean)[1] ?? new URLSearchParams(location.search).get("n");
    if (!s) { setNotFound(true); return; }
    setSlug(s);
    try { const saved = JSON.parse(localStorage.getItem("cliente") ?? "{}"); setForm((f) => ({ ...f, ...saved })); } catch {}
    supabase.rpc("public_business", { p_slug: s }).then(({ data }) => {
      if (!data) { setNotFound(true); return; }
      const d = data as Pub["business"] & { services: Pub["services"]; professionals: Pub["professionals"] };
      setData({ business: d, services: d.services, professionals: d.professionals });
      document.title = d.name;
    });
  }, []);

  const svc = data?.services.find((s) => s.id === serviceId);
  const dias = useMemo(() => Array.from({ length: data?.business.days_ahead ?? 14 }, (_, i) => addDays(localDate(), i)), [data]);

  useEffect(() => {
    if (!slug || !serviceId || step < 2) return;
    setSlots(null);
    supabase.rpc("public_slots", { p_slug: slug, p_service: serviceId, p_date: dia, p_professional: proId }).then(({ data, error }) => {
      setSlots(error ? [] : ((data ?? []) as Slot[]));
    });
  }, [slug, serviceId, proId, dia, step]);

  // sacar horarios repetidos cuando es "cualquiera"
  const horarios = useMemo(() => {
    const m = new Map<string, Slot>();
    (slots ?? []).forEach((s) => { if (!m.has(s.starts_at)) m.set(s.starts_at, s); });
    return [...m.values()];
  }, [slots]);

  async function confirmar() {
    if (!slug || !svc || !slot) return;
    setSending(true); setError(null);
    const { data: r, error } = await supabase.rpc("public_book", {
      p_slug: slug, p_service: svc.id, p_professional: proId ?? slot.professional_id, p_starts_at: slot.starts_at,
      p_name: form.name.trim(), p_phone: form.phone.trim(), p_email: form.email.trim() || null, p_notes: form.notes.trim() || null,
    });
    setSending(false);
    if (error) {
      const m = error.message;
      if (m.includes("no está disponible") || m.includes("no_overlap")) { setError("Ese horario se acaba de ocupar. Elegí otro."); setStep(2); setSlot(null); }
      else setError(m.length < 140 && !m.includes("fetch") ? m : errorMsg(error));
      return;
    }
    try { localStorage.setItem("cliente", JSON.stringify({ name: form.name, phone: form.phone, email: form.email })); } catch {}
    const res = r as { token: string; status: string };
    try {
      const mis = JSON.parse(localStorage.getItem("mis_turnos") ?? "[]");
      localStorage.setItem("mis_turnos", JSON.stringify([res.token, ...mis].slice(0, 20)));
    } catch {}
    setDone(res);
  }

  if (notFound) return <FullMessage img={ICONO.lupa} title="No encontramos este negocio" text="Revisá el link que te pasaron: puede que le falte o le sobre una letra." />;
  if (!data) return (
    <main className="min-h-dvh max-w-[480px] mx-auto px-5 pt-5 space-y-4" aria-busy="true">
      <Skeleton className="h-[196px] !rounded-[28px]" />
      <Skeleton className="h-6 w-48 !mt-7" />
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[76px] !rounded-[20px]" />)}
      <span className="sr-only" role="status">Cargando…</span>
    </main>
  );

  const b = data.business;
  const wa = waLink(b.whatsapp);
  const icono = rubroIcon(b.rubro);
  const varios = data.professionals.length > 1;
  const pro = data.professionals.find((p) => p.id === (proId ?? slot?.professional_id));
  const pasos = varios ? 4 : 3;
  const pasoN = varios ? step + 1 : step === 0 ? 1 : step;
  const manana = horarios.filter((s) => Number(timeOf(s.starts_at).slice(0, 2)) < 13);
  const tarde = horarios.filter((s) => Number(timeOf(s.starts_at).slice(0, 2)) >= 13);
  const Pie = () => <p className="text-center text-[12px] text-tinta-3 pt-10">Reservas con <Brand className="!text-[13px] text-tinta" /></p>;

  if (done && svc && slot) return (
    <main className="min-h-dvh max-w-[480px] mx-auto px-5 py-10">
      <div className="relative w-fit">
        <Icon3D src={ICONO.check} size={84} className="animate-pop" />
        <Icon3D src={ICONO.fiesta} size={44} className="absolute -top-3 -right-9 animate-pop [animation-delay:150ms]" />
      </div>
      <div className="animate-sube [animation-delay:100ms] space-y-6 mt-6">
        <div>
          <h1 className="titulo text-[34px]">{done.status === "confirmado" ? "¡Listo, te esperamos!" : "¡Reserva enviada!"}</h1>
          <p className="text-tinta-2 mt-2">{done.status === "confirmado" ? "Tu turno quedó confirmado." : `${b.name} te la tiene que confirmar.`}</p>
        </div>
        <Card className="overflow-hidden">
          <div className="tarjeta-tinta p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] text-white/60 first-letter:uppercase">{dayLong(slot.starts_at)}</p>
              <p className="num text-[44px] font-semibold tracking-[-0.04em] leading-none mt-1.5">{timeOf(slot.starts_at)}</p>
            </div>
            <Icon3D src={icono} size={64} />
          </div>
          <dl className="p-5 space-y-3 text-[15px]">
            <div className="flex justify-between gap-4"><dt className="text-tinta-3">Servicio</dt><dd className="font-medium text-right">{svc.name}</dd></div>
            {pro && varios && <div className="flex justify-between gap-4"><dt className="text-tinta-3">Con</dt><dd className="font-medium text-right">{pro.name}</dd></div>}
            <div className="flex justify-between gap-4"><dt className="text-tinta-3">Lugar</dt><dd className="font-medium text-right">{b.name}{b.address ? ` · ${b.address}` : ""}</dd></div>
            <div className="flex justify-between gap-4 pt-3 border-t border-linea"><dt className="text-tinta-3">Precio</dt><dd className="num font-semibold text-right">{money(svc.price)}</dd></div>
          </dl>
        </Card>
        <div className="space-y-2">
          <Link href={`/turno/${done.token}`} className={cx(btnBase, btnSize.lg, btnVariant.primario, "w-full")}>Ver o cancelar mi turno</Link>
          <Button variant="fantasma" className="w-full" onClick={() => { setDone(null); setStep(0); setSlot(null); setServiceId(null); }}>Sacar otro turno</Button>
        </div>
        <p className="text-[13px] text-tinta-3 text-center">Guardate el link de tu turno: desde ahí lo podés ver o cancelar.</p>
      </div>
      <Pie />
    </main>
  );

  return (
    <main className="min-h-dvh max-w-[480px] mx-auto px-5 pt-5 pb-12">
      {step === 0 ? (
        <header className="tarjeta-tinta relative rounded-[28px] p-5 pt-6 overflow-hidden animate-sube">
          <Icon3D src={icono} size={100} className="absolute top-3 -right-1 rotate-12 animate-flota" />
          <span className="size-14 rounded-[18px] bg-white/10 border border-white/10 grid place-items-center text-[22px] font-semibold tracking-tight">{b.name[0]?.toUpperCase()}</span>
          <h1 className="text-[30px] font-semibold tracking-[-0.035em] leading-[1.08] mt-4 pr-16 text-balance">{b.name}</h1>
          {b.description && <p className="text-white/70 mt-1.5 text-[15px]">{b.description}</p>}
          {(b.address || b.instagram || wa) && (
            <div className="flex flex-wrap gap-2 mt-4">
              {b.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-full bg-white/10 text-[13px] font-medium hover:bg-white/15 transition-colors"><MapPin className="size-4" />{b.address}</a>}
              {b.instagram && <a href={`https://instagram.com/${b.instagram}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 h-11 px-3.5 rounded-full bg-white/10 text-[13px] font-medium hover:bg-white/15 transition-colors"><AtSign className="size-4" />{b.instagram}</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-full bg-white/10 text-[13px] font-medium hover:bg-white/15 transition-colors"><MessageCircle className="size-4" />WhatsApp</a>}
            </div>
          )}
        </header>
      ) : (
        <header className="flex items-center gap-2 h-12">
          <IconButton label="Volver" className="-ml-2.5" onClick={() => { setError(null); setStep(step === 2 && !varios ? 0 : step - 1); }}><ArrowLeft className="size-5" /></IconButton>
          <Icon3D src={icono} size={28} className="!drop-shadow-none" />
          <p className="font-semibold tracking-[-0.01em] truncate flex-1">{b.name}</p>
        </header>
      )}

      <div className="flex items-center gap-3 mt-6 mb-4">
        <div className="flex gap-1.5 flex-1" role="progressbar" aria-label="Avance de la reserva" aria-valuemin={1} aria-valuemax={pasos} aria-valuenow={pasoN}>
          {Array.from({ length: pasos }).map((_, i) => <span key={i} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-300", i < pasoN ? "bg-acento" : "bg-hueso-2")} />)}
        </div>
        <span className="eyebrow num">{pasoN} de {pasos}</span>
      </div>

      {svc && step > 0 && (
        <div className="mb-6 flex items-center gap-3 bg-white border border-linea shadow-card rounded-[20px] p-3.5 animate-aparece">
          <span className="size-11 rounded-[14px] bg-hueso grid place-items-center shrink-0"><Icon3D src={icono} size={28} className="!drop-shadow-none" /></span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold tracking-[-0.01em] truncate">{svc.name}</span>
            <span className="block text-[13px] text-tinta-3 num truncate first-letter:uppercase">
              {slot && step > 2 ? `${weekdayShort(dia)} ${dayNum(dia)} · ${timeOf(slot.starts_at)}${pro && varios ? ` · con ${pro.name}` : ""}` : duration(svc.duration_min)}
            </span>
          </span>
          <span className="num font-semibold tracking-[-0.02em]">{money(svc.price)}</span>
        </div>
      )}

      {step === 0 && (
        <section className="space-y-2.5">
          <h2 className="text-[22px] font-semibold tracking-[-0.03em] mb-4">¿Qué te querés hacer?</h2>
          {data.services.length === 0 && <Card><Empty img={ICONO.reloj} title="Todavía no hay servicios" text="Este negocio está terminando de armar su agenda. Volvé a probar en un rato." /></Card>}
          {data.services.map((s, i) => (
            <button key={s.id} type="button" onClick={() => { setServiceId(s.id); setSlot(null); setStep(varios ? 1 : 2); }}
              style={{ "--i": i } as React.CSSProperties}
              className="escalona group w-full flex items-center gap-3.5 bg-white border border-linea shadow-card rounded-[20px] p-3.5 min-h-[76px] text-left transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-salida)] hover:border-gris hover:shadow-flota active:scale-[0.98]">
              <span className="size-12 rounded-[14px] bg-hueso grid place-items-center shrink-0"><Icon3D src={icono} size={30} className="!drop-shadow-none transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" /></span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold tracking-[-0.01em]">{s.name}</span>
                <span className="text-[13px] text-tinta-3 flex items-center gap-1 mt-0.5"><Clock className="size-3.5" />{duration(s.duration_min)}</span>
              </span>
              <span className="num font-semibold text-[17px] tracking-[-0.02em]">{money(s.price)}</span>
              <ChevronRight className="size-5 text-gris -ml-1" />
            </button>
          ))}
        </section>
      )}

      {step === 1 && (
        <section className="space-y-2.5">
          <h2 className="text-[22px] font-semibold tracking-[-0.03em] mb-4">¿Con quién?</h2>
          {[{ id: null as string | null, name: "Con quien esté libre" }, ...data.professionals].map((p, i) => (
            <button key={p.id ?? "any"} type="button" onClick={() => { setProId(p.id); setSlot(null); setStep(2); }}
              style={{ "--i": i } as React.CSSProperties}
              className="escalona w-full flex items-center gap-3.5 bg-white border border-linea shadow-card rounded-[20px] p-3.5 min-h-[72px] text-left transition-[transform,border-color] duration-200 hover:border-gris active:scale-[0.98]">
              {p.id ? <Avatar name={p.name} /> : <span className="size-11 rounded-full bg-hueso grid place-items-center shrink-0"><Icon3D src={ICONO.estrella} size={28} className="!drop-shadow-none" /></span>}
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
          <h2 className="text-[22px] font-semibold tracking-[-0.03em] mb-4">¿Cuándo te queda bien?</h2>
          <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-2 sin-scrollbar snap-x scroll-px-5" role="listbox" aria-label="Día">
            {dias.map((d) => {
              const on = d === dia;
              return (
                <button key={d} type="button" role="option" aria-selected={on} aria-label={dayLong(`${d}T15:00:00Z`)} onClick={() => { setDia(d); setSlot(null); }}
                  className={cx("snap-start shrink-0 w-[58px] h-[72px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 border transition-[background-color,border-color,transform] duration-200 ease-[var(--ease-salida)] active:scale-90",
                    on ? "bg-tinta text-white border-tinta shadow-flota" : "bg-white border-linea hover:border-gris")}>
                  <span className={cx("text-[11px] font-medium capitalize", on ? "text-white/60" : "text-tinta-3")}>{d === localDate() ? "Hoy" : weekdayShort(d)}</span>
                  <span className="num text-[19px] font-semibold tracking-[-0.02em]">{dayNum(d)}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[15px] font-medium text-tinta-2 mt-3 mb-5 first-letter:uppercase">{dayLong(`${dia}T15:00:00Z`)}</p>
          {error && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3 mb-4">{error}</p>}
          {slots === null ? (
            <div className="grid grid-cols-4 gap-2" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 !rounded-[14px]" />)}</div>
          ) : horarios.length === 0 ? (
            <Card><Empty img={ICONO.zzz} title="Ese día no hay lugar" text="Probá con otro día de la lista." /></Card>
          ) : (
            <div className="space-y-5 animate-aparece">
              {[{ l: "Mañana", h: manana }, { l: "Tarde", h: tarde }].filter((g) => g.h.length > 0).map((g) => (
                <div key={g.l}>
                  <p className="eyebrow mb-2.5">{g.l}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {g.h.map((s) => (
                      <button key={s.starts_at} type="button" onClick={() => { setSlot(s); setError(null); setStep(3); }}
                        className="h-12 rounded-[14px] bg-white border border-linea shadow-card num font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,transform] duration-150 hover:border-tinta active:scale-90 active:bg-tinta active:text-white">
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
          <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Tus datos</h2>
          <Field label="Nombre y apellido"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required maxLength={80} /></Field>
          <Field label="Celular" hint="Para avisarte si hay algún cambio."><Input inputMode="tel" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" placeholder="291 512 3456" required /></Field>
          {b.require_email && <Field label="Mail"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" required /></Field>}
          <Field label="¿Algo que tengamos que saber? (opcional)"><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={200} /></Field>
          {error && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3">{error}</p>}
          <Button type="submit" size="lg" variant="acento" className="w-full !mt-6" loading={sending}
            disabled={form.name.trim().length < 2 || form.phone.replace(/\D/g, "").length < 8 || (b.require_email && !form.email.includes("@"))}>
            Confirmar turno <ArrowRight className="size-[18px]" />
          </Button>
        </form>
      )}
      <Pie />
    </main>
  );
}
