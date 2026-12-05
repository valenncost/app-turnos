"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CreditCard, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import {
  DIAS_PRUEBA, ESTADO_PLAN, PAGOS_SIN_CONFIGURAR, bajaConDebito, diasHasta, enDias, equipoDe, fechaLarga, finDe, noAlcanza, pagarPlan, precio,
  type Plan, type Suscripcion,
} from "@/lib/plan";
import { ICONO } from "@/lib/rubros";
import { APP_NAME, SOPORTE_MAIL, SOPORTE_WHATSAPP } from "@/lib/brand";
import { waLink, plural } from "@/lib/format";
import { Aviso, Button, Card, Empty, Field, Icon3D, Input, Money, PageHeader, Sheet, Skeleton, Textarea, Volver, WhatsAppButton, cx, useLast } from "@/components/ui";

const paga = (s: Suscripcion) => s.estado === "activo" || s.estado === "en_mora";

/** La tarjeta oscura: en qué está el plan hoy */
function Estado({ s }: { s: Suscripcion }) {
  const fin = finDe(s);
  const d = diasHasta(fin);
  const e = ESTADO_PLAN[s.estado];
  const pill = <span className="shrink-0 inline-flex items-center gap-1.5 h-[26px] pl-2 pr-2.5 rounded-full bg-white/10 text-[12px] font-semibold"><span className={cx("size-1.5 rounded-full", s.estado === "activo" ? "bg-[#6fc79a]" : s.estado === "prueba" ? "bg-white" : "bg-acento")} />{e.nombre}</span>;
  return (
    <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden" aria-label="Estado de tu plan">
      <Icon3D src={ICONO.corona} size={84} className="absolute -top-3 -right-2 rotate-12 animate-flota" />
      <div className="flex items-center gap-2.5">
        <p className="text-[13px] text-white/60">{s.estado === "prueba" ? "Prueba gratis" : s.plan ? `Plan ${s.plan.name}` : "Tu plan"}</p>
        {pill}
      </div>
      {s.estado === "prueba" ? (
        <>
          <p className="num font-semibold tracking-[-0.04em] leading-none text-[48px] mt-3">{d}<span className="text-[20px] font-medium tracking-[-0.02em] text-white/60 ml-2">{d === 1 ? "día" : "días"}</span></p>
          <div className="h-1.5 mt-5 rounded-full bg-white/10" role="progressbar" aria-label="Días de prueba usados" aria-valuemin={0} aria-valuemax={DIAS_PRUEBA} aria-valuenow={Math.max(0, DIAS_PRUEBA - d)}>
            <div className="h-full rounded-full bg-acento transition-[width] duration-700 ease-[var(--ease-salida)]" style={{ width: `${Math.min(100, Math.max(4, ((DIAS_PRUEBA - d) / DIAS_PRUEBA) * 100))}%` }} />
          </div>
          <p className="text-[13.5px] text-white/60 mt-3">Termina el {fechaLarga(s.trial_ends_at)}.{s.plan ? ` Elegiste ${s.plan.name}: falta activarlo.` : " Probás todo, sin límites."}</p>
        </>
      ) : paga(s) || s.estado === "baja" ? (
        <>
          <p className="mt-3">{s.plan ? <><Money value={s.plan.price} className="text-[48px]" /><span className="text-[15px] text-white/60 ml-2">por mes</span></> : <span className="text-[30px] font-semibold tracking-[-0.03em]">Sin plan</span>}</p>
          <p className="text-[13.5px] text-white/60 mt-4 num">
            {s.estado === "en_mora" ? "No pudimos cobrar el último mes. Revisá tu medio de pago en Mercado Pago."
              : s.estado === "baja" ? `Lo diste de baja. Tenés acceso ${fin ? `hasta el ${fechaLarga(fin)}` : enDias(d)}.`
              : fin ? `${s.provider === "manual" ? "Pago hasta el" : "Se renueva el"} ${fechaLarga(fin)}${s.provider === "mercadopago" ? " · Mercado Pago" : ""}` : "Al día."}
          </p>
        </>
      ) : (
        <>
          <p className="text-[30px] font-semibold tracking-[-0.035em] leading-[1.1] mt-3 max-w-[14ch]">{s.estado === "suspendido" ? "Cuenta suspendida" : s.status === "trial" ? "Tu prueba terminó" : "Tu plan venció"}</p>
          <p className="text-[13.5px] text-white/60 mt-3 max-w-[420px]">El panel quedó en solo lectura y tu web no toma reservas. {s.estado === "suspendido" ? "Escribinos para reactivarla." : "No se borró nada: elegí un plan y seguís donde estabas."}</p>
        </>
      )}
      <p className="flex items-center gap-2 text-[13px] text-white/60 mt-4 pt-4 border-t border-white/10 num">
        <Users className="size-4" /> Hoy usás {plural(s.usage.professionals, "persona activa", "personas activas")}{s.usage.sites > 1 ? ` y ${s.usage.sites} sedes` : ""}.
      </p>
    </section>
  );
}

