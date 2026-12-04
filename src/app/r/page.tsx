"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Clock, AtSign, MapPin, MessageCircle } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { addDays, dayNum, duration, localDate, money, timeOf, weekdayShort, dayLong } from "@/lib/format";
import { Button, Card, Field, Input, cx } from "@/components/ui";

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
      else setError(m.length < 140 ? m : errorMsg(error));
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

  if (notFound) return (
    <main className="min-h-dvh grid place-items-center p-6 text-center">
      <div><p className="text-[22px] font-semibold">No encontramos este negocio</p><p className="text-gris mt-1">Revisá el link que te pasaron.</p></div>
    </main>
  );
  if (!data) return <main className="min-h-dvh grid place-items-center"><span className="size-6 rounded-full border-2 border-tinta border-t-transparent animate-spin" /></main>;

  const b = data.business;
  const wa = b.whatsapp ? `https://wa.me/${b.whatsapp.replace(/\D/g, "").replace(/^0/, "549")}` : null;

  if (done && svc && slot) return (
    <main className="min-h-dvh max-w-md mx-auto px-5 py-10 space-y-6">
      <div className="size-14 rounded-full bg-tinta text-white grid place-items-center"><Check className="size-7" /></div>
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">{done.status === "confirmado" ? "¡Listo, te esperamos!" : "Reserva enviada"}</h1>
        <p className="text-tinta-2 mt-1">{done.status === "confirmado" ? "Tu turno quedó confirmado." : `${b.name} la tiene que confirmar.`}</p>
      </div>
      <Card className="p-5 space-y-1">
        <p className="font-semibold">{svc.name}</p>
        <p className="capitalize text-tinta-2">{dayLong(slot.starts_at)} · <span className="num">{timeOf(slot.starts_at)}</span></p>
        <p className="text-tinta-2">{b.name}{b.address ? ` · ${b.address}` : ""}</p>
      </Card>
      <Link href={`/turno/${done.token}`} className="flex h-12 items-center justify-center rounded-full bg-tinta text-white font-medium">Ver o cancelar mi turno</Link>
      <p className="text-[13px] text-gris text-center">Guardá esta página: desde ahí podés ver o cancelar tu turno.</p>
    </main>
  );

  return (
    <main className="min-h-dvh max-w-md mx-auto px-5 pt-8 pb-16">
      <header className="mb-6">
        <div className="size-14 rounded-2xl bg-tinta text-white grid place-items-center text-[22px] font-semibold">{b.name[0]?.toUpperCase()}</div>
        <h1 className="text-[28px] font-semibold tracking-tight mt-4">{b.name}</h1>
        {b.description && <p className="text-tinta-2 mt-1">{b.description}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[13px] text-tinta-2">
          {b.address && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{b.address}</span>}
          {b.instagram && <a href={`https://instagram.com/${b.instagram}`} target="_blank" rel="noreferrer" className="flex items-center gap-1"><AtSign className="size-3.5" />@{b.instagram}</a>}
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex items-center gap-1"><MessageCircle className="size-3.5" />WhatsApp</a>}
        </div>
      </header>

      {step > 0 && (
        <button onClick={() => { setError(null); setStep(step === 2 && data.professionals.length < 2 ? 0 : step - 1); }} className="flex items-center gap-1 text-[14px] text-tinta-2 mb-4">
          <ArrowLeft className="size-4" /> Volver
        </button>
      )}
      {svc && step > 0 && (
        <div className="mb-5 flex items-center justify-between bg-white border border-linea rounded-2xl px-4 py-3">
          <span><span className="block font-medium">{svc.name}</span><span className="text-[13px] text-gris num">{duration(svc.duration_min)}{slot && step > 2 ? ` · ${weekdayShort(dia)} ${dayNum(dia)} · ${timeOf(slot.starts_at)}` : ""}</span></span>
          <span className="num font-semibold">{money(svc.price)}</span>
        </div>
      )}

      {step === 0 && (
        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold">¿Qué te querés hacer?</h2>
          {data.services.length === 0 && <p className="text-gris">Todavía no hay servicios cargados.</p>}
          {data.services.map((s) => (
            <button key={s.id} onClick={() => { setServiceId(s.id); setSlot(null); setStep(data.professionals.length > 1 ? 1 : 2); }}
              className="w-full flex items-center gap-4 bg-white border border-linea rounded-2xl p-4 text-left active:scale-[0.99] transition">
              <span className="flex-1"><span className="block font-medium">{s.name}</span><span className="text-[13px] text-gris flex items-center gap-1"><Clock className="size-3.5" />{duration(s.duration_min)}</span></span>
              <span className="num font-semibold">{money(s.price)}</span>
            </button>
          ))}
        </section>
      )}

      {step === 1 && (
        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold">¿Con quién?</h2>
          {[{ id: null as string | null, name: "Me da igual" }, ...data.professionals].map((p) => (
            <button key={p.id ?? "any"} onClick={() => { setProId(p.id); setStep(2); }}
              className="w-full flex items-center gap-3 bg-white border border-linea rounded-2xl p-4 text-left">
              <span className="size-10 rounded-full bg-hueso grid place-items-center font-semibold">{p.id ? p.name[0]?.toUpperCase() : "★"}</span>
              <span className="font-medium">{p.name}</span>
            </button>
          ))}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-4">
          <h2 className="text-[18px] font-semibold">Elegí día y hora</h2>
          <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-1 [scrollbar-width:none]">
            {dias.map((d) => (
              <button key={d} onClick={() => { setDia(d); setSlot(null); }}
                className={cx("shrink-0 w-14 h-[68px] rounded-2xl flex flex-col items-center justify-center border",
                  d === dia ? "bg-tinta text-white border-tinta" : "bg-white border-linea")}>
                <span className={cx("text-[11px] capitalize", d === dia ? "text-white/70" : "text-gris")}>{weekdayShort(d)}</span>
                <span className="num text-[18px] font-semibold">{dayNum(d)}</span>
              </button>
            ))}
          </div>
          {error && <p className="text-[14px] text-mal">{error}</p>}
          {slots === null ? (
            <div className="grid grid-cols-4 gap-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-11 rounded-xl bg-white border border-linea animate-pulse" />)}</div>
          ) : horarios.length === 0 ? (
            <Card className="p-6 text-center"><p className="font-medium">No hay horarios este día</p><p className="text-[14px] text-gris mt-1">Probá con otro día.</p></Card>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {horarios.map((s) => (
                <button key={s.starts_at} onClick={() => { setSlot(s); setError(null); setStep(3); }}
                  className="h-11 rounded-xl bg-white border border-linea num font-medium hover:border-tinta">{timeOf(s.starts_at)}</button>
              ))}
            </div>
          )}
        </section>
      )}

      {step === 3 && (
        <section className="space-y-4">
          <h2 className="text-[18px] font-semibold">Tus datos</h2>
          <Field label="Nombre y apellido"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" /></Field>
          <Field label="Celular" hint="Para avisarte si hay algún cambio."><Input inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" placeholder="291 512 3456" /></Field>
          {b.require_email && <Field label="Mail"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></Field>}
          <Field label="¿Algo que tengamos que saber? (opcional)"><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          {error && <p className="text-[14px] text-mal">{error}</p>}
          <Button size="lg" className="w-full" loading={sending}
            disabled={form.name.trim().length < 2 || form.phone.replace(/\D/g, "").length < 8 || (b.require_email && !form.email.includes("@"))}
            onClick={confirmar}>Confirmar turno</Button>
        </section>
      )}
    </main>
  );
}
