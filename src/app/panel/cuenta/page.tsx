"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ChevronRight, LogOut, Monitor, Moon, ShieldCheck, Sun, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { ROL, useBusiness } from "@/lib/useBusiness";
import { loadCatalog, loadHorarios, type Horarios, type Professional } from "@/lib/data";
import { aSemana, conHorarioPropio } from "@/lib/agenda";
import { useTema, type Tema } from "@/lib/tema";
import { ICONO } from "@/lib/rubros";
import { APP_NAME } from "@/lib/brand";
import { ESTADO_PLAN, diasHasta, enDias, fechaLarga, finDe, precio, type Suscripcion } from "@/lib/plan";
import { Avatar, Aviso, Button, Card, Field, Icon3D, Img, Input, PageHeader, Seccion, Sheet, Volver, btnBase, btnSize, btnVariant, cx } from "@/components/ui";
import { DIAS } from "@/components/ajustes/horario-editor";

const TEMAS: { id: Tema; l: string; d: string; icon: typeof Sun }[] = [
  { id: "sistema", l: "Automático", d: "Como tu celu", icon: Monitor },
  { id: "claro", l: "Claro", d: "Siempre claro", icon: Sun },
  { id: "oscuro", l: "Oscuro", d: "Siempre oscuro", icon: Moon },
];

