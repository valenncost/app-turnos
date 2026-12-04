"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, ImagePlus, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { useLive } from "@/lib/useLive";
import { loadProducts, loadProductSales, stockBajo, type Product, type ProductSale } from "@/lib/data";
import { dayRange, localDate, money, plural } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { borrarFotos, prepararFoto, subirFoto, type Foto } from "@/lib/sitio";
import { Button, Card, Chip, Empty, Field, Img, Input, MoneyInput, PageHeader, Sheet, Skeleton, Stepper, Toggle, cx } from "@/components/ui";
import { ProductoFoto } from "@/components/caja";

const VIVO = ["products", "product_sales"] as const;
type Filtro = "todos" | "bajo" | "pausados";

function EstadoStock({ p }: { p: Product }) {
  if (!p.active) return <span className="shrink-0 inline-flex items-center h-[24px] px-2 rounded-full text-[12px] font-semibold bg-hueso-2 text-tinta-3">Pausado</span>;
  if (p.stock <= 0) return <span className="shrink-0 inline-flex items-center h-[24px] px-2 rounded-full text-[12px] font-semibold bg-mal-suave text-mal">Sin stock</span>;
  if (stockBajo(p)) return <span className="shrink-0 inline-flex items-center gap-1 h-[24px] px-2 rounded-full text-[12px] font-semibold bg-alerta-suave text-alerta num"><TriangleAlert className="size-3" strokeWidth={2.5} />{p.stock === 1 ? "Queda 1" : `Quedan ${p.stock}`}</span>;
  return <span className="shrink-0 text-[13px] text-tinta-3 num">{p.stock} en stock</span>;
}

export default function Productos() {
  const { business, gestor } = useBusiness();
  const b = business!;
  const [items, setItems] = useState<Product[] | null>(null);
  const [ventas, setVentas] = useState<ProductSale[]>([]);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [abierto, setAbierto] = useState<Product | null | undefined>(undefined); // undefined = cerrada, null = nuevo

  const load = useCallback(async () => {
    const hoy = localDate();
    const [p, v] = await Promise.all([loadProducts(b.id), loadProductSales(b.id, dayRange(`${hoy.slice(0, 8)}01`).from, dayRange(hoy).to)]);
    setItems(p); setVentas(v);
  }, [b.id]);
  useEffect(() => { load(); }, [load]);
  useLive(b.id, VIVO, load);

  const lista = useMemo(() => items ?? [], [items]);
  const bajos = lista.filter(stockBajo);
  const pausados = lista.filter((p) => !p.active);
  const visibles = filtro === "bajo" ? bajos : filtro === "pausados" ? pausados : lista;
  const unidades = lista.filter((p) => p.active).reduce((s, p) => s + p.stock, 0);
  const valor = lista.filter((p) => p.active).reduce((s, p) => s + p.stock * Number(p.price), 0);
  const vendido = ventas.reduce((s, v) => s + Number(v.amount), 0);
  const vendidas = ventas.reduce((s, v) => s + v.quantity, 0);
  useEffect(() => { if (filtro !== "todos" && visibles.length === 0) setFiltro("todos"); }, [filtro, visibles.length]);

  return (
    <div className="space-y-5 max-w-[1040px]">
      <PageHeader eyebrow="Productos" title="Tu catálogo">
        {gestor && <Button onClick={() => setAbierto(null)}><Plus className="size-4" /> Producto</Button>}
      </PageHeader>

      {items === null ? <Skeleton className="h-[96px] !rounded-[22px]" /> : lista.length > 0 && (
        <Card className="grid grid-cols-3 divide-x divide-linea">
          {[
            { l: "En stock", v: String(unidades), d: plural(lista.filter((p) => p.active).length, "producto", "productos") },
            { l: "Valor del stock", v: money(valor), d: "a precio de venta" },
            { l: "Vendido este mes", v: money(vendido), d: plural(vendidas, "unidad", "unidades") },
          ].map((x) => (
            <div key={x.l} className="p-4 min-w-0">
              <p className="text-[12px] text-tinta-3 truncate">{x.l}</p>
              <p className="num text-[17px] sm:text-[26px] font-semibold tracking-[-0.035em] leading-tight mt-1 truncate">{x.v}</p>
              <p className="text-[12px] text-tinta-3 truncate num">{x.d}</p>
            </div>
          ))}
        </Card>
      )}

      {(bajos.length > 0 || pausados.length > 0) && (
        <div role="radiogroup" aria-label="Filtro" className="flex gap-1.5 overflow-x-auto sin-scrollbar -mx-5 px-5">
          <Chip active={filtro === "todos"} onClick={() => setFiltro("todos")} className="shrink-0">Todos<span className={cx("num ml-1.5 text-[12px]", filtro === "todos" ? "text-sobre/60" : "text-tinta-3")}>{lista.length}</span></Chip>
          {bajos.length > 0 && <Chip active={filtro === "bajo"} onClick={() => setFiltro("bajo")} className="shrink-0">Stock bajo<span className={cx("num ml-1.5 text-[12px]", filtro === "bajo" ? "text-sobre/60" : "text-alerta")}>{bajos.length}</span></Chip>}
          {pausados.length > 0 && <Chip active={filtro === "pausados"} onClick={() => setFiltro("pausados")} className="shrink-0">Pausados<span className={cx("num ml-1.5 text-[12px]", filtro === "pausados" ? "text-sobre/60" : "text-tinta-3")}>{pausados.length}</span></Chip>}
        </div>
      )}

      {items === null ? <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[104px] !rounded-[22px]" />)}</div>
        : lista.length === 0 ? (
          <Card>
            <Empty img={ICONO.paquete} title="Todavía no cargaste productos" text={gestor ? "Ceras, shampoos, esmaltes: lo que vendas en el local. Lo cobrás desde Caja y el stock se descuenta solo." : "Cuando el dueño cargue productos, los vas a poder vender desde Caja."}>
              {gestor && <Button size="sm" onClick={() => setAbierto(null)}><Plus className="size-4" /> Cargar el primero</Button>}
            </Empty>
          </Card>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 animate-aparece">
            {visibles.map((p) => {
              const fila = (
                <>
                  <ProductoFoto p={p} size={72} />
                  <span className="flex-1 min-w-0">
                    <span className={cx("block font-semibold tracking-[-0.01em] truncate", !p.active && "text-tinta-3")}>{p.name}</span>
                    <span className="num block text-[19px] font-semibold tracking-[-0.03em] mt-0.5">{money(p.price)}</span>
                    <span className="flex items-center gap-2 mt-1.5 min-h-[24px]"><EstadoStock p={p} /></span>
                  </span>
                </>
              );
              const cls = "w-full flex items-center gap-3.5 p-3.5 text-left bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)]";
              return (
                <li key={p.id}>
                  {gestor
                    ? <button type="button" onClick={() => setAbierto(p)} aria-label={`${p.name}: editar`} className={cx(cls, "transition-[border-color,transform] duration-150 hover:border-gris active:scale-[0.99]")}>{fila}</button>
                    : <div className={cls}>{fila}</div>}
                </li>
              );
            })}
          </ul>
        )}
      {lista.length > 0 && <p className="text-[13px] text-tinta-3 px-1">Para vender: Caja → Cobro → Productos, o sumalo al cobrar un turno. El stock se descuenta solo.</p>}

      {gestor && <ProductoSheet open={abierto !== undefined} producto={abierto} onClose={() => setAbierto(undefined)} businessId={b.id} orden={lista.length} onSaved={load} />}
    </div>
  );
}

