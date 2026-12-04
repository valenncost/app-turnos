"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, LogOut, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { loadCatalog, type Professional, type Service } from "@/lib/data";
import { duration } from "@/lib/format";
import { ICONO, RUBROS, rubroIcon } from "@/lib/rubros";
import { Avatar, Button, Card, Field, Icon3D, IconButton, Input, PageHeader, Skeleton, Toggle, cx, inputCls } from "@/components/ui";

const DIAS = [{ n: 1, l: "Lunes" }, { n: 2, l: "Martes" }, { n: 3, l: "Miércoles" }, { n: 4, l: "Jueves" }, { n: 5, l: "Viernes" }, { n: 6, l: "Sábado" }, { n: 0, l: "Domingo" }];
type Hour = { id?: string; weekday: number; opens: string; closes: string };

function Seccion({ icon, title, text, children }: { icon: string; title: string; text?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center gap-3 mb-3">
        <span className="size-11 rounded-[14px] bg-white border border-linea shadow-card grid place-items-center shrink-0"><Icon3D src={icon} size={28} className="!drop-shadow-none" /></span>
        <div><h2 className="subtitulo">{title}</h2>{text && <p className="text-[13px] text-tinta-3">{text}</p>}</div>
      </div>
      {children}
    </section>
  );
}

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

const timeCls = "h-11 flex-1 min-w-0 max-w-[140px] px-3 rounded-xl border border-linea bg-white num font-medium outline-none transition-[border-color] hover:border-gris focus:border-tinta";