function TarjetaPlan({ p, s, onElegir }: { p: Plan; s: Suscripcion; onElegir: (p: Plan) => void }) {
  const mio = s.plan?.id === p.id;
  const motivo = noAlcanza(p, s.usage);
  const pagando = paga(s);
  const manual = pagando && s.provider === "manual";
  return (
    <li className={cx("relative flex flex-col bg-tarjeta rounded-[var(--radius-card)] border p-5 transition-[border-color,box-shadow] duration-200",
      mio ? "border-tinta shadow-[0_0_0_1px_var(--color-tinta)]" : "border-linea shadow-card")}>
      <div className="flex items-center justify-between gap-2 min-h-[26px]">
        <h3 className="text-[17px] font-semibold tracking-[-0.02em]">{p.name}</h3>
        {mio && <span className="inline-flex items-center gap-1 h-[24px] px-2.5 rounded-full bg-tinta text-sobre text-[12px] font-semibold">{pagando ? "Tu plan" : "Elegido"}</span>}
      </div>
      <p className="mt-3"><Money value={p.price} className="text-[34px]" /><span className="text-[13.5px] text-tinta-3 ml-1.5">por mes</span></p>
      {p.description && <p className="text-[13.5px] text-tinta-3 mt-1.5">{p.description}</p>}
      <ul className="mt-4 mb-5 space-y-2 text-[14px]">
        {(p.features.length ? p.features : [equipoDe(p)]).map((f) => (
          <li key={f} className="flex items-start gap-2"><Check className="size-4 mt-[3px] shrink-0 text-tinta-3" strokeWidth={2.4} /><span>{f}</span></li>
        ))}
      </ul>
      <div className="mt-auto">
        {!s.is_owner || s.estado === "suspendido" ? null
          : mio && pagando ? <p className="h-12 grid place-items-center text-[14px] font-medium text-tinta-3">Es el que tenés hoy</p>
          : manual ? null
          : motivo ? <><Button variant="secundario" className="w-full" disabled>No te alcanza</Button><p className="text-[12.5px] text-tinta-3 text-center mt-2">{motivo}: este plan permite {p.max_sites != null && s.usage.sites > p.max_sites ? "una sola sede" : equipoDe(p).toLowerCase()}.</p></>
          : <Button variant={mio ? "acento" : "secundario"} className="w-full" onClick={() => onElegir(p)}>{pagando ? `Cambiar a ${p.name}` : mio ? "Activar y pagar" : `Elegir ${p.name}`}{mio && <ArrowRight className="size-4" />}</Button>}
      </div>
    </li>
  );
}

