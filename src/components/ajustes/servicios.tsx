"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import type { Service } from "@/lib/data";
import { duration, money, plural } from "@/lib/format";
import { porCategoria } from "@/lib/sitio";
import { Button, Card, Chip, Field, Input, MoneyInput, Sheet, Skeleton, Toggle, cx, inputCls } from "@/components/ui";

const DURS = [10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180, 240];
const SIN = "Sin categoría";

export function SeccionServicios({ businessId, services, onChange }: { businessId: string; services: Service[] | null; onChange: () => void }) {
  const [filtro, setFiltro] = useState<string | null>(null); // null = todos
  const [abierto, setAbierto] = useState<Service | null | undefined>(undefined); // undefined = cerrada, null = nuevo
  const grupos = useMemo(() => porCategoria(services ?? []), [services]);
  const categorias = grupos.flatMap((g) => (g.cat ? [g.cat] : []));
  const hayCats = categorias.length > 0;
  useEffect(() => { if (filtro && !grupos.some((g) => (g.cat ?? SIN) === filtro)) setFiltro(null); }, [grupos, filtro]);

  if (services === null) return <Skeleton className="h-48 !rounded-[22px]" />;
  const visibles = grupos.filter((g) => !filtro || (g.cat ?? SIN) === filtro);
  return (
    <>
      {hayCats && (
        <div role="radiogroup" aria-label="Categoría" className="flex gap-1.5 overflow-x-auto sin-scrollbar -mx-5 px-5 mb-3">
          {[null, ...grupos.map((g) => g.cat ?? SIN)].map((c) => (
            <Chip key={c ?? "todos"} active={filtro === c} onClick={() => setFiltro(c)} className="shrink-0">
              {c ?? "Todos"}<span className={cx("num ml-1.5 text-[12px]", filtro === c ? "text-white/60" : "text-tinta-3")}>{c ? grupos.find((g) => (g.cat ?? SIN) === c)!.items.length : services.length}</span>
            </Chip>
          ))}
        </div>
      )}
      <Card className="overflow-hidden">
        {services.length === 0 && <p className="p-4 text-[14px] text-tinta-3">Todavía no cargaste servicios. Sumá el primero.</p>}
        {visibles.map((g) => (
          <div key={g.cat ?? SIN}>
            {hayCats && <p className="eyebrow px-4 pt-4 pb-1.5 bg-hueso/50 border-b border-linea">{g.cat ?? SIN}</p>}
            <ul className="divide-y divide-linea border-b border-linea">
              {g.items.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setAbierto(s)} aria-label={`${s.name}: editar`}
                    className="w-full flex items-center gap-3 px-4 min-h-[64px] py-2.5 text-left transition-colors duration-150 hover:bg-hueso/60 active:bg-hueso">
                    <span className="flex-1 min-w-0">
                      <span className={cx("block font-semibold tracking-[-0.01em] truncate", !s.active && "text-tinta-3")}>{s.name}</span>
                      <span className="block text-[13px] text-tinta-3 num truncate">
                        {duration(s.duration_min)}{s.cost ? ` · te cuesta ${money(s.cost)}` : ""}{!s.active && " · pausado"}
                      </span>
                    </span>
                    <span className={cx("num font-semibold text-[16px] tracking-[-0.02em]", !s.active && "text-tinta-3")}>{money(s.price)}</span>
                    <ChevronRight className="size-5 text-gris -mr-1" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <button type="button" onClick={() => setAbierto(null)}
          className="w-full flex items-center justify-center gap-2 h-[52px] text-[15px] font-semibold bg-hueso/50 transition-colors hover:bg-hueso">
          <Plus className="size-4" /> Sumar servicio
        </button>
      </Card>
      {services.length > 0 && <p className="text-[13px] text-tinta-3 mt-2.5 px-1">{plural(services.filter((s) => s.active).length, "servicio activo", "servicios activos")}. Tocá uno para cambiarle el precio, la duración o la categoría.</p>}
      <ServicioSheet open={abierto !== undefined} servicio={abierto} onClose={() => setAbierto(undefined)} businessId={businessId} categorias={categorias}
        orden={services.length} categoriaInicial={filtro && filtro !== SIN ? filtro : ""} onSaved={onChange} />
    </>
  );
}

function ServicioSheet({ open, servicio, onClose, businessId, categorias, orden, categoriaInicial, onSaved }: {
  open: boolean; servicio: Service | null | undefined; onClose: () => void; businessId: string; categorias: string[]; orden: number; categoriaInicial: string; onSaved: () => void;
}) {
  const [f, setF] = useState({ name: "", category: "", price: 0, cost: 0, duration_min: 30, active: true });
  const [saving, setSaving] = useState<"guardar" | "borrar" | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [ultimo, setUltimo] = useState<Service | null>(null);
  useEffect(() => {
    if (!open) return;
    setUltimo(servicio ?? null); setConfirmar(false);
    setF(servicio
      ? { name: servicio.name, category: servicio.category ?? "", price: Number(servicio.price), cost: Number(servicio.cost ?? 0), duration_min: servicio.duration_min, active: servicio.active }
      : { name: "", category: categoriaInicial, price: 0, cost: 0, duration_min: 30, active: true });
  }, [open, servicio, categoriaInicial]);
  const editando = open ? servicio ?? null : ultimo;

  async function guardar() {
    setSaving("guardar");
    const fila = { name: f.name.trim(), category: f.category.trim() || null, price: f.price, cost: f.cost > 0 ? f.cost : null, duration_min: f.duration_min, active: f.active };
    const { error } = editando
      ? await supabase.from("services").update(fila).eq("id", editando.id)
      : await supabase.from("services").insert({ ...fila, business_id: businessId, sort: orden });
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(editando ? "Servicio actualizado" : "Servicio agregado");
    onSaved(); onClose();
  }
  async function borrar() {
    if (!editando) return;
    setSaving("borrar");
    const { error } = await supabase.from("services").delete().eq("id", editando.id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    toast.success("Servicio borrado"); onSaved(); onClose();
  }

  const durs = DURS.includes(f.duration_min) ? DURS : [...DURS, f.duration_min].sort((a, b) => a - b);
  const queda = f.price - f.cost;
  return (
    <Sheet open={open} onClose={onClose} title={editando ? "Editar servicio" : "Nuevo servicio"}
      footer={confirmar ? (
        <div className="space-y-3">
          <p className="text-center font-medium">¿Borrás “{editando?.name}”?</p>
          <p className="text-center text-[13px] text-tinta-3 -mt-2">Los turnos que ya tiene quedan como están.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirmar(false)}>No, dejarlo</Button>
            <Button variant="peligro" loading={saving === "borrar"} onClick={borrar}>Sí, borrar</Button>
          </div>
        </div>
      ) : (
        <>
          <Button size="lg" className="w-full" loading={saving === "guardar"} disabled={f.name.trim().length < 2} onClick={guardar}>{editando ? "Guardar cambios" : "Agregar servicio"}</Button>
          {editando && <Button variant="fantasma" className="w-full text-mal" onClick={() => setConfirmar(true)}><Trash2 className="size-4" /> Borrar servicio</Button>}
        </>
      )}>
      <div className="space-y-4">
        <Field label="Nombre"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Corte + barba" maxLength={60} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio"><MoneyInput value={f.price} onChange={(n) => setF({ ...f, price: n })} /></Field>
          <Field label="Duración">
            <select value={f.duration_min} onChange={(e) => setF({ ...f, duration_min: Number(e.target.value) })} className={inputCls}>
              {durs.map((d) => <option key={d} value={d}>{duration(d)}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Categoría (opcional)" hint={categorias.length === 0 ? "Ej.: Cortes, Color, Tratamientos. Con más de una, tu web los muestra agrupados." : undefined}>
          <Input value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="Sin categoría" maxLength={40} />
        </Field>
        {categorias.length > 0 && (
          <div className="flex flex-wrap gap-2 !mt-2.5" role="radiogroup" aria-label="Categorías que ya usás">
            {categorias.map((c) => <Chip key={c} active={f.category.trim() === c} onClick={() => setF({ ...f, category: f.category.trim() === c ? "" : c })}>{c}</Chip>)}
          </div>
        )}
        <Field label="Lo que te cuesta a vos (opcional)"
          hint={f.cost > 0 && f.price > 0 ? <span className="num">Te quedan {money(queda)} por turno{queda > 0 ? ` (${Math.round((queda / f.price) * 100)} %)` : ""}. Tus clientes no lo ven.</span> : "Insumos o comisión de ese servicio. Tus clientes no lo ven."}>
          <MoneyInput value={f.cost} onChange={(n) => setF({ ...f, cost: n })} />
        </Field>
        <div className="bg-tarjeta border border-linea rounded-[var(--radius-control)] px-4">
          <Toggle on={f.active} onChange={(v) => setF({ ...f, active: v })} label="Se puede reservar" hint={f.active ? undefined : "Pausado: no aparece en tu web ni al cargar un turno."} />
        </div>
      </div>
    </Sheet>
  );
}
