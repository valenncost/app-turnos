"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { loadCatalog, type Professional, type Service } from "@/lib/data";
import { Button, Card, Field, Input, cx } from "@/components/ui";

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
type Hour = { id?: string; weekday: number; opens: string; closes: string };

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="w-full flex items-center gap-4 py-3 text-left">
      <span className="flex-1"><span className="block font-medium">{label}</span>{hint && <span className="block text-[13px] text-gris">{hint}</span>}</span>
      <span className={cx("w-11 h-6 rounded-full p-0.5 transition-colors", on ? "bg-tinta" : "bg-linea")}>
        <span className={cx("block size-5 rounded-full bg-white transition-transform", on && "translate-x-5")} />
      </span>
    </button>
  );
}

export default function Ajustes() {
  const router = useRouter();
  const { business, reload } = useBusiness();
  const b = business!;
  const [services, setServices] = useState<Service[]>([]);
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
    setServices((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("services").update(patch).eq("id", id);
    if (error) toast.error(errorMsg(error));
  }
  async function addSvc() {
    if (!nuevoSvc.name.trim()) return;
    const { error } = await supabase.from("services").insert({
      business_id: b.id, name: nuevoSvc.name.trim(), price: Number(nuevoSvc.price || 0), duration_min: Number(nuevoSvc.duration_min || 30), sort: services.length,
    });
    if (error) return toast.error(errorMsg(error));
    setNuevoSvc({ name: "", price: "", duration_min: "30" }); load();
  }
  async function addPro() {
    if (!nuevoPro.trim()) return;
    const { error } = await supabase.from("professionals").insert({ business_id: b.id, name: nuevoPro.trim(), sort: pros.length });
    if (error) return toast.error(errorMsg(error));
    setNuevoPro(""); load();
  }

  async function guardarHorarios() {
    setSaving("hours");
    const del = await supabase.from("business_hours").delete().eq("business_id", b.id);
    if (del.error) { setSaving(null); return toast.error(errorMsg(del.error)); }
    const rows = hours.filter((h) => h.opens < h.closes).map((h) => ({ business_id: b.id, weekday: h.weekday, opens: h.opens, closes: h.closes }));
    const { error } = rows.length ? await supabase.from("business_hours").insert(rows) : { error: null };
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Horarios guardados"); load();
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-[13px] text-gris">Ajustes</p>
        <h1 className="text-[26px] font-semibold tracking-tight">Tu negocio</h1>
      </header>

      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">Servicios</h2>
        <Card className="divide-y divide-linea">
          {services.map((s) => (
            <div key={s.id} className={cx("p-4 space-y-2", !s.active && "opacity-50")}>
              <div className="flex items-center gap-2">
                <input className="flex-1 font-medium bg-transparent outline-none text-[16px]" defaultValue={s.name} onBlur={(e) => e.target.value !== s.name && updSvc(s.id, { name: e.target.value })} />
                <button onClick={() => updSvc(s.id, { active: !s.active })} className="text-[13px] underline text-tinta-2">{s.active ? "Pausar" : "Activar"}</button>
              </div>
              <div className="flex gap-2">
                <label className="flex-1 flex items-center gap-1 h-10 px-3 rounded-xl border border-linea bg-hueso/50 text-[14px]">
                  $<input inputMode="numeric" className="w-full bg-transparent outline-none num" defaultValue={s.price} onBlur={(e) => updSvc(s.id, { price: Number(e.target.value.replace(/\D/g, "")) })} />
                </label>
                <label className="w-32 flex items-center gap-1 h-10 px-3 rounded-xl border border-linea bg-hueso/50 text-[14px]">
                  <input inputMode="numeric" className="w-full bg-transparent outline-none num" defaultValue={s.duration_min} onBlur={(e) => updSvc(s.id, { duration_min: Number(e.target.value.replace(/\D/g, "")) || 30 })} /> min
                </label>
              </div>
            </div>
          ))}
          <div className="p-4 space-y-2">
            <Input value={nuevoSvc.name} onChange={(e) => setNuevoSvc({ ...nuevoSvc, name: e.target.value })} placeholder="Nuevo servicio" />
            <div className="flex gap-2">
              <Input inputMode="numeric" value={nuevoSvc.price} onChange={(e) => setNuevoSvc({ ...nuevoSvc, price: e.target.value.replace(/\D/g, "") })} placeholder="Precio" />
              <Input inputMode="numeric" value={nuevoSvc.duration_min} onChange={(e) => setNuevoSvc({ ...nuevoSvc, duration_min: e.target.value.replace(/\D/g, "") })} placeholder="Min" className="w-24" />
              <Button onClick={addSvc} aria-label="Agregar servicio"><Plus className="size-4" /></Button>
            </div>
          </div>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">Equipo</h2>
        <Card className="divide-y divide-linea">
          {pros.map((p) => (
            <div key={p.id} className={cx("p-4 flex items-center gap-3", !p.active && "opacity-50")}>
              <span className="size-9 rounded-full bg-hueso grid place-items-center font-semibold text-tinta-2">{p.name[0]?.toUpperCase()}</span>
              <span className="flex-1 font-medium">{p.name}</span>
              {pros.filter((x) => x.active).length > 1 || !p.active ? (
                <button onClick={async () => { await supabase.from("professionals").update({ active: !p.active }).eq("id", p.id); load(); }} className="text-[13px] underline text-tinta-2">
                  {p.active ? "Pausar" : "Activar"}
                </button>
              ) : null}
            </div>
          ))}
          <div className="p-4 flex gap-2">
            <Input value={nuevoPro} onChange={(e) => setNuevoPro(e.target.value)} placeholder="Sumar a alguien del equipo" />
            <Button onClick={addPro} aria-label="Sumar"><Plus className="size-4" /></Button>
          </div>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">Horarios</h2>
        <Card className="p-4 space-y-3">
          {DIAS.map((d, wd) => {
            const del = hours.filter((h) => h.weekday === wd);
            return (
              <div key={wd} className="flex items-start gap-3">
                <span className="w-10 pt-2.5 text-[14px] font-medium">{d}</span>
                <div className="flex-1 space-y-2">
                  {del.length === 0 && <p className="pt-2.5 text-[14px] text-gris">Cerrado</p>}
                  {hours.map((h, i) => h.weekday !== wd ? null : (
                    <div key={i} className="flex items-center gap-2">
                      <input type="time" value={h.opens} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, opens: e.target.value } : x)))} className="h-10 px-2 rounded-xl border border-linea bg-white num text-[15px]" />
                      <span className="text-gris">a</span>
                      <input type="time" value={h.closes} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, closes: e.target.value } : x)))} className="h-10 px-2 rounded-xl border border-linea bg-white num text-[15px]" />
                      <button onClick={() => setHours(hours.filter((_, j) => j !== i))} className="p-2 text-gris" aria-label="Quitar"><Trash2 className="size-4" /></button>
                    </div>
                  ))}
                </div>
                <button onClick={() => setHours([...hours, { weekday: wd, opens: "09:00", closes: "18:00" }])} className="pt-2.5 text-[13px] underline text-tinta-2">+ Rango</button>
              </div>
            );
          })}
          <Button className="w-full" loading={saving === "hours"} onClick={guardarHorarios}>Guardar horarios</Button>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">Reservas online</h2>
        <Card className="px-4 divide-y divide-linea">
          <Toggle on={reglas.autoconfirm} onChange={(v) => setReglas({ ...reglas, autoconfirm: v })} label="Confirmar solo" hint="Si lo apagás, cada reserva queda pendiente hasta que la confirmes." />
          <Toggle on={reglas.block_if_debt} onChange={(v) => setReglas({ ...reglas, block_if_debt: v })} label="Bloquear a quien debe" hint="Si un cliente tiene deuda, no puede reservar hasta pagarla." />
          <Toggle on={reglas.require_email} onChange={(v) => setReglas({ ...reglas, require_email: v })} label="Pedir mail" />
          <div className="py-3 grid grid-cols-3 gap-2">
            <Field label="Anticipación (min)"><Input inputMode="numeric" className="num" value={reglas.min_advance_minutes} onChange={(e) => setReglas({ ...reglas, min_advance_minutes: Number(e.target.value.replace(/\D/g, "")) })} /></Field>
            <Field label="Días a futuro"><Input inputMode="numeric" className="num" value={reglas.days_ahead} onChange={(e) => setReglas({ ...reglas, days_ahead: Number(e.target.value.replace(/\D/g, "")) || 1 })} /></Field>
            <Field label="Cancelar hasta (hs)"><Input inputMode="numeric" className="num" value={reglas.cancel_limit_hours} onChange={(e) => setReglas({ ...reglas, cancel_limit_hours: Number(e.target.value.replace(/\D/g, "")) })} /></Field>
          </div>
          <div className="py-3"><Button className="w-full" loading={saving === "reglas"} onClick={() => guardarNegocio(reglas, "reglas")}>Guardar reglas</Button></div>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">Datos de tu web</h2>
        <Card className="p-4 space-y-3">
          <Field label="Nombre"><Input value={datos.name} onChange={(e) => setDatos({ ...datos, name: e.target.value })} /></Field>
          <Field label="Descripción corta"><Input value={datos.description} onChange={(e) => setDatos({ ...datos, description: e.target.value })} placeholder="Cortes clásicos y fade, sin vueltas" /></Field>
          <Field label="WhatsApp"><Input inputMode="tel" value={datos.whatsapp} onChange={(e) => setDatos({ ...datos, whatsapp: e.target.value })} /></Field>
          <Field label="Instagram"><Input value={datos.instagram} onChange={(e) => setDatos({ ...datos, instagram: e.target.value })} placeholder="@tunegocio" /></Field>
          <Field label="Dirección"><Input value={datos.address} onChange={(e) => setDatos({ ...datos, address: e.target.value })} /></Field>
          <Button className="w-full" loading={saving === "datos"} onClick={() => guardarNegocio({
            name: datos.name.trim(), whatsapp: datos.whatsapp.trim() || null, instagram: datos.instagram.trim().replace(/^@/, "") || null,
            address: datos.address.trim() || null, description: datos.description.trim() || null,
          }, "datos")}>Guardar datos</Button>
          <p className="text-[13px] text-gris">Tu link: /r/{b.slug}</p>
        </Card>
      </section>

      <Button variant="fantasma" className="w-full" onClick={async () => { await supabase.auth.signOut(); router.replace("/ingresar/"); }}>
        <LogOut className="size-4" /> Cerrar sesión
      </Button>
    </div>
  );
}