export default function TuPlan() {
  const { business, user, plan: s, recargarPlan } = useBusiness();
  const b = business!;
  const [elegido, setElegido] = useState<Plan | null>(null);
  const p = useLast(elegido);
  const [mail, setMail] = useState("");
  const [pagando, setPagando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baja, setBaja] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const vueltas = useRef(0);

  useEffect(() => { setMail(user?.email ?? ""); }, [user?.email]);
  // Vuelta de Mercado Pago: el plan se activa cuando llega su aviso (puede tardar un ratito)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("pago") !== "ok") return;
    window.history.replaceState(null, "", "/panel/plan/");
    setEsperando(true);
    const t = setInterval(async () => {
      const n = await recargarPlan();
      if (n?.estado === "activo" || ++vueltas.current >= 10) { clearInterval(t); setEsperando(false); if (n?.estado === "activo") toast.success("¡Tu plan está activo!"); }
    }, 4000);
    return () => clearInterval(t);
  }, [recargarPlan]);

  if (!s) return (
    <div className="space-y-5 max-w-[680px]">
      <div className="lg:hidden -mb-2"><Volver href="/panel/cuenta/">Mi cuenta</Volver></div>
      <PageHeader eyebrow={b.name} title="Tu plan" />
      <Card><Empty img={ICONO.corona} title="Todavía no hay planes para elegir" text={`Por ahora usás ${APP_NAME} sin límites. Cuando estén los planes, los vas a ver acá.`} /></Card>
    </div>
  );

  const abrir = (x: Plan) => { setError(null); setElegido(x); };
  async function pagar() {
    if (!p || !s) return;
    setPagando(true); setError(null);
    // queda anotado qué plan quiere, aunque el pago online todavía no esté
    if (!paga(s)) {
      const { error: e } = await supabase.rpc("choose_plan", { p_business: b.id, p_plan: p.id });
      if (e) { setPagando(false); return setError(errorMsg(e)); }
    }
    const r = await pagarPlan(b.id, p.id, mail.trim());
    if (!r.ok) {
      setPagando(false);
      await recargarPlan();
      return setError(r.error.includes(PAGOS_SIN_CONFIGURAR)
        ? `Todavía no tenemos el pago online. Ya te dejamos anotado el plan ${p.name}: ${SOPORTE_WHATSAPP || SOPORTE_MAIL ? "escribinos y lo activamos." : "te vamos a contactar para activarlo."}`
        : r.error);
    }
    if (typeof r.data.url === "string") { window.location.assign(r.data.url); return; }
    // con un débito ya activo, el cambio de plan no pasa por Mercado Pago de nuevo
    setPagando(false); setElegido(null);
    await recargarPlan();
    toast.success(`Listo: pasaste a ${p.name}`);
  }
  async function darDeBaja() {
    if (!s) return;
    setSaving(true);
    const conDebito = s.provider === "mercadopago" && (s.status === "active" || s.status === "past_due");
    const r = conDebito ? await bajaConDebito(b.id, motivo.trim()) : await supabase.rpc("cancel_subscription", { p_business: b.id, p_reason: motivo.trim() || null }).then(({ error: e }) => (e ? { ok: false as const, error: errorMsg(e) } : { ok: true as const }));
    setSaving(false);
    if (!r.ok) return toast.error(r.error);
    setBaja(false); setMotivo("");
    await recargarPlan();
    toast.success("Listo, diste de baja tu plan", { description: "Podés volver cuando quieras: no se borra nada." });
  }
  async function volver() {
    setSaving(true);
    const { error: e } = await supabase.rpc("resume_subscription", { p_business: b.id });
    setSaving(false);
    if (e) return toast.error(errorMsg(e));
    await recargarPlan();
    toast.success("¡Qué bueno que te quedás!");
  }

  const fin = finDe(s);
  const soporte = waLink(SOPORTE_WHATSAPP, `Hola! Les escribo por el plan de ${b.name}.`);
  const puedeBaja = s.is_owner && (s.estado === "prueba" || paga(s));
  return (
    <div className="space-y-6">
      <div className="space-y-5 max-w-[680px]">
        <div className="lg:hidden -mb-2"><Volver href="/panel/cuenta/">Mi cuenta</Volver></div>
        <PageHeader eyebrow={b.name} title="Tu plan" />
        {esperando && <Aviso tono="ok" className="flex items-center gap-3"><span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0" />¡Gracias! Estamos esperando la confirmación de Mercado Pago. Suele tardar menos de un minuto.</Aviso>}
        <Estado s={s} />
        {s.principal && <Aviso>El plan es uno solo para todas tus sedes y está a nombre de <span className="font-semibold">{s.principal}</span>.</Aviso>}
        {!s.is_owner && <Aviso>Solo el dueño puede elegir, pagar o dar de baja el plan.</Aviso>}
        {s.is_owner && s.estado === "baja" && s.provider !== "mercadopago" && (
          <Card className="p-4 flex flex-wrap items-center gap-3">
            <p className="flex-1 min-w-[200px] text-[14.5px] text-tinta-2">¿Te arrepentiste? Podés seguir como estabas.</p>
            <Button loading={saving} onClick={volver}>Volver a activar</Button>
          </Card>
        )}
        {s.is_owner && paga(s) && s.provider === "manual" && (
          <Aviso>Tu plan lo activamos a mano. Para renovarlo o cambiarlo, {soporte || SOPORTE_MAIL ? "escribinos." : "avisanos y lo actualizamos."}{soporte && <WhatsAppButton href={soporte} size="sm" className="mt-3 w-full sm:w-auto">Escribirnos</WhatsAppButton>}</Aviso>
        )}
      </div>

      <section aria-labelledby="planes">
        <h2 id="planes" className="subtitulo mb-3">{paga(s) ? "Cambiar de plan" : "Elegí tu plan"}</h2>
        {s.plans.length === 0 ? <Skeleton className="h-[280px] !rounded-[22px]" /> : (
          <ul className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {s.plans.map((x) => <TarjetaPlan key={x.id} p={x} s={s} onElegir={abrir} />)}
          </ul>
        )}
        <p className="text-[13px] text-tinta-3 mt-3">Precios en pesos, por mes. Sin permanencia: lo das de baja cuando quieras.</p>
      </section>

      {puedeBaja && (
        <div className="max-w-[680px] pt-2">
          <button type="button" onClick={() => setBaja(true)} className="inline-flex items-center min-h-11 text-[14px] font-medium text-tinta-3 underline underline-offset-4 decoration-linea hover:text-mal hover:decoration-mal transition-colors">Dar de baja mi plan</button>
        </div>
      )}

      <Sheet open={!!elegido} onClose={() => setElegido(null)} title={p ? `Plan ${p.name}` : "Plan"}
        footer={<>
          <Button size="lg" variant="acento" className="w-full" loading={pagando} disabled={!/^\S+@\S+\.\S+$/.test(mail.trim())} onClick={pagar}>
            <CreditCard className="size-[18px]" /> {paga(s) && s.provider === "mercadopago" ? `Cambiar a ${p?.name}` : `Pagar ${p ? precio(p.price) : ""} por mes`}
          </Button>
          <p className="text-[12.5px] text-tinta-3 text-center text-balance">Se debita todos los meses con Mercado Pago. Antes de confirmar vas a ver el monto y la fecha del primer cobro.</p>
        </>}>
        {p && (
          <div className="space-y-4">
            <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-4">
              <div className="flex items-end justify-between gap-3">
                <p className="text-[15px] text-tinta-2 pb-1">{p.description ?? equipoDe(p)}</p>
                <p className="shrink-0"><Money value={p.price} className="text-[28px]" /><span className="text-[13px] text-tinta-3 ml-1">/mes</span></p>
              </div>
              <ul className="mt-3.5 pt-3.5 border-t border-linea space-y-1.5 text-[14px]">
                {(p.features.length ? p.features : [equipoDe(p)]).map((f) => <li key={f} className="flex items-start gap-2"><Check className="size-4 mt-[3px] shrink-0 text-tinta-3" strokeWidth={2.4} />{f}</li>)}
              </ul>
            </div>
            {!(paga(s) && s.provider === "mercadopago") && (
              <Field label="Mail de tu cuenta de Mercado Pago" hint="Tiene que ser el mismo con el que entrás a Mercado Pago.">
                <Input type="email" inputMode="email" autoComplete="email" spellCheck={false} value={mail} onChange={(e) => setMail(e.target.value)} />
              </Field>
            )}
            {error && <Aviso tono={error.includes("anotado") ? "neutro" : "mal"}>{error}</Aviso>}
          </div>
        )}
      </Sheet>

      <Sheet open={baja} onClose={() => setBaja(false)} title="¿Dar de baja tu plan?"
        footer={<div className="grid grid-cols-2 gap-2">
          <Button variant="secundario" onClick={() => setBaja(false)}>Mejor me quedo</Button>
          <Button variant="peligro" loading={saving} onClick={darDeBaja}>Dar de baja</Button>
        </div>}>
        <div className="space-y-4">
          <ul className="bg-tarjeta border border-linea rounded-[var(--radius-card)] divide-y divide-linea text-[14.5px]">
            <li className="px-4 py-3">{fin && diasHasta(fin) > 0 ? <>Seguís usando todo <span className="font-semibold">hasta el {fechaLarga(fin)}</span>.</> : "El acceso se corta hoy."}</li>
            <li className="px-4 py-3">Después, el panel queda en solo lectura y tu web deja de tomar reservas.</li>
            <li className="px-4 py-3">No se borra nada: si volvés, está todo como lo dejaste.</li>
            {s.provider === "mercadopago" && paga(s) && <li className="px-4 py-3">Cortamos el débito en Mercado Pago: no se te cobra más.</li>}
          </ul>
          <Field label="¿Nos contás por qué? (opcional)"><Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} placeholder="Nos ayuda a mejorar" /></Field>
        </div>
      </Sheet>
    </div>
  );
}
