"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArchiveRestore, Check, ChevronRight, Copy, HandCoins, Link2, Plus, Share2, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { ROL, useBusiness, type Rol } from "@/lib/useBusiness";
import type { Horarios, Professional } from "@/lib/data";
import { aSemana, aTramos, conHorarioPropio, diaMal, type Semana } from "@/lib/agenda";
import { dayShort, plural } from "@/lib/format";
import { Avatar, Button, Card, Field, Img, Input, Segmented, Sheet, Skeleton, Toggle, WhatsAppIcon, btnBase, btnSize, cx, useLast } from "@/components/ui";
import { EditorHorario } from "./horario-editor";

type Miembro = { user_id: string; role: Rol; email: string };
type Invitacion = { id: string; code: string; role: Rol; professional_id: string | null; expires_at: string };
const ETIQUETA: Record<Rol, string> = { dueno: "bg-tinta text-sobre", encargado: "bg-hueso-2 text-tinta", profesional: "bg-hueso-2 text-tinta-2" };
const linkDe = (code: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/sumate/?c=${code}`;

function Rolito({ rol }: { rol: Rol }) {
  return <span className={cx("shrink-0 h-[24px] px-2 rounded-full text-[12px] font-semibold inline-flex items-center", ETIQUETA[rol])}>{ROL[rol].nombre}</span>;
}

export function SeccionEquipo({ businessId, pros, horarios, onChange }: { businessId: string; pros: Professional[]; horarios: Horarios; onChange: () => void }) {
  const { user, rol } = useBusiness();
  const [miembros, setMiembros] = useState<Miembro[]>([]);
  const [invites, setInvites] = useState<Invitacion[]>([]);
  const [ficha, setFicha] = useState<Professional | null>(null);
  const [invitar, setInvitar] = useState<{ proId?: string | null; invite?: Invitacion } | null>(null);
  const [nuevo, setNuevo] = useState("");
  const [saving, setSaving] = useState(false);
  const [archivados, setArchivados] = useState<Professional[]>([]);

  const load = useCallback(async () => {
    // archivados (migración 0004): si la columna todavía no existe, la lista queda vacía
    supabase.from("professionals").select("*").eq("business_id", businessId).not("archived_at", "is", null).order("archived_at", { ascending: false })
      .then(({ data }) => setArchivados((data ?? []) as Professional[]));
    const [m, i] = await Promise.all([
      supabase.rpc("team_members", { p_business: businessId }),
      supabase.from("invites").select("id,code,role,professional_id,expires_at").eq("business_id", businessId).is("used_by", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }),
    ]);
    setMiembros((m.data ?? []) as Miembro[]); setInvites((i.data ?? []) as Invitacion[]);
  }, [businessId]);
  useEffect(() => { load(); }, [load]);
  const recargar = () => { load(); onChange(); };

  async function sumar() {
    if (nuevo.trim().length < 2) return;
    setSaving(true);
    const { error } = await supabase.from("professionals").insert({ business_id: businessId, name: nuevo.trim(), sort: pros.length });
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success(`${nuevo.trim()} ya es parte del equipo`);
    setNuevo(""); onChange();
  }
  async function restaurar(p: Professional) {
    const { error } = await supabase.from("professionals").update({ archived_at: null, active: true }).eq("id", p.id);
    if (error) return toast.error(errorMsg(error));
    toast.success(`${p.name} volvió al equipo`); recargar();
  }
  async function anular(i: Invitacion) {
    const { error } = await supabase.from("invites").delete().eq("id", i.id);
    if (error) return toast.error(errorMsg(error));
    toast.success("Invitación anulada"); load();
  }
  async function quitar(m: Miembro) {
    const { error } = await supabase.from("members").delete().eq("business_id", businessId).eq("user_id", m.user_id);
    if (error) return toast.error(errorMsg(error));
    toast.success("Ya no entra a la app"); recargar();
  }

  const cuentaDe = (p: Professional) => miembros.find((m) => m.user_id === p.user_id);
  // gente con cuenta que no atiende turnos (un encargado de mostrador, por ejemplo)
  const sinAgenda = miembros.filter((m) => !pros.some((p) => p.user_id === m.user_id));
  const nombre = (id: string | null) => pros.find((p) => p.id === id)?.name;
  return (
    <>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-linea">
          {pros.map((p) => {
            const c = cuentaDe(p), inv = invites.find((i) => i.professional_id === p.id);
            return (
              <li key={p.id}>
                <button type="button" onClick={() => setFicha(p)} aria-label={`${p.name}: ver ficha`}
                  className="w-full flex items-center gap-3 px-4 min-h-[68px] py-2.5 text-left transition-colors duration-150 hover:bg-hueso/60 active:bg-hueso">
                  {p.photo_url ? <Img src={p.photo_url} className={cx("size-10 rounded-full object-cover shrink-0", !p.active && "opacity-50")} /> : <Avatar name={p.name} size={40} className={cx(!p.active && "opacity-50")} />}
                  <span className="flex-1 min-w-0">
                    <span className={cx("block font-semibold tracking-[-0.01em] truncate", !p.active && "text-tinta-3")}>{p.name}{p.user_id === user?.id && <span className="font-normal text-tinta-3"> · vos</span>}</span>
                    <span className="block text-[13px] text-tinta-3 truncate">
                      {!p.active ? "Pausado · " : ""}{c ? c.email : inv ? "Invitación enviada" : p.user_id ? "Con cuenta" : "Sin cuenta"} · {conHorarioPropio(horarios, p.id) ? "horario propio" : "horario del local"}
                    </span>
                  </span>
                  {c && <Rolito rol={c.role} />}
                  <ChevronRight className="size-5 text-gris -mr-1" />
                </button>
              </li>
            );
          })}
          {sinAgenda.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 px-4 min-h-[68px] py-2.5">
              <Avatar name={m.email} size={40} />
              <span className="flex-1 min-w-0">
                <span className="block font-semibold tracking-[-0.01em] truncate">{m.email}{m.user_id === user?.id && <span className="font-normal text-tinta-3"> · vos</span>}</span>
                <span className="block text-[13px] text-tinta-3">No atiende turnos</span>
              </span>
              <Rolito rol={m.role} />
              {m.role !== "dueno" && m.user_id !== user?.id && (rol === "dueno" || m.role === "profesional") && <Button size="sm" variant="fantasma" className="text-mal -mr-2" onClick={() => quitar(m)}>Quitar</Button>}
            </li>
          ))}
          {invites.map((i) => (
            <li key={i.id} className="flex items-center gap-3 pl-4 pr-2 min-h-[64px] py-2 bg-hueso/50">
              <span className="size-10 rounded-full border border-dashed border-gris grid place-items-center shrink-0 text-tinta-3"><Link2 className="size-[18px]" /></span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium truncate">Invitación{nombre(i.professional_id) ? ` para ${nombre(i.professional_id)}` : ""}</span>
                <span className="block text-[13px] text-tinta-3 num truncate">{ROL[i.role].nombre} · vence el {dayShort(i.expires_at)}</span>
              </span>
              <Button size="sm" variant="fantasma" onClick={() => setInvitar({ invite: i })}>Ver QR</Button>
              <Button size="sm" variant="fantasma" className="text-mal" onClick={() => anular(i)}>Anular</Button>
            </li>
          ))}
        </ul>
        <div className="p-4 flex gap-2 bg-hueso/50 border-t border-linea">
          <Input value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Nombre de quien se suma" aria-label="Nombre de quien se suma" maxLength={40}
            onKeyDown={(e) => e.key === "Enter" && sumar()} />
          <Button onClick={sumar} loading={saving} disabled={nuevo.trim().length < 2} aria-label="Sumar al equipo" className="!px-0 w-[52px] !h-[52px] shrink-0"><Plus className="size-5" /></Button>
        </div>
      </Card>
      {archivados.length > 0 && (
        <details className="mt-3 group">
          <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-11 px-1 text-[13.5px] font-medium text-tinta-2 hover:text-tinta [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 transition-transform group-open:rotate-90" /> {plural(archivados.length, "persona archivada", "personas archivadas")}
          </summary>
          <Card className="divide-y divide-linea overflow-hidden mt-1">
            {archivados.map((p) => (
              <div key={p.id} className="flex items-center gap-3 pl-4 pr-2 min-h-[60px] py-2">
                <Avatar name={p.name} size={36} className="opacity-50" />
                <span className="flex-1 min-w-0"><span className="block font-medium text-tinta-2 truncate">{p.name}</span><span className="block text-[12.5px] text-tinta-3">Su historial sigue en reportes y sueldos</span></span>
                <Button size="sm" variant="fantasma" onClick={() => restaurar(p)}><ArchiveRestore className="size-4" /> Restaurar</Button>
              </div>
            ))}
          </Card>
        </details>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
        <Button variant="secundario" onClick={() => setInvitar({})}><UserPlus className="size-4" /> Invitar a alguien</Button>
        <p className="text-[13px] text-tinta-3 flex-1 min-w-[200px]">Con la invitación entra a la app con su propia cuenta y ve lo que le toque según su rol.</p>
      </div>

      <FichaPro pro={ficha} onClose={() => setFicha(null)} businessId={businessId} horarios={horarios} cuenta={ficha ? cuentaDe(ficha) : undefined}
        activos={pros.filter((p) => p.active).length} onInvitar={(p) => { setFicha(null); setInvitar({ proId: p.id, invite: invites.find((i) => i.professional_id === p.id) }); }} onSaved={recargar} />
      <InvitarSheet abierto={invitar} onClose={() => setInvitar(null)} businessId={businessId} pros={pros} onSaved={recargar} />
    </>
  );
}

/* ---------- Ficha de una persona: nombre, horario y cuenta ---------- */
function FichaPro({ pro, onClose, businessId, horarios, cuenta, activos, onInvitar, onSaved }: {
  pro: Professional | null; onClose: () => void; businessId: string; horarios: Horarios; cuenta?: Miembro; activos: number;
  onInvitar: (p: Professional) => void; onSaved: () => void;
}) {
  const { user, rol } = useBusiness();
  const p = useLast(pro);
  const cta = useLast(cuenta);
  const [name, setName] = useState("");
  const [activo, setActivo] = useState(true);
  const [propio, setPropio] = useState(false);
  const [semana, setSemana] = useState<Semana>({});
  const [rolNuevo, setRolNuevo] = useState<Rol>("profesional");
  const [saving, setSaving] = useState<"guardar" | "quitar" | "eliminar" | null>(null);
  const [confirmar, setConfirmar] = useState<false | "quitar" | "eliminar">(false);
  useEffect(() => {
    if (!pro) return;
    const suyo = conHorarioPropio(horarios, pro.id);
    setName(pro.name); setActivo(pro.active); setPropio(suyo); setConfirmar(false);
    setSemana(aSemana(suyo ? horarios.pros[pro.id] : horarios.local));
    setRolNuevo(cuenta?.role ?? "profesional");
  }, [pro, horarios, cuenta]);
  const mal = useMemo(() => propio && Object.values(semana).some((d) => d && diaMal(d)), [propio, semana]);
  if (!p) return null;
  const c = pro ? cuenta : cta;
  const soyYo = c?.user_id === user?.id;
  const puedoRol = rol === "dueno" && c && c.role !== "dueno" && !soyYo;
  const puedoQuitar = c && c.role !== "dueno" && !soyYo && (rol === "dueno" || c.role === "profesional");

  async function guardar() {
    setSaving("guardar");
    try {
      const r1 = await supabase.from("professionals").update({ name: name.trim(), active: activo }).eq("id", p!.id);
      if (r1.error) throw r1.error;
      const tenia = conHorarioPropio(horarios, p!.id);
      if (tenia || propio) {
        const del = await supabase.from("professional_hours").delete().eq("professional_id", p!.id);
        if (del.error) throw del.error;
        const filas = propio ? aTramos(semana).map((h) => ({ ...h, business_id: businessId, professional_id: p!.id })) : [];
        if (filas.length) { const ins = await supabase.from("professional_hours").insert(filas); if (ins.error) throw ins.error; }
      }
      if (puedoRol && rolNuevo !== c!.role) {
        const r = await supabase.from("members").update({ role: rolNuevo }).eq("business_id", businessId).eq("user_id", c!.user_id);
        if (r.error) throw r.error;
      }
      toast.success("Guardado"); onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(null); }
  }
  async function quitar() {
    setSaving("quitar");
    const { error } = await supabase.from("members").delete().eq("business_id", businessId).eq("user_id", c!.user_id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(`${p!.name} ya no entra a la app. Su agenda queda.`); onSaved(); onClose();
  }

  /** Sacarlo del equipo. Si tiene historial (turnos, ventas o pagos) se archiva, así los reportes no pierden nada; si no, se borra. */
  async function eliminar() {
    setSaving("eliminar");
    try {
      const cuenta = (tabla: string) => supabase.from(tabla).select("id", { count: "exact", head: true }).eq("professional_id", p!.id).then((r) => r.count ?? 0);
      const [turnos, ventas, pagos] = await Promise.all([cuenta("appointments"), cuenta("product_sales"), cuenta("payouts")]);
      const conHistoria = turnos + ventas + pagos > 0;
      // si entraba a la app y se le puede sacar el acceso, también se va
      if (puedoQuitar) {
        const m = await supabase.from("members").delete().eq("business_id", businessId).eq("user_id", c!.user_id);
        if (m.error) throw m.error;
      }
      const r = conHistoria
        ? await supabase.from("professionals").update({ archived_at: new Date().toISOString(), active: false }).eq("id", p!.id)
        : await supabase.from("professionals").delete().eq("id", p!.id);
      if (r.error) throw r.error;
      toast.success(conHistoria ? `${p!.name} quedó archivado` : `${p!.name} ya no está en el equipo`, { description: conHistoria ? "Su historial sigue en reportes y sueldos." : undefined });
      onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(null); }
  }
  // no se puede dejar al negocio sin nadie que atienda
  const puedoEliminar = !p.active || activos > 1;

  return (
    <Sheet open={!!pro} onClose={onClose} title={p.name}
      footer={confirmar === "eliminar" ? (
        <div className="space-y-3">
          <p className="text-center font-medium">¿Sacás a {p.name} del equipo?</p>
          <p className="text-center text-[13px] text-tinta-3 -mt-2 text-balance">Deja de aparecer en la agenda y en tu web{puedoQuitar ? ", y no entra más a la app" : ""}. Si ya atendió turnos, su historial queda guardado.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirmar(false)}>No, dejarlo</Button>
            <Button variant="peligro" loading={saving === "eliminar"} onClick={eliminar}>Sí, eliminar</Button>
          </div>
        </div>
      ) : confirmar ? (
        <div className="space-y-3">
          <p className="text-center font-medium">¿Le sacás el acceso a {p.name}?</p>
          <p className="text-center text-[13px] text-tinta-3 -mt-2">Deja de entrar a la app. Su agenda y su historial quedan.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirmar(false)}>No, dejarlo</Button>
            <Button variant="peligro" loading={saving === "quitar"} onClick={quitar}>Sí, quitar</Button>
          </div>
        </div>
      ) : <Button size="lg" className="w-full" loading={saving === "guardar"} disabled={name.trim().length < 2 || mal} onClick={guardar}>Guardar</Button>}>
      <div className="space-y-6">
        <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></Field>

        <div>
          <p className="text-[13px] font-medium text-tinta-2 mb-2">Su horario</p>
          <Segmented label="Horario" value={propio ? "propio" : "local"} onChange={(v) => setPropio(v === "propio")}
            options={[{ value: "local", label: "El del local" }, { value: "propio", label: "Uno propio" }]} />
          {propio ? (
            <div className="mt-3 bg-tarjeta border border-linea rounded-[var(--radius-card)] overflow-hidden animate-aparece"><EditorHorario value={semana} onChange={setSemana} /></div>
          ) : <p className="text-[13px] text-tinta-3 mt-2.5">Atiende en el horario general del negocio. Si entra más tarde o no viene algún día, ponele uno propio.</p>}
        </div>

        <div>
          <p className="text-[13px] font-medium text-tinta-2 mb-2">Su cuenta</p>
          {c ? (
            <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <span className="flex-1 min-w-0"><span className="block text-[13px] text-tinta-3">Entra con</span><span className="block font-medium truncate">{c.email}</span></span>
                <Rolito rol={puedoRol ? rolNuevo : c.role} />
              </div>
              {puedoRol && (
                <>
                  <Segmented label="Rol" value={rolNuevo} onChange={setRolNuevo} options={[{ value: "profesional", label: "Profesional" }, { value: "encargado", label: "Encargado" }]} />
                  <p className="text-[13px] text-tinta-3">{ROL[rolNuevo].texto}.</p>
                </>
              )}
              {puedoQuitar && <Button size="sm" variant="fantasma" className="text-mal -ml-3" onClick={() => setConfirmar("quitar")}><X className="size-4" /> Quitarle el acceso</Button>}
            </div>
          ) : p.user_id ? (
            <p className="text-[14px] text-tinta-3 bg-hueso-2/60 rounded-[12px] px-3.5 py-3">Ya entra a la app con su cuenta.</p>
          ) : (
            <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-4">
              <p className="font-medium">Todavía no entra a la app</p>
              <p className="text-[13px] text-tinta-3 mt-0.5 mb-3">Invitalo y va a ver su agenda y cobrar sus turnos desde su celu.</p>
              <Button variant="secundario" size="sm" onClick={() => onInvitar(p)}><UserPlus className="size-4" /> Invitar con link o QR</Button>
            </div>
          )}
        </div>

        <Link href="/panel/sueldos/" className="flex items-center gap-3 bg-tarjeta border border-linea rounded-[var(--radius-control)] px-4 min-h-[56px] transition-colors hover:border-gris">
          <HandCoins className="size-[18px] text-tinta-3 shrink-0" />
          <span className="flex-1 min-w-0"><span className="block font-medium">Comisión y sueldo</span><span className="block text-[13px] text-tinta-3 truncate">Qué porcentaje se lleva y cada cuánto le pagás</span></span>
          <ChevronRight className="size-5 text-gris" />
        </Link>

        {(activos > 1 || !p.active) && (
          <div className="bg-tarjeta border border-linea rounded-[var(--radius-control)] px-4">
            <Toggle on={activo} onChange={setActivo} label="Atiende turnos" hint={activo ? undefined : "Pausado: no se le pueden sacar turnos."} />
          </div>
        )}

        <div className="pt-1">
          <Button variant="fantasma" className="w-full text-mal" disabled={!puedoEliminar} onClick={() => setConfirmar("eliminar")}><Trash2 className="size-4" /> Eliminar del equipo</Button>
          <p className="text-[13px] text-tinta-3 text-center mt-1 text-balance">{puedoEliminar ? "Si ya atendió turnos, se archiva: el historial no se pierde." : "Es la única persona que atiende: sumá a alguien más antes de sacarla."}</p>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Invitar: rol + persona → link, código y QR ---------- */
function InvitarSheet({ abierto, onClose, businessId, pros, onSaved }: {
  abierto: { proId?: string | null; invite?: Invitacion } | null; onClose: () => void; businessId: string; pros: Professional[]; onSaved: () => void;
}) {
  const { rol: miRol, business } = useBusiness();
  const [rol, setRol] = useState<Rol>("profesional");
  const [quien, setQuien] = useState<string>("nuevo"); // id de profesional, "nuevo" o "nadie"
  const [nombre, setNombre] = useState("");
  const [invite, setInvite] = useState<Invitacion | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const libres = pros.filter((p) => p.active && !p.user_id);

  useEffect(() => {
    if (!abierto) return;
    setInvite(abierto.invite ?? null); setRol("profesional"); setNombre("");
    setQuien(abierto.proId ?? libres[0]?.id ?? "nuevo");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);
  const link = invite ? linkDe(invite.code) : "";
  useEffect(() => {
    setQr(null);
    if (!link) return;
    let vivo = true;
    import("qrcode").then((QR) => QR.toDataURL(link, { margin: 0, width: 480, errorCorrectionLevel: "M", color: { dark: "#121212", light: "#ffffff" } }))
      .then((u) => { if (vivo) setQr(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [link]);

  async function crear() {
    setSaving(true);
    try {
      let proId: string | null = quien === "nuevo" || quien === "nadie" ? null : quien;
      if (quien === "nuevo") {
        const { data, error } = await supabase.from("professionals").insert({ business_id: businessId, name: nombre.trim(), sort: pros.length }).select("id").single();
        if (error) throw error;
        proId = data.id;
      }
      const { data, error } = await supabase.from("invites").insert({ business_id: businessId, role: rol, professional_id: proId }).select("id,code,role,professional_id,expires_at").single();
      if (error) throw error;
      setInvite(data as Invitacion); onSaved();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(false); }
  }
  async function copiar() {
    try { await navigator.clipboard.writeText(link); toast.success("Link copiado"); }
    catch { toast.error("No se pudo copiar. Mantené apretado el link para copiarlo"); }
  }
  const para = pros.find((p) => p.id === invite?.professional_id)?.name;
  const mensaje = `Hola${para ? ` ${para.split(" ")[0]}` : ""}! Te sumo al equipo de ${business?.name ?? "mi negocio"} en la app. Entrá acá y creá tu cuenta: ${link}`;
  async function compartir() {
    if (navigator.share) { try { await navigator.share({ text: mensaje }); } catch {} } else copiar();
  }
  const listo = quien !== "nuevo" || nombre.trim().length >= 2;

  return (
    <Sheet open={!!abierto} onClose={onClose} title={invite ? `Invitación${para ? ` para ${para}` : ""}` : "Invitar al equipo"}
      footer={invite ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secundario" onClick={copiar}><Copy className="size-4" /> Copiar link</Button>
          <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noreferrer" className={cx(btnBase, btnSize.md, "bg-whatsapp text-white hover:bg-whatsapp-2")}><WhatsAppIcon /> WhatsApp</a>
        </div>
      ) : <Button size="lg" className="w-full" loading={saving} disabled={!listo} onClick={crear}>Crear invitación</Button>}>
      {invite ? (
        <div className="space-y-4 animate-aparece">
          <div className="bg-white border border-linea rounded-[var(--radius-card)] p-5 flex flex-col items-center">
            {qr ? <Img src={qr} alt={`Código QR de la invitación ${invite.code}`} className="size-[208px]" style={{ imageRendering: "pixelated" }} /> : <Skeleton className="size-[208px] !rounded-[12px]" />}
            <p className="text-[13px] text-tinta-3 mt-4">Que lo escanee con la cámara, o pasale el código</p>
            <p className="num text-[22px] font-semibold tracking-[0.14em] mt-1 select-all">{invite.code}</p>
          </div>
          <button type="button" onClick={compartir} className="w-full flex items-center gap-3 bg-tarjeta border border-linea rounded-[var(--radius-control)] pl-4 pr-3 min-h-[56px] text-left hover:border-gris transition-colors">
            <span className="flex-1 min-w-0"><span className="block text-[12px] text-tinta-3">Link de la invitación</span><span className="block text-[14px] font-medium truncate">{link.replace(/^https?:\/\//, "")}</span></span>
            <Share2 className="size-[18px] text-tinta-3 shrink-0" />
          </button>
          <ul className="text-[13px] text-tinta-3 space-y-1.5">
            <li className="flex gap-2"><Check className="size-4 shrink-0 mt-px text-ok" /><span>Entra como <span className="font-semibold text-tinta-2">{ROL[invite.role].nombre.toLowerCase()}</span>: {ROL[invite.role].texto.toLowerCase()}.</span></li>
            <li className="flex gap-2"><Check className="size-4 shrink-0 mt-px text-ok" /><span>Sirve para una sola persona y vence el {dayShort(invite.expires_at)}.</span></li>
          </ul>
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <p className="text-[13px] font-medium text-tinta-2 mb-2">Qué va a poder hacer</p>
            <div role="radiogroup" aria-label="Rol" className="space-y-2">
              {(["profesional", "encargado"] as const).filter((r) => r === "profesional" || miRol === "dueno").map((r) => {
                const on = rol === r;
                return (
                  <button key={r} type="button" role="radio" aria-checked={on} onClick={() => { setRol(r); if (r === "profesional" && quien === "nadie") setQuien(libres[0]?.id ?? "nuevo"); }}
                    className={cx("w-full flex items-center gap-3 p-3.5 rounded-[16px] border bg-tarjeta text-left transition-[border-color,box-shadow] duration-150",
                      on ? "border-tinta shadow-[0_0_0_1px_var(--color-tinta)]" : "border-linea hover:border-gris")}>
                    <span className="flex-1 min-w-0"><span className="block font-semibold tracking-[-0.01em]">{ROL[r].nombre}</span><span className="block text-[13px] text-tinta-3">{ROL[r].texto}</span></span>
                    <span className={cx("size-6 rounded-full grid place-items-center shrink-0", on ? "bg-acento text-tinta" : "border border-linea")}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="text-[13px] font-medium text-tinta-2 mb-2">¿Quién es?</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Quién es">
              {libres.map((p) => <Opcion key={p.id} on={quien === p.id} onClick={() => setQuien(p.id)}>{p.name}</Opcion>)}
              <Opcion on={quien === "nuevo"} onClick={() => setQuien("nuevo")}><Plus className="size-4" /> Alguien nuevo</Opcion>
              {rol === "encargado" && <Opcion on={quien === "nadie"} onClick={() => setQuien("nadie")}>No atiende turnos</Opcion>}
            </div>
            {quien === "nuevo" && <Input className="mt-2.5 animate-aparece" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Su nombre" aria-label="Nombre de la persona" maxLength={40} />}
            <p className="text-[13px] text-tinta-3 mt-2.5">
              {quien === "nadie" ? "Entra a la app pero no aparece en la agenda ni en tu web." : quien === "nuevo" ? "Lo sumamos al equipo con su propia agenda." : `Su cuenta queda unida a la agenda de ${pros.find((p) => p.id === quien)?.name ?? "esa persona"}.`}
            </p>
          </div>
          {libres.length === 0 && pros.length > 0 && <p className="text-[13px] text-tinta-3 -mt-2">{plural(pros.filter((p) => p.user_id).length, "persona ya tiene", "personas ya tienen")} cuenta.</p>}
        </div>
      )}
    </Sheet>
  );
}

function Opcion({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick}
      className={cx("h-11 px-4 rounded-[var(--radius-boton)] text-[14px] font-medium border inline-flex items-center gap-1.5 transition-[background-color,border-color,color] duration-150",
        on ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta text-tinta border-linea hover:border-gris")}>{children}</button>
  );
}