export default function Ajustes() {
  const router = useRouter();
  const { business, user, reload } = useBusiness();
  const b = business!;
  const [services, setServices] = useState<Service[] | null>(null);
  const [pros, setPros] = useState<Professional[]>([]);
  const [hours, setHours] = useState<Hour[]>([]);
  const [datos, setDatos] = useState({ name: b.name, whatsapp: b.whatsapp ?? "", instagram: b.instagram ?? "", address: b.address ?? "", description: b.description ?? "" });
  const [reglas, setReglas] = useState({
    autoconfirm: b.autoconfirm, block_if_debt: b.block_if_debt, require_email: b.require_email,
    min_advance_minutes: b.min_advance_minutes, days_ahead: b.days_ahead, cancel_limit_hours: b.cancel_limit_hours,
  });
  const [nuevoSvc, setNuevoSvc] = useState({ name: "", price: "", duration_min: "30" });
  const [nuevoPro, setNuevoPro] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    const c = await loadCatalog(b.id);
    setServices(c.services); setPros(c.professionals);
    const { data } = await supabase.from("business_hours").select("id,weekday,opens,closes").eq("business_id", b.id).order("weekday").order("opens");
    setHours(((data ?? []) as Hour[]).map((h) => ({ ...h, opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) })));
  }, [b.id]);
  useEffect(() => { load(); }, [load]);

  async function guardarNegocio(patch: Record<string, unknown>, key: string) {
    setSaving(key);
    const { error } = await supabase.from("businesses").update(patch).eq("id", b.id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Guardado"); reload();
  }

  async function updSvc(id: string, patch: Partial<Service>) {
    setServices((s) => (s ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("services").update(patch).eq("id", id);
    if (error) { toast.error(errorMsg(error)); load(); }
  }
  async function addSvc() {
    if (nuevoSvc.name.trim().length < 2) return;
    setSaving("svc");
    const { error } = await supabase.from("services").insert({
      business_id: b.id, name: nuevoSvc.name.trim(), price: Number(nuevoSvc.price || 0), duration_min: Number(nuevoSvc.duration_min || 30), sort: services?.length ?? 0,
    });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Servicio agregado");
    setNuevoSvc({ name: "", price: "", duration_min: "30" }); load();
  }
  async function addPro() {
    if (nuevoPro.trim().length < 2) return;
    setSaving("pro");
    const { error } = await supabase.from("professionals").insert({ business_id: b.id, name: nuevoPro.trim(), sort: pros.length });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(`${nuevoPro.trim()} ya es parte del equipo`);
    setNuevoPro(""); load();
  }
  async function togglePro(p: Professional) {
    const { error } = await supabase.from("professionals").update({ active: !p.active }).eq("id", p.id);
    if (error) return toast.error(errorMsg(error));
    load();
  }

  const horasMal = hours.some((h) => h.closes <= h.opens);
  async function guardarHorarios() {
    setSaving("hours");
    const del = await supabase.from("business_hours").delete().eq("business_id", b.id);
    if (del.error) { setSaving(null); return toast.error(errorMsg(del.error)); }
    const rows = hours.map((h) => ({ business_id: b.id, weekday: h.weekday, opens: h.opens, closes: h.closes }));
    const { error } = rows.length ? await supabase.from("business_hours").insert(rows) : { error: null };
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Horarios guardados"); load();
  }

  const activosPro = pros.filter((x) => x.active).length;
  return (
    <div className="space-y-9 max-w-[680px]">
      <PageHeader eyebrow="Ajustes" title="Tu negocio" />

      <a href={`/r/${b.slug}`} target="_blank" rel="noreferrer" className="tarjeta-tinta flex items-center gap-4 rounded-[var(--radius-card)] p-4 transition-transform duration-200 active:scale-[0.99]">
        <span className="size-14 rounded-2xl bg-white/10 grid place-items-center shrink-0"><Icon3D src={rubroIcon(b.rubro)} size={38} /></span>
        <span className="flex-1 min-w-0">
          <span className="block font-semibold tracking-[-0.01em] truncate">{b.name}</span>
          <span className="block text-[13px] text-white/60 truncate">{RUBROS.find((r) => r.id === b.rubro)?.label ?? "Negocio"} · /r/{b.slug}</span>
        </span>
        <span className="text-[13px] font-medium flex items-center gap-1 text-white/80">Ver web <ArrowUpRight className="size-4" /></span>
      </a>

      <Seccion icon={ICONO.etiqueta} title="Servicios" text="Lo que se puede reservar, con su precio y duración.">
        {services === null ? <Skeleton className="h-48 !rounded-[22px]" /> : (
          <Card className="divide-y divide-linea">
            {services.map((s) => (
              <div key={s.id} className="p-4 space-y-2.5">
                <div className="flex items-center gap-3">
                  <input aria-label="Nombre del servicio" className={cx("flex-1 min-w-0 h-11 -ml-2 px-2 rounded-lg font-semibold tracking-[-0.01em] bg-transparent outline-none hover:bg-hueso focus:bg-hueso", !s.active && "text-tinta-3")}
                    defaultValue={s.name} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.name) updSvc(s.id, { name: v }); else e.target.value = s.name; }} />
                  <span className="text-[13px] text-tinta-3">{s.active ? "Activo" : "Pausado"}</span>
                  <button type="button" role="switch" aria-checked={s.active} aria-label={`${s.name}: ${s.active ? "pausar" : "activar"}`} onClick={() => updSvc(s.id, { active: !s.active })}
                    className={cx("w-[52px] h-8 rounded-full p-[3px] transition-colors duration-200 shrink-0", s.active ? "bg-tinta" : "bg-gris/60")}>
                    <span className={cx("block size-[26px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200", s.active && "translate-x-5")} />
                  </button>
                </div>
                <div className={cx("flex gap-2", !s.active && "opacity-50")}>
                  <label className="flex-1 flex items-center gap-1.5 h-11 px-3 rounded-xl border border-linea bg-hueso/60 focus-within:border-tinta transition-colors">
                    <span className="text-tinta-3">$</span>
                    <input aria-label={`Precio de ${s.name}`} inputMode="numeric" className="w-full bg-transparent outline-none num font-medium" defaultValue={Number(s.price).toLocaleString("es-AR")}
                      onBlur={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); e.target.value = n.toLocaleString("es-AR"); if (n !== Number(s.price)) updSvc(s.id, { price: n }); }} />
                  </label>
                  <label className="w-[124px] flex items-center gap-1.5 h-11 px-3 rounded-xl border border-linea bg-hueso/60 focus-within:border-tinta transition-colors">
                    <input aria-label={`Duración de ${s.name} en minutos`} inputMode="numeric" className="w-full bg-transparent outline-none num font-medium" defaultValue={s.duration_min}
                      onBlur={(e) => { const n = Number(e.target.value.replace(/\D/g, "")) || 30; e.target.value = String(n); if (n !== s.duration_min) updSvc(s.id, { duration_min: n }); }} />
                    <span className="text-tinta-3">min</span>
                  </label>
                </div>
              </div>
            ))}
            {services.length === 0 && <p className="p-4 text-[14px] text-tinta-3">Todavía no cargaste servicios. Sumá el primero acá abajo.</p>}
            <div className="p-4 space-y-2 bg-hueso/50 rounded-b-[21px]">
              <p className="text-[13px] font-medium text-tinta-2">Sumar servicio</p>
              <Input value={nuevoSvc.name} onChange={(e) => setNuevoSvc({ ...nuevoSvc, name: e.target.value })} placeholder="Nombre" aria-label="Nombre del nuevo servicio" maxLength={60} />
              <div className="flex gap-2">
                <Input inputMode="numeric" value={nuevoSvc.price} onChange={(e) => setNuevoSvc({ ...nuevoSvc, price: e.target.value.replace(/\D/g, "") })} placeholder="Precio" aria-label="Precio" className="num" />
                <select value={nuevoSvc.duration_min} onChange={(e) => setNuevoSvc({ ...nuevoSvc, duration_min: e.target.value })} aria-label="Duración" className={cx(inputCls, "!w-[124px] shrink-0")}>
                  {[15, 20, 30, 40, 45, 50, 60, 75, 90, 120].map((d) => <option key={d} value={d}>{duration(d)}</option>)}
                </select>
                <Button onClick={addSvc} loading={saving === "svc"} disabled={nuevoSvc.name.trim().length < 2} aria-label="Agregar servicio" className="!px-0 w-[52px] !h-[52px] shrink-0"><Plus className="size-5" /></Button>
              </div>
            </div>
          </Card>
        )}
      </Seccion>

      <Seccion icon={ICONO.equipo} title="Equipo" text="Quiénes atienden. Cada uno tiene su agenda.">
        <Card className="divide-y divide-linea">
          {pros.map((p) => (
            <div key={p.id} className="px-4 min-h-[68px] py-3 flex items-center gap-3">
              <Avatar name={p.name} size={40} className={cx(!p.active && "opacity-50")} />
              <span className={cx("flex-1 font-medium truncate", !p.active && "text-tinta-3")}>{p.name}{!p.active && <span className="text-[13px] font-normal"> · pausado</span>}</span>
              {(activosPro > 1 || !p.active) && <Button size="sm" variant="fantasma" onClick={() => togglePro(p)}>{p.active ? "Pausar" : "Activar"}</Button>}
            </div>
          ))}
          <div className="p-4 flex gap-2 bg-hueso/50 rounded-b-[21px]">
            <Input value={nuevoPro} onChange={(e) => setNuevoPro(e.target.value)} placeholder="Nombre de quien se suma" aria-label="Nombre de quien se suma" maxLength={40}
              onKeyDown={(e) => e.key === "Enter" && addPro()} />
            <Button onClick={addPro} loading={saving === "pro"} disabled={nuevoPro.trim().length < 2} aria-label="Sumar al equipo" className="!px-0 w-[52px] !h-[52px] shrink-0"><Plus className="size-5" /></Button>
          </div>
        </Card>
      </Seccion>

      <Seccion icon={ICONO.reloj} title="Horarios" text="Cuándo se puede reservar. Podés cortar al mediodía con dos rangos.">
        <Card className="divide-y divide-linea">
          {DIAS.map(({ n: wd, l }) => {
            const abierto = hours.some((h) => h.weekday === wd);
            return (
              <div key={wd} className="px-4 py-2">
                <Toggle on={abierto} label={l} hint={abierto ? undefined : "Cerrado"}
                  onChange={(v) => setHours(v ? [...hours, { weekday: wd, opens: "09:00", closes: "18:00" }] : hours.filter((h) => h.weekday !== wd))} />
                {abierto && (
                  <div className="pb-2 space-y-2">
                    {hours.map((h, i) => h.weekday !== wd ? null : (
                      <div key={i} className="flex items-center gap-2">
                        <input type="time" aria-label={`${l}: abre`} value={h.opens} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, opens: e.target.value } : x)))} className={timeCls} />
                        <span className="text-tinta-3 text-[14px]">a</span>
                        <input type="time" aria-label={`${l}: cierra`} value={h.closes} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, closes: e.target.value } : x)))}
                          className={cx(timeCls, h.closes <= h.opens && "!border-mal")} />
                        <IconButton label="Quitar rango" onClick={() => setHours(hours.filter((_, j) => j !== i))}><Trash2 className="size-[18px]" /></IconButton>
                      </div>
                    ))}
                    <Button size="sm" variant="fantasma" className="-ml-3" onClick={() => setHours([...hours, { weekday: wd, opens: "16:00", closes: "20:00" }])}><Plus className="size-4" /> Otro rango</Button>
                  </div>
                )}
              </div>
            );
          })}
          <div className="p-4">
            {horasMal && <p role="alert" className="text-[13px] text-mal mb-2">Hay un rango que cierra antes de abrir.</p>}
            <Button className="w-full" loading={saving === "hours"} disabled={horasMal} onClick={guardarHorarios}>Guardar horarios</Button>
          </div>
        </Card>
      </Seccion>

      <Seccion icon={ICONO.mundo} title="Reservas online" text="Las reglas de tu link.">
        <Card className="px-4 divide-y divide-linea">
          <Toggle on={reglas.autoconfirm} onChange={(v) => setReglas({ ...reglas, autoconfirm: v })} label="Confirmar solo" hint="Apagado, cada reserva queda a confirmar hasta que la aceptes." />
          <Toggle on={reglas.block_if_debt} onChange={(v) => setReglas({ ...reglas, block_if_debt: v })} label="Frenar a quien debe" hint="Si un cliente tiene deuda, no puede reservar hasta saldarla." />
          <Toggle on={reglas.require_email} onChange={(v) => setReglas({ ...reglas, require_email: v })} label="Pedir mail" hint="Además del nombre y el celular." />
          <div className="py-4 grid sm:grid-cols-3 gap-3">
            <Select label="Anticipación mínima" value={reglas.min_advance_minutes} onChange={(n) => setReglas({ ...reglas, min_advance_minutes: n })}
              options={[0, 30, 60, 120, 240, 720, 1440]} fmt={(n) => (n === 0 ? "Sin mínimo" : duration(n))} />
            <Select label="Se reserva hasta" value={reglas.days_ahead} onChange={(n) => setReglas({ ...reglas, days_ahead: n })}
              options={[7, 14, 21, 30, 60]} fmt={(n) => `${n} días adelante`} />
            <Select label="Se cancela hasta" value={reglas.cancel_limit_hours} onChange={(n) => setReglas({ ...reglas, cancel_limit_hours: n })}
              options={[0, 1, 2, 6, 12, 24, 48]} fmt={(n) => (n === 0 ? "Último momento" : `${n} h antes`)} />
          </div>
          <div className="py-4"><Button className="w-full" loading={saving === "reglas"} onClick={() => guardarNegocio(reglas, "reglas")}>Guardar reglas</Button></div>
        </Card>
      </Seccion>

      <Seccion icon={ICONO.celular} title="Tu web" text="Lo que ven tus clientes cuando entran a tu link.">
        <Card className="p-4 space-y-4">
          <Field label="Nombre"><Input value={datos.name} onChange={(e) => setDatos({ ...datos, name: e.target.value })} maxLength={60} /></Field>
          <Field label="Descripción corta"><Input value={datos.description} onChange={(e) => setDatos({ ...datos, description: e.target.value })} placeholder="Cortes clásicos y fade, sin vueltas" maxLength={120} /></Field>
          <Field label="WhatsApp"><Input inputMode="tel" value={datos.whatsapp} onChange={(e) => setDatos({ ...datos, whatsapp: e.target.value })} placeholder="291 123 4567" /></Field>
          <Field label="Instagram"><Input value={datos.instagram} onChange={(e) => setDatos({ ...datos, instagram: e.target.value })} placeholder="@tunegocio" autoCapitalize="none" /></Field>
          <Field label="Dirección"><Input value={datos.address} onChange={(e) => setDatos({ ...datos, address: e.target.value })} placeholder="Calle 123" /></Field>
          <Button className="w-full" loading={saving === "datos"} disabled={datos.name.trim().length < 2} onClick={() => guardarNegocio({
            name: datos.name.trim(), whatsapp: datos.whatsapp.trim() || null, instagram: datos.instagram.trim().replace(/^@/, "") || null,
            address: datos.address.trim() || null, description: datos.description.trim() || null,
          }, "datos")}>Guardar datos</Button>
        </Card>
      </Seccion>

      <Seccion icon={ICONO.candado} title="Tu cuenta">
        <Card className="p-4 flex items-center gap-3">
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] text-tinta-3">Entraste como</span>
            <span className="block font-medium truncate">{user?.email ?? "–"}</span>
          </span>
          <Button variant="secundario" size="sm" onClick={async () => { await supabase.auth.signOut(); router.replace("/ingresar/"); }}>
            <LogOut className="size-4" /> Salir
          </Button>
        </Card>
      </Seccion>
    </div>
  );
}
