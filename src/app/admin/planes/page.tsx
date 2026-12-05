"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { equipoDe, type Plan } from "@/lib/plan";
import { slugify } from "@/lib/format";
import { Aviso, Button, Field, Input, MoneyInput, Money, Perilla, Sheet, Skeleton, Stepper, Textarea, Toggle, cx } from "@/components/ui";

type Form = { id: string; name: string; price: number; conLimite: boolean; max: number; multi: boolean; description: string; features: string; active: boolean; sort: number; nuevo: boolean };
const aForm = (p: Plan): Form => ({
  id: p.id, name: p.name, price: Number(p.price), conLimite: p.max_professionals != null, max: p.max_professionals ?? 3, multi: p.max_sites == null,
  description: p.description ?? "", features: (p.features ?? []).join("\n"), active: p.active, sort: p.sort, nuevo: false,
});

/** Planes de la plataforma: lo que se cobra por mes y qué incluye cada uno */
export default function AdminPlanes() {
  const [planes, setPlanes] = useState<Plan[] | null>(null);
  const [f, setF] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: e } = await supabase.from("plans").select("*").order("sort").order("price");
    if (e) setError(errorMsg(e));
    setPlanes(((data ?? []) as Plan[]).map((p) => ({ ...p, price: Number(p.price), features: Array.isArray(p.features) ? p.features : [] })));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  async function guardar() {
    if (!f) return;
    const fila = {
      name: f.name.trim(), price: f.price, max_professionals: f.conLimite ? f.max : null, max_sites: f.multi ? null : 1,
      description: f.description.trim() || null, features: f.features.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8), active: f.active, sort: f.sort, updated_at: new Date().toISOString(),
    };
    setSaving(true);
    const r = f.nuevo
      ? await supabase.from("plans").insert({ ...fila, id: slugify(f.name).slice(0, 30) || `plan-${Date.now().toString(36)}` }).select("id")
      : await supabase.from("plans").update(fila).eq("id", f.id).select("id");
    setSaving(false);
    if (r.error || !r.data?.length) return toast.error(r.error ? errorMsg(r.error) : "No se guardó: solo un admin puede cambiar los planes");
    setF(null);
    toast.success(f.nuevo ? "Plan creado" : "Plan guardado", { description: f.nuevo ? undefined : "Los negocios ven el cambio la próxima vez que abran Tu plan." });
    cargar();
  }

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-3">
        <div><p className="eyebrow">Admin</p><h1 className="titulo mt-1.5">Planes</h1></div>
        <Button size="sm" onClick={() => setF({ id: "", name: "", price: 0, conLimite: true, max: 1, multi: false, description: "", features: "", active: true, sort: (planes?.length ?? 0), nuevo: true })}><Plus className="size-4" /> Plan</Button>
      </header>
      {error && <Aviso tono="mal">{error}</Aviso>}
      <Aviso>Cambiar un precio no modifica los débitos de Mercado Pago que ya están activos: vale para los que paguen de ahora en más.</Aviso>
      {!planes ? <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3" aria-busy="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[260px] !rounded-[18px]" />)}</div> : (
        <ul className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {planes.map((p) => (
            <li key={p.id} className={cx("flex flex-col bg-tarjeta border border-linea rounded-[18px] shadow-card p-5", !p.active && "opacity-60")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[17px] font-semibold tracking-[-0.02em]">{p.name}</h2>
                <span className={cx("h-[22px] px-2 rounded-full text-[11px] font-semibold inline-flex items-center", p.active ? "bg-ok-suave text-ok" : "bg-hueso-2 text-tinta-3")}>{p.active ? "A la venta" : "Oculto"}</span>
              </div>
              <p className="mt-3"><Money value={p.price} className="text-[32px]" /><span className="text-[13px] text-tinta-3 ml-1.5">por mes</span></p>
              <p className="text-[13.5px] text-tinta-3 mt-1.5">{equipoDe(p)} · {p.max_sites == null ? "sedes sin límite" : "1 sede"}</p>
              <ul className="mt-3 mb-4 space-y-1 text-[13.5px] text-tinta-2">{p.features.map((x) => <li key={x} className="truncate">· {x}</li>)}</ul>
              <Button size="sm" variant="secundario" className="mt-auto" onClick={() => setF(aForm(p))}>Editar</Button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!f} onClose={() => setF(null)} title={f?.nuevo ? "Plan nuevo" : `Editar ${f?.name ?? ""}`} ancha
        footer={<Button size="lg" className="w-full" loading={saving} disabled={!f || f.name.trim().length < 2} onClick={guardar}>{f?.nuevo ? "Crear plan" : "Guardar cambios"}</Button>}>
        {f && (
          <div className="space-y-4">
            <div className="grid grid-cols-[1fr_150px] gap-3">
              <Field label="Nombre"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={40} placeholder="Ej.: Team" /></Field>
              <Field label="Precio por mes"><MoneyInput value={f.price} onChange={(v) => setF({ ...f, price: v })} /></Field>
            </div>
            <Field label="Para quién es"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={80} placeholder="Ej.: Para equipos chicos" /></Field>
            <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] px-4 divide-y divide-linea">
              <div className="flex flex-wrap items-center justify-end gap-x-4 py-2">
                <button type="button" role="switch" aria-checked={f.conLimite} onClick={() => setF({ ...f, conLimite: !f.conLimite })} className="flex-1 min-w-[230px] flex items-center gap-4 text-left min-h-12">
                  <span className="flex-1"><span className="block font-medium text-[15px]">Límite de personas activas</span><span className="block text-[13px] text-tinta-3">{f.conLimite ? "Cuántas personas del equipo pueden atender" : "Equipo sin límite"}</span></span>
                  <Perilla on={f.conLimite} chico />
                </button>
                {f.conLimite && <span className="py-1"><Stepper value={f.max} onChange={(v) => setF({ ...f, max: v })} min={1} max={50} label="Personas" chico /></span>}
              </div>
              <Toggle chico on={f.multi} onChange={(v) => setF({ ...f, multi: v })} label="Varias sedes" hint="Permite sumar más locales a la misma marca" />
              <Toggle chico on={f.active} onChange={(v) => setF({ ...f, active: v })} label="A la venta" hint="Apagado, nadie nuevo lo puede elegir (los que ya lo tienen, siguen)" />
            </div>
            <Field label="Qué incluye (una línea por cosa, hasta 8)"><Textarea rows={5} value={f.features} onChange={(e) => setF({ ...f, features: e.target.value })} placeholder={"Hasta 3 personas\nReservas online sin límite"} className="text-[14.5px]" /></Field>
          </div>
        )}
      </Sheet>
    </div>
  );
}