export default function Cuenta() {
  const router = useRouter();
  const { business, user, rol, proId, reload, plan, admin, sedes } = useBusiness();
  const b = business!;
  const { tema, oscuro, elegir } = useTema();
  const meta = (user?.user_metadata ?? {}) as { full_name?: string; phone?: string };
  const [yo, setYo] = useState<Professional | null>(null);
  const [horarios, setHorarios] = useState<Horarios | null>(null);
  const [f, setF] = useState({ nombre: "", celu: "", mail: "" });
  const [clave, setClave] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [borrar, setBorrar] = useState(false);

  useEffect(() => {
    loadCatalog(b.id).then((c) => setYo(c.professionals.find((p) => p.id === proId) ?? null));
    if (rol === "profesional") loadHorarios(b.id).then(setHorarios);
  }, [b.id, proId, rol]);
  const uid = user?.id;
  useEffect(() => {
    setF({ nombre: meta.full_name ?? "", celu: meta.phone ?? "", mail: user?.email ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const nombre = f.nombre.trim() || yo?.name || user?.email?.split("@")[0] || "Vos";
  const cambio = f.nombre.trim() !== (meta.full_name ?? "") || f.celu.trim() !== (meta.phone ?? "") || f.mail.trim() !== (user?.email ?? "");
  const mailMal = !/^\S+@\S+\.\S+$/.test(f.mail.trim());

  async function guardar() {
    setSaving("datos");
    const cambiaMail = f.mail.trim() !== (user?.email ?? "");
    const { error } = await supabase.auth.updateUser({ data: { full_name: f.nombre.trim(), phone: f.celu.trim() }, ...(cambiaMail ? { email: f.mail.trim() } : {}) });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Datos guardados", { description: cambiaMail ? "Te mandamos un mail a la dirección nueva para confirmarla." : undefined });
    reload();
  }
  async function cambiarClave() {
    setSaving("clave");
    const { error } = await supabase.auth.updateUser({ password: clave });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Contraseña cambiada"); setClave("");
  }
  async function salir() {
    setSaving("salir");
    await supabase.auth.signOut();
    router.replace("/ingresar/");
  }
  const semana = horarios && proId ? aSemana(conHorarioPropio(horarios, proId) ? horarios.pros[proId] : horarios.local) : null;

  return (
    <div className="space-y-9 max-w-[680px]">
      <div className="space-y-5">
        <div className="lg:hidden -mb-2"><Volver href="/panel/mas/">Más</Volver></div>
        <PageHeader eyebrow={b.name} title="Mi cuenta" />
        <div className="tarjeta-tinta rounded-[var(--radius-card)] flex items-center gap-4 p-4">
          {yo?.photo_url ? <Img src={yo.photo_url} className="size-14 rounded-2xl object-cover" /> : <Avatar name={nombre} size={56} className="!rounded-2xl" />}
          <span className="flex-1 min-w-0">
            <span className="block font-semibold tracking-[-0.01em] truncate">{nombre}</span>
            <span className="block text-[13px] text-white/60 truncate">{user?.email}</span>
          </span>
          <span className="shrink-0 h-[26px] px-2.5 rounded-full bg-white/10 text-[12px] font-semibold inline-flex items-center">{ROL[rol].nombre}</span>
        </div>
      </div>

      <Seccion icon={ICONO.persona} title="Tus datos" text="Con qué nombre y mail entrás a la app.">
        <Card className="p-4 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Nombre y apellido"><Input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoComplete="name" maxLength={60} placeholder="Como querés que te digamos" /></Field>
            <Field label="Celular"><Input value={f.celu} onChange={(e) => setF({ ...f, celu: e.target.value })} type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="291 555 1234" /></Field>
          </div>
          <Field label="Mail" error={f.mail && mailMal ? "Revisá el mail: le falta algo." : null} hint={f.mail.trim() !== (user?.email ?? "") && !mailMal ? "Te va a llegar un mail a la dirección nueva para confirmarla." : undefined}>
            <Input value={f.mail} onChange={(e) => setF({ ...f, mail: e.target.value })} type="email" inputMode="email" autoComplete="email" spellCheck={false} />
          </Field>
          <Button className="w-full sm:w-auto" loading={saving === "datos"} disabled={!cambio || mailMal} onClick={guardar}>{cambio ? "Guardar cambios" : "Datos guardados"}</Button>
        </Card>
        <Card className="p-4 mt-3">
          <Field label="Contraseña nueva" hint="Al menos 6 caracteres. La actual sigue valiendo hasta que la cambies.">
            <div className="flex gap-2">
              <Input value={clave} onChange={(e) => setClave(e.target.value)} type="password" autoComplete="new-password" placeholder="••••••••" />
              <Button variant="secundario" className="!h-[52px] shrink-0" loading={saving === "clave"} disabled={clave.length < 6} onClick={cambiarClave}>Cambiar</Button>
            </div>
          </Field>
        </Card>
      </Seccion>

      {plan && (
        <Seccion icon={ICONO.corona} title="Tu plan" text={plan.principal ? `Lo maneja la sede principal (${plan.principal}).` : "Lo que pagás por mes y hasta cuándo."}>
          <ResumenPlan plan={plan} />
          {rol === "dueno" && (
            <Link href="/panel/sedes/" className="mt-3 flex items-center gap-3 px-4 min-h-[60px] bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] transition-colors hover:border-gris">
              <Icon3D src={ICONO.tienda} size={28} className="!drop-shadow-none" />
              <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold tracking-[-0.01em]">Sedes</span><span className="block text-[13px] text-tinta-3 truncate">{sedes.length > 1 ? `Tenés ${sedes.length} sedes en esta cuenta` : "¿Abrís otro local? Sumalo como sede"}</span></span>
              <ChevronRight className="size-5 text-gris" />
            </Link>
          )}
        </Seccion>
      )}

      <Seccion icon={ICONO.luna} title="Apariencia" text={tema === "sistema" ? `Automático: ahora se ve ${oscuro ? "oscuro" : "claro"}, como tu dispositivo.` : "Vale para este dispositivo."}>
        <div role="radiogroup" aria-label="Apariencia de la app" className="grid grid-cols-3 gap-2.5">
          {TEMAS.map(({ id, l, d, icon: I }) => {
            const on = tema === id;
            return (
              <button key={id} type="button" role="radio" aria-checked={on} onClick={() => elegir(id)}
                className={cx("flex flex-col items-start gap-2.5 p-3.5 rounded-[18px] border bg-tarjeta text-left transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.97]",
                  on ? "border-tinta shadow-[0_0_0_1px_var(--color-tinta)]" : "border-linea hover:border-gris")}>
                <span className={cx("size-10 rounded-[12px] grid place-items-center", on ? "bg-tinta text-sobre" : "bg-hueso-2 text-tinta-2")}><I className="size-[18px]" /></span>
                <span><span className="block font-semibold tracking-[-0.01em] text-[15px]">{l}</span><span className="block text-[12.5px] text-tinta-3">{d}</span></span>
              </button>
            );
          })}
        </div>
      </Seccion>

      {rol === "profesional" && (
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
      )}

      <Seccion icon={ICONO.candado} title="Sesión">
        <Card className="p-4 flex items-center gap-3">
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] text-tinta-3">Entraste como {ROL[rol].nombre.toLowerCase()}</span>
            <span className="block font-medium truncate">{user?.email ?? "–"}</span>
          </span>
          <Button variant="secundario" loading={saving === "salir"} onClick={salir}><LogOut className="size-4" /> Cerrar sesión</Button>
        </Card>
      </Seccion>

      {admin && (
        <Seccion icon={ICONO.ajustes} title={`Admin de ${APP_NAME}`} text="Solo lo ven los administradores de la plataforma.">
          <Link href="/admin/" className="flex items-center gap-3 px-4 min-h-[64px] bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] transition-colors hover:border-gris">
            <span className="size-10 rounded-[12px] bg-tinta text-sobre grid place-items-center shrink-0"><ShieldCheck className="size-[18px]" /></span>
            <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold tracking-[-0.01em]">Panel de administración</span><span className="block text-[13px] text-tinta-3 truncate">Negocios, pruebas, pagos y planes</span></span>
            <ChevronRight className="size-5 text-gris" />
          </Link>
        </Seccion>
      )}

      {rol === "dueno" && (
        <Seccion icon={ICONO.tacho} title="Eliminar el negocio" text="Para cuando no lo vas a usar más.">
          <Card className="p-4 flex flex-wrap items-center gap-3">
            <p className="flex-1 min-w-[220px] text-[14px] text-tinta-2">Borra <span className="font-semibold">{b.name}</span> con su agenda, clientes, cobros y web. No se puede deshacer.</p>
            <Button variant="peligro" onClick={() => setBorrar(true)}><Trash2 className="size-4" /> Eliminar mi negocio</Button>
          </Card>
        </Seccion>
      )}

      <EliminarSheet open={borrar} onClose={() => setBorrar(false)} />
    </div>
  );
}

/** Tarjeta corta con el estado del plan y el acceso a "Tu plan" */
function ResumenPlan({ plan: s }: { plan: Suscripcion }) {
  const e = ESTADO_PLAN[s.estado];
  const d = diasHasta(finDe(s));
  const fin = finDe(s);
  const titulo = s.estado === "prueba" ? "Prueba gratis" : s.plan ? `Plan ${s.plan.name}` : "Sin plan";
  const detalle =
    s.estado === "prueba" ? `Te ${d === 1 ? "queda 1 día" : `quedan ${d} días`}${s.plan ? ` · después seguís con ${s.plan.name}` : ""}`
    : s.estado === "activo" ? `${s.plan ? `${precio(s.plan.price)} por mes` : ""}${fin ? ` · ${s.provider === "manual" ? "pago hasta el" : "se renueva el"} ${fechaLarga(fin)}` : ""}`
    : s.estado === "en_mora" ? "No pudimos cobrar el último mes"
    : s.estado === "baja" ? `Lo diste de baja · tenés acceso hasta ${fin ? `el ${fechaLarga(fin)}` : enDias(d)}`
    : s.estado === "suspendido" ? "La cuenta está suspendida"
    : s.status === "trial" ? "Tu prueba terminó: el panel está en solo lectura" : "Tu plan venció: el panel está en solo lectura";
  return (
    <Card className="p-4 flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex-1 min-w-[200px]">
        <p className="flex items-center gap-2 flex-wrap">
          <span className="text-[17px] font-semibold tracking-[-0.02em]">{titulo}</span>
          <span className={cx("inline-flex items-center gap-1.5 text-[12px] font-semibold h-[24px] pl-2 pr-2.5 rounded-full", e.clase)}><span className={cx("size-1.5 rounded-full", e.punto)} />{e.nombre}</span>
        </p>
        <p className="text-[13.5px] text-tinta-3 mt-1 num">{detalle}</p>
      </div>
      <Link href="/panel/plan/" className={cx(btnBase, btnSize.md, s.is_owner && (s.estado === "vencido" || s.estado === "prueba" || s.estado === "en_mora") ? btnVariant.primario : btnVariant.secundario, "max-sm:w-full")}>
        {!s.is_owner ? "Ver el plan" : s.estado === "prueba" || s.estado === "vencido" ? "Ver planes" : "Administrar"} <ArrowRight className="size-4" />
      </Link>
    </Card>
  );
}

/** Dos pasos: primero qué se pierde, después escribir el nombre del negocio */
function EliminarSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { business } = useBusiness();
  const b = business!;
  const [paso, setPaso] = useState<1 | 2>(1);
  const [texto, setTexto] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setPaso(1); setTexto(""); } }, [open]);
  const igual = texto.trim().toLowerCase() === b.name.trim().toLowerCase();
  const { plan } = useBusiness();
  // con un débito activo en Mercado Pago, primero hay que dar de baja el plan (si no, se sigue cobrando)
  const conDebito = Boolean(plan && plan.provider === "mercadopago" && (plan.status === "active" || plan.status === "past_due") && plan.business_id === b.id && plan.usage.sites <= 1);

  async function eliminar() {
    setSaving(true);
    const { data, error } = await supabase.from("businesses").delete().eq("id", b.id).select("id");
    if (error || !data?.length) { setSaving(false); return toast.error(error ? errorMsg(error) : "No se pudo eliminar. Solo el dueño puede hacerlo"); }
    await supabase.auth.signOut();
    toast.success(`${b.name} se eliminó`, { description: "Gracias por haberlo probado." });
    router.replace("/");
  }
  return (
    <Sheet open={open} onClose={onClose} title={paso === 1 ? "¿Eliminar el negocio?" : "Último paso"}
      footer={paso === 1 ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secundario" onClick={onClose}>No, me quedo</Button>
          <Button variant="peligro" disabled={conDebito} onClick={() => setPaso(2)}>Sí, seguir</Button>
        </div>
      ) : (
        <>
          <Button size="lg" variant="peligro" className="w-full !bg-mal !text-white" loading={saving} disabled={!igual} onClick={eliminar}><Trash2 className="size-[18px]" /> Eliminar para siempre</Button>
          <Button variant="fantasma" className="w-full" onClick={onClose}>Cancelar</Button>
        </>
      )}>
      {paso === 1 ? (
        <div className="space-y-4">
          {conDebito && <Aviso tono="alerta">Tenés un plan con débito automático. <Link href="/panel/plan/" className="font-semibold underline underline-offset-2">Dalo de baja primero</Link>, así Mercado Pago no te lo sigue cobrando.</Aviso>}
          <div className="flex items-start gap-3 rounded-[16px] bg-mal-suave text-mal p-4">
            <TriangleAlert className="size-5 shrink-0 mt-0.5" />
            <p className="text-[14.5px] leading-snug"><span className="font-semibold">Se borra todo lo de {b.name}</span> y no hay forma de recuperarlo.</p>
          </div>
          <ul className="bg-tarjeta border border-linea rounded-[var(--radius-card)] divide-y divide-linea text-[15px]">
            {["La agenda y todos los turnos", "Tus clientes, sus fichas, fotos y tarjetas de sellos", "Cobros, gastos, cierres de caja y sueldos", "Servicios, productos y equipo", `Tu web /r/${b.slug} deja de existir`].map((x) => (
              <li key={x} className="flex items-center gap-3 px-4 min-h-[48px] py-2"><span className="size-1.5 rounded-full bg-mal shrink-0" />{x}</li>
            ))}
          </ul>
          <p className="text-[13px] text-tinta-3">Si querés guardar algo, antes exportá el reporte de ventas en PDF desde Reportes.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label={`Para confirmar, escribí el nombre del negocio: ${b.name}`}>
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={b.name} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={texto.length > 0 && !igual} />
          </Field>
          <Aviso>Tu usuario queda creado por si después querés armar otro negocio. Si querés que borremos también tu mail, escribinos.</Aviso>
        </div>
      )}
    </Sheet>
  );
}
