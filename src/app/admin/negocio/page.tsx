"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Ban, CalendarPlus, CircleDollarSign, Eye, Layers, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { QUIEN, fecha, fechaCorta, relativo, textoEvento, vence, type Ficha } from "@/lib/admin";
import { precio, type Plan } from "@/lib/plan";
import { ROL, type Rol } from "@/lib/useBusiness";
import { RUBROS, ICONO } from "@/lib/rubros";
import { addDays, localDate, money, plural, waLink } from "@/lib/format";
import { Aviso, Button, Chip, Field, FullMessage, Input, Segmented, Sheet, Skeleton, Stepper, Textarea, Volver, btnBase, btnSize, btnVariant, cx } from "@/components/ui";
import { Dato, EstadoPlan, LogoNegocio, Panel } from "@/components/admin";

type Accion = "prueba" | "plan" | "pago" | "suspender" | null;
const n = (v: number) => Number(v).toLocaleString("es-AR");

export default function AdminNegocio() {
  const [id, setId] = useState<string | null>(null);
  const [f, setF] = useState<Ficha | null | undefined>(undefined);
  const [accion, setAccion] = useState<Accion>(null);
  const [saving, setSaving] = useState<string | null>(null); // la acción que se está guardando
  const [nota, setNota] = useState("");
  // formularios de las acciones
  const [dias, setDias] = useState(7);
  const [plan, setPlan] = useState<string>("");
  const [modoPago, setModoPago] = useState<"meses" | "fecha">("meses");
  const [meses, setMeses] = useState(1);
  const [hasta, setHasta] = useState(addDays(localDate(), 30));
  const [notaPago, setNotaPago] = useState("");
  const [motivo, setMotivo] = useState("");

  const cargar = useCallback(async (bid: string) => {
    const { data, error } = await supabase.rpc("admin_business", { p_id: bid });
    if (error) { toast.error(errorMsg(error)); setF(null); return; }
    const d = data as Ficha | null;
    setF(d);
    if (d) { setNota(d.note ?? ""); setPlan(d.subscription.plan_id ?? ""); }
  }, []);
  useEffect(() => {
    const bid = new URLSearchParams(window.location.search).get("id");
    if (!bid) { setF(null); return; }
    setId(bid); cargar(bid);
  }, [cargar]);

  async function hacer(action: string, value: Record<string, unknown>, ok: string) {
    if (!id) return;
    setSaving(action);
    const { error } = await supabase.rpc("admin_action", { p_business: id, p_action: action, p_value: value });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    setAccion(null);
    toast.success(ok);
    cargar(id);
  }

  if (f === undefined) return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-6 w-28" /><Skeleton className="h-[72px] !rounded-[18px]" />
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 gap-4"><Skeleton className="h-[320px] !rounded-[18px] lg:col-span-2" /><Skeleton className="h-[320px] !rounded-[18px]" /></div>
    </div>
  );
  if (!f) return <FullMessage img={ICONO.lupa} title="No encontramos ese negocio" text="Puede que lo hayan eliminado."><Link href="/admin/negocios/" className={cx(btnBase, btnSize.md, btnVariant.primario)}>Volver a Negocios</Link></FullMessage>;

  const b = f.business, s = f.subscription, u = f.usage;
  const v = vence({ estado: s.estado, trial_ends_at: s.trial_ends_at, current_period_end: s.current_period_end, provider: s.provider });
  const suspendido = s.status === "suspended";
  const conDebito = s.provider === "mercadopago" && (s.status === "active" || s.status === "past_due");
  const wa = waLink(f.owner?.phone ?? b.whatsapp, `Hola! Te escribo por ${b.name}.`);
  const elegido = f.plans.find((p) => p.id === plan);

  return (
    <div className="space-y-5">
      <Volver href="/admin/negocios/">Negocios</Volver>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 -mt-2">
        <LogoNegocio logo={b.logo_url} rubro={b.rubro} size={56} />
        <div className="flex-1 min-w-[200px]">
          <div className="flex items-center gap-2.5 flex-wrap"><h1 className="text-[26px] font-semibold tracking-[-0.035em] leading-tight">{b.name}</h1><EstadoPlan estado={s.estado} /></div>
          <p className="text-[13.5px] text-tinta-3 mt-0.5 num">/r/{b.slug} · {RUBROS.find((r) => r.id === b.rubro)?.label ?? b.rubro} · alta el {fecha(b.created_at)}</p>
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Link href={`/admin/ver/?id=${b.id}`} className={cx(btnBase, btnSize.sm, btnVariant.secundario, "max-sm:flex-1")}><Eye className="size-4" /> Ver como</Link>
          <a href={`/r/${b.slug}`} target="_blank" rel="noreferrer" className={cx(btnBase, btnSize.sm, btnVariant.secundario, "max-sm:flex-1")}>Su web <ArrowUpRight className="size-4" /></a>
        </div>
      </header>

      {f.principal && <Aviso>Es una sede de <span className="font-semibold">{f.brand?.name ?? f.principal.name}</span>. El plan es el de la sede principal (<Link href={`/admin/negocio/?id=${f.principal.id}`} onClick={() => { setF(undefined); cargar(f.principal!.id); setId(f.principal!.id); }} className="font-semibold underline underline-offset-2">{f.principal.name}</Link>): lo que cambies acá vale para toda la marca.</Aviso>}
      {suspendido && <Aviso tono="mal">Cuenta suspendida{s.suspended_reason ? `: ${s.suspended_reason}` : "."} El panel está en solo lectura y la web no toma reservas.</Aviso>}

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 space-y-4">
          <Panel titulo="Suscripción">
            <div className="px-5 pt-2 pb-4">
              <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                <p className="text-[24px] font-semibold tracking-[-0.03em] leading-tight">{s.plan ? s.plan.name : "Sin plan elegido"}</p>
                {s.plan && <p className="text-[15px] text-tinta-2 num pb-0.5">{precio(s.plan.price)} por mes</p>}
              </div>
              <dl className="mt-3 divide-y divide-linea">
                <Dato l="Estado"><EstadoPlan estado={s.estado} /></Dato>
                {v.v && <Dato l={v.l}>{fecha(v.v)} <span className="text-tinta-3 font-normal">· {relativo(v.v)}</span></Dato>}
                {s.estado !== "prueba" && s.trial_ends_at && <Dato l="La prueba terminó">{fecha(s.trial_ends_at)}</Dato>}
                <Dato l="Forma de pago">{s.provider === "mercadopago" ? "Mercado Pago (débito automático)" : s.provider === "manual" ? "Manual" : "Todavía no pagó"}</Dato>
                {s.external_id && <Dato l="Suscripción en Mercado Pago"><span className="text-[13px] font-mono break-all">{s.external_id}</span></Dato>}
                {s.payer && <Dato l="Paga con">{s.payer}</Dato>}
                {s.canceled_at && <Dato l="Dio la baja">{fecha(s.canceled_at)}</Dato>}
              </dl>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                <Button size="sm" variant="secundario" onClick={() => { setDias(7); setAccion("prueba"); }} disabled={conDebito}><CalendarPlus className="size-4" /> Extender prueba</Button>
                <Button size="sm" variant="secundario" onClick={() => { setPlan(s.plan_id ?? ""); setAccion("plan"); }}><Layers className="size-4" /> Cambiar plan</Button>
                <Button size="sm" variant="secundario" onClick={() => { setPlan(s.plan_id ?? f.plans[0]?.id ?? ""); setNotaPago(""); setAccion("pago"); }} disabled={conDebito}><CircleDollarSign className="size-4" /> Marcar pagado</Button>
                {suspendido
                  ? <Button size="sm" onClick={() => hacer("reactivar", {}, "Cuenta reactivada")} loading={saving === "reactivar"}><RotateCcw className="size-4" /> Reactivar</Button>
                  : <Button size="sm" variant="peligro" onClick={() => { setMotivo(""); setAccion("suspender"); }}><Ban className="size-4" /> Suspender</Button>}
              </div>
              {conDebito && <p className="text-[12.5px] text-tinta-3 mt-2.5">Tiene débito automático activo: la prueba y el pago manual quedan bloqueados para no cobrarle dos veces.</p>}
            </div>
          </Panel>

          <Panel titulo="Uso">
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5 px-5 pt-3 pb-5">
              {[
                { l: "Turnos en 30 días", v: n(u.appointments_30d), d: `${n(u.appointments)} en total` },
                { l: "Por la web (30 días)", v: n(u.web_30d), d: u.appointments_30d ? `${Math.round((u.web_30d / u.appointments_30d) * 100)} % de los turnos` : "sin turnos" },
                { l: "Clientes", v: n(u.clients), d: "cargados" },
                { l: "Equipo activo", v: n(u.professionals), d: s.plan?.max_professionals ? `de ${s.plan.max_professionals} del plan` : "sin límite" },
                { l: "Cobrado en 30 días", v: money(u.income_30d), d: "por el negocio" },
                { l: "Servicios", v: n(u.services), d: "activos" },
                { l: "Productos", v: n(u.products), d: "activos" },
                { l: "Última actividad", v: u.last_activity ? relativo(u.last_activity) : "nunca", d: u.last_activity ? fechaCorta(u.last_activity) : "sin turnos" },
              ].map((x) => (
                <div key={x.l}><dt className="text-[12px] text-tinta-3">{x.l}</dt><dd className="num text-[22px] font-semibold tracking-[-0.03em] leading-none mt-1.5 first-letter:uppercase">{x.v}</dd><dd className="text-[12px] text-tinta-3 mt-1 num">{x.d}</dd></div>
              ))}
            </dl>
          </Panel>

          <Panel titulo="Historial">
            {f.events.length === 0 ? <p className="px-5 pb-5 pt-1 text-[14px] text-tinta-3">Todavía no pasó nada con esta suscripción.</p> : (
              <ol className="px-5 pb-4 pt-1">
                {f.events.map((e, i) => {
                  const t = textoEvento(e, f.plans);
                  return (
                    <li key={i} className="relative flex gap-3 pb-3.5 last:pb-0">
                      {i < f.events.length - 1 && <span aria-hidden className="absolute left-[4.5px] top-4 bottom-0 w-px bg-linea" />}
                      <span aria-hidden className={cx("relative size-2.5 rounded-full mt-[7px] shrink-0", e.kind.includes("rejected") || e.kind === "suspendida" || e.kind === "baja" || e.kind === "mp_cancelled" ? "bg-mal" : e.kind.startsWith("mp_") || e.kind === "pago_manual" ? "bg-ok" : "bg-gris")} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px]"><span className="font-medium">{t.titulo}</span>{t.extra && <span className="text-tinta-2"> · {t.extra}</span>}</p>
                        <p className="text-[12.5px] text-tinta-3 num">{fecha(e.created_at)} · {e.actor ?? QUIEN[e.actor_kind] ?? e.actor_kind}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel titulo="Dueño">
            <dl className="px-5 pt-1 pb-3 divide-y divide-linea">
              <Dato l="Mail"><a href={`mailto:${f.owner?.email ?? ""}`} className="underline underline-offset-2 decoration-linea hover:decoration-tinta">{f.owner?.email ?? "–"}</a></Dato>
              {f.owner?.name && <Dato l="Nombre">{f.owner.name}</Dato>}
              {(f.owner?.phone || b.whatsapp) && <Dato l="Celular">{wa ? <a href={wa} target="_blank" rel="noreferrer" className="underline underline-offset-2 decoration-linea hover:decoration-tinta">{f.owner?.phone || b.whatsapp}</a> : (f.owner?.phone || b.whatsapp)}</Dato>}
              <Dato l="Cuenta creada">{fecha(f.owner?.created_at)}</Dato>
              <Dato l="Último ingreso">{f.owner?.last_sign_in_at ? `${relativo(f.owner.last_sign_in_at)} · ${fechaCorta(f.owner.last_sign_in_at)}` : "–"}</Dato>
            </dl>
          </Panel>

          <Panel titulo={`Equipo con cuenta · ${f.team.length}`}>
            <ul className="px-5 pt-1 pb-3 divide-y divide-linea">
              {f.team.map((m) => (
                <li key={m.email} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                  <span className="min-w-0"><span className="block font-medium truncate">{m.name ?? m.email.split("@")[0]}</span><span className="block text-[12.5px] text-tinta-3 truncate">{m.email}</span></span>
                  <span className={cx("shrink-0 h-[22px] px-2 rounded-full text-[11px] font-semibold inline-flex items-center", m.role === "dueno" ? "bg-tinta text-sobre" : "bg-hueso-2 text-tinta-2")}>{ROL[m.role as Rol]?.nombre ?? m.role}</span>
                </li>
              ))}
            </ul>
          </Panel>

          {f.sites.length > 0 && (
            <Panel titulo={`Otras sedes de ${f.brand?.name ?? "la marca"}`}>
              <ul className="px-2 pb-2 pt-1">
                {f.sites.map((x) => (
                  <li key={x.id}><Link href={`/admin/negocio/?id=${x.id}`} onClick={() => { setF(undefined); setId(x.id); cargar(x.id); }} className="flex items-center justify-between gap-3 px-3 min-h-11 rounded-[12px] text-[14.5px] font-medium hover:bg-hueso-2/60"><span className="truncate">{x.name}</span><span className="text-[12.5px] text-tinta-3 font-normal truncate">/r/{x.slug}</span></Link></li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel titulo="Nota interna">
            <div className="px-5 pt-2 pb-5 space-y-2.5">
              <Textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={4} maxLength={4000} placeholder="Solo la ven los admins. Ej.: le dimos un mes de regalo por la demo." className="text-[14.5px]" />
              <Button size="sm" variant="secundario" disabled={nota === (f.note ?? "")} loading={saving === "nota"} onClick={() => hacer("nota", { note: nota }, "Nota guardada")}>{nota === (f.note ?? "") ? "Guardada" : "Guardar nota"}</Button>
            </div>
          </Panel>
        </div>
      </div>

      {/* ---------- Acciones ---------- */}
      <Sheet open={accion === "prueba"} onClose={() => setAccion(null)} title="Extender la prueba"
        footer={<Button size="lg" className="w-full" loading={saving === "extender_prueba"} onClick={() => hacer("extender_prueba", { days: dias }, `Prueba extendida ${plural(dias, "día", "días")}`)}>Sumar {plural(dias, "día", "días")}</Button>}>
        <div className="space-y-4">
          <p className="text-[14.5px] text-tinta-2">{s.estado === "prueba" ? `Hoy la prueba termina el ${fecha(s.trial_ends_at)}.` : "La cuenta vuelve a estar en prueba y recupera el acceso completo."}</p>
          <div className="flex flex-wrap gap-2">{[3, 7, 15, 30].map((d) => <Chip key={d} active={dias === d} onClick={() => setDias(d)}>{d} días</Chip>)}</div>
          <div className="flex items-center justify-between gap-3"><span className="text-[14px] text-tinta-2">Otra cantidad</span><Stepper value={dias} onChange={setDias} min={1} max={365} label="Días" editable /></div>
          <Aviso>Queda hasta el <span className="font-semibold num">{fecha(new Date(Math.max(Date.now(), s.estado === "prueba" && s.trial_ends_at ? new Date(s.trial_ends_at).getTime() : 0) + dias * 86400000).toISOString())}</span>.</Aviso>
        </div>
      </Sheet>

      <Sheet open={accion === "plan"} onClose={() => setAccion(null)} title="Cambiar el plan"
        footer={<Button size="lg" className="w-full" loading={saving === "plan"} disabled={plan === (s.plan_id ?? "")} onClick={() => hacer("plan", { plan_id: plan || null }, elegido ? `Plan cambiado a ${elegido.name}` : "Quedó sin plan")}>Guardar</Button>}>
        <div className="space-y-3">
          <ListaPlanes planes={f.plans} valor={plan} onChange={setPlan} conNinguno />
          <Aviso>Solo cambia el plan anotado (y sus límites). No cobra ni cambia fechas{conDebito ? ": el débito de Mercado Pago sigue con el monto anterior hasta que el negocio lo cambie desde su panel" : ""}.</Aviso>
        </div>
      </Sheet>

      <Sheet open={accion === "pago"} onClose={() => setAccion(null)} title="Marcar como pagado"
        footer={<Button size="lg" variant="acento" className="w-full" loading={saving === "pago_manual"} disabled={!plan}
          onClick={() => hacer("pago_manual", { plan_id: plan, ...(modoPago === "meses" ? { months: meses } : { until: hasta }), note: notaPago.trim() }, "Pago cargado: la cuenta quedó activa")}>
          Activar {elegido ? `${elegido.name} · ${modoPago === "meses" ? plural(meses, "mes", "meses") : `hasta el ${fechaCorta(`${hasta}T12:00:00-03:00`)}`}` : ""}
        </Button>}>
        <div className="space-y-4">
          <p className="text-[14.5px] text-tinta-2">Para cuando te pagan por transferencia o en mano. La cuenta queda activa hasta la fecha que pongas.</p>
          <ListaPlanes planes={f.plans.filter((p) => p.active || p.id === s.plan_id)} valor={plan} onChange={setPlan} />
          <Segmented label="Hasta cuándo" value={modoPago} onChange={setModoPago} options={[{ value: "meses", label: "Por meses" }, { value: "fecha", label: "Hasta una fecha" }]} />
          {modoPago === "meses"
            ? <div className="flex items-center justify-between gap-3"><span className="text-[14px] text-tinta-2">{elegido ? `${precio(elegido.price * meses)} en total` : "Meses pagos"}</span><Stepper value={meses} onChange={setMeses} min={1} max={36} label="Meses" sufijo={meses === 1 ? "mes" : "meses"} /></div>
            : <Field label="Pago hasta el"><Input type="date" value={hasta} min={localDate()} onChange={(e) => setHasta(e.target.value)} /></Field>}
          <Field label="Nota (opcional)"><Input value={notaPago} onChange={(e) => setNotaPago(e.target.value)} maxLength={120} placeholder="Ej.: transferencia del 5/12" /></Field>
        </div>
      </Sheet>

      <Sheet open={accion === "suspender"} onClose={() => setAccion(null)} title="Suspender la cuenta"
        footer={<Button size="lg" variant="peligro" className="w-full !bg-mal !text-white" loading={saving === "suspender"} onClick={() => hacer("suspender", { reason: motivo.trim() }, "Cuenta suspendida")}>Suspender {b.name}</Button>}>
        <div className="space-y-4">
          <Aviso tono="mal">El panel queda en solo lectura y la web deja de tomar reservas al instante. No se borra nada y lo podés revertir con “Reactivar”.</Aviso>
          <Field label="Motivo (queda en el historial)"><Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Ej.: tres pagos rechazados" /></Field>
        </div>
      </Sheet>
    </div>
  );
}

function ListaPlanes({ planes, valor, onChange, conNinguno }: { planes: Plan[]; valor: string; onChange: (id: string) => void; conNinguno?: boolean }) {
  const fila = (id: string, nombre: string, detalle: string) => {
    const on = valor === id;
    return (
      <button key={id || "ninguno"} type="button" role="radio" aria-checked={on} onClick={() => onChange(id)}
        className={cx("w-full flex items-center gap-3 text-left px-4 min-h-[56px] py-2 rounded-[14px] border bg-tarjeta transition-[border-color,box-shadow] duration-150", on ? "border-tinta shadow-[0_0_0_1px_var(--color-tinta)]" : "border-linea hover:border-gris")}>
        <span className={cx("size-5 rounded-full border-[1.5px] grid place-items-center shrink-0", on ? "border-tinta" : "border-gris/70")}>{on && <span className="size-2.5 rounded-full bg-tinta" />}</span>
        <span className="flex-1 min-w-0 font-semibold tracking-[-0.01em]">{nombre}</span>
        <span className="text-[13.5px] text-tinta-3 num">{detalle}</span>
      </button>
    );
  };
  return (
    <div role="radiogroup" aria-label="Plan" className="space-y-2">
      {planes.map((p) => fila(p.id, p.name, `${precio(p.price)} por mes`))}
      {conNinguno && fila("", "Sin plan", "que lo elija el negocio")}
    </div>
  );
}