function ProductoSheet({ open, producto, onClose, businessId, orden, onSaved }: {
  open: boolean; producto: Product | null | undefined; onClose: () => void; businessId: string; orden: number; onSaved: () => void;
}) {
  const [f, setF] = useState({ name: "", price: 0, cost: 0, stock: 0, low_stock: 3, active: true });
  const [foto, setFoto] = useState<Foto | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [saving, setSaving] = useState<"guardar" | "borrar" | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [ultimo, setUltimo] = useState<Product | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setUltimo(producto ?? null); setConfirmar(false);
    setFoto(producto?.photo_url ? { url: producto.photo_url } : null);
    setF(producto ? { name: producto.name, price: Number(producto.price), cost: Number(producto.cost ?? 0), stock: producto.stock, low_stock: producto.low_stock, active: producto.active }
      : { name: "", price: 0, cost: 0, stock: 0, low_stock: 3, active: true });
  }, [open, producto]);
  const editando = open ? producto ?? null : ultimo;

  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPreparando(true);
    try { setFoto(await prepararFoto(file, "productos")); } catch (err) { toast.error(errorMsg(err)); } finally { setPreparando(false); }
  }
  async function guardar() {
    setSaving("guardar");
    try {
      const url = foto?.blob ? await subirFoto(businessId, foto.blob, "productos") : foto?.url ?? null;
      const fila = { name: f.name.trim(), price: f.price, cost: f.cost > 0 ? f.cost : null, stock: f.stock, low_stock: f.low_stock, active: f.active, photo_url: url };
      const { error } = editando
        ? await supabase.from("products").update(fila).eq("id", editando.id)
        : await supabase.from("products").insert({ ...fila, business_id: businessId, sort: orden });
      if (error) throw error;
      if (editando?.photo_url && editando.photo_url !== url) borrarFotos([editando.photo_url]);
      toast.success(editando ? "Producto guardado" : `${fila.name} ya está en tu catálogo`);
      onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(null); }
  }
  async function borrar() {
    if (!editando) return;
    setSaving("borrar");
    const { error } = await supabase.from("products").delete().eq("id", editando.id);
    setSaving(null);
    if (error) return toast.error(errorMsg(error));
    borrarFotos([editando.photo_url]);
    toast.success("Producto borrado"); onSaved(); onClose();
  }
  const margen = f.price > 0 && f.cost > 0 ? f.price - f.cost : null;

  return (
    <Sheet open={open} onClose={onClose} title={editando ? "Editar producto" : "Nuevo producto"}
      footer={confirmar ? (
        <div className="space-y-3">
          <p className="text-center font-medium">¿Borrás {editando?.name}?</p>
          <p className="text-center text-[13px] text-tinta-3 -mt-2">Lo que ya vendiste queda en los reportes.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirmar(false)}>No, dejarlo</Button>
            <Button variant="peligro" loading={saving === "borrar"} onClick={borrar}>Sí, borrar</Button>
          </div>
        </div>
      ) : (
        <>
          <Button size="lg" className="w-full" loading={saving === "guardar"} disabled={f.name.trim().length < 2 || preparando} onClick={guardar}>{editando ? "Guardar cambios" : "Sumar al catálogo"}</Button>
          {editando && <Button variant="fantasma" className="w-full text-mal" onClick={() => setConfirmar(true)}><Trash2 className="size-4" /> Borrar producto</Button>}
        </>
      )}>
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={elegir} />
          <button type="button" onClick={() => input.current?.click()} aria-label={foto ? "Cambiar la foto" : "Subir una foto"} aria-busy={preparando}
            className={cx("relative size-[92px] shrink-0 rounded-[18px] overflow-hidden grid place-items-center transition-colors", foto ? "bg-hueso-2" : "border-[1.5px] border-dashed border-gris/70 text-tinta-3 hover:border-tinta hover:text-tinta")}>
            {foto ? <><Img src={foto.url} className="absolute inset-0 size-full object-cover" /><span className="absolute bottom-1 right-1 size-8 rounded-[10px] bg-black/70 text-white grid place-items-center"><Camera className="size-4" /></span></>
              : preparando ? <span className="size-5 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <ImagePlus className="size-6" />}
          </button>
          <div className="min-w-0">
            <p className="font-medium">{foto ? "Foto del producto" : "Sumale una foto"}</p>
            <p className="text-[13px] text-tinta-3">Cuadrada queda mejor. Se achica sola.</p>
            {foto && <button type="button" onClick={() => setFoto(null)} className="text-[13px] font-medium text-mal min-h-11 -mb-2">Quitar foto</button>}
          </div>
        </div>
        <Field label="Nombre"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Cera mate, shampoo, esmalte…" maxLength={80} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio de venta"><MoneyInput value={f.price} onChange={(n) => setF({ ...f, price: n })} /></Field>
          <Field label="Te cuesta (opcional)"><MoneyInput value={f.cost} onChange={(n) => setF({ ...f, cost: n })} /></Field>
        </div>
        {margen !== null && <p className="text-[13px] text-tinta-3 -mt-2.5 num">Te quedan <span className={cx("font-semibold", margen >= 0 ? "text-tinta-2" : "text-mal")}>{money(margen)}</span> por cada uno, antes de comisiones.</p>}
        <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] divide-y divide-linea">
          <div className="flex items-center justify-between gap-3 pl-4 pr-2 min-h-[64px]">
            <span><span className="block font-medium">Stock</span><span className="block text-[13px] text-tinta-3">Cuántos tenés hoy</span></span>
            <Stepper editable label="Stock" value={f.stock} max={9999} onChange={(n) => setF({ ...f, stock: n })} />
          </div>
          <div className="flex items-center justify-between gap-3 pl-4 pr-2 min-h-[64px]">
            <span><span className="block font-medium">Avisarme cuando queden</span><span className="block text-[13px] text-tinta-3">Alerta de stock bajo</span></span>
            <Stepper label="Aviso de stock bajo" value={f.low_stock} max={99} onChange={(n) => setF({ ...f, low_stock: n })} />
          </div>
          {editando && <div className="px-4"><Toggle on={f.active} onChange={(v) => setF({ ...f, active: v })} label="A la venta" hint={f.active ? undefined : "Pausado: no aparece al cobrar."} /></div>}
        </div>
      </div>
    </Sheet>
  );
}
