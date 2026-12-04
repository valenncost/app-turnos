"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Gift, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { loadPrograma, type Hito, type Programa } from "@/lib/data";
import { dayRange, localDate } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Avatar, Button, Card, Empty, Field, Input, PageHeader, Perilla, Segmented, Skeleton, Stepper, Volver, cx } from "@/components/ui";
import { TarjetaSellos } from "@/components/sellos";

const VACIO: Programa = { active: false, visits_required: 8, reward: "", milestones: [] };
type Lista = { client_id: string; stamps: number; clients: { name: string } | null };

export default function Fidelizacion() {
  const { business, gestor } = useBusiness();
  const b = business!;
  const [guardado, setGuardado] = useState<Programa | null | undefined>(undefined); // null = todavía no lo armó
  const [p, setP] = useState<Programa>(VACIO);
  const [saving, setSaving] = useState(false);
  const [demo, setDemo] = useState<"medio" | "llena" | "vacia">("medio");
  const [nums, setNums] = useState<{ tarjetas: number; canjes: number; listos: Lista[] } | null>(null);

  const load = useCallback(async () => {
    const prog = await loadPrograma(b.id);
    setGuardado(prog);
    if (prog) setP({ ...prog, milestones: prog.milestones ?? [] });
    if (!prog) return;
    const mes = dayRange(`${localDate().slice(0, 8)}01`).from;
    const [t, l, c] = await Promise.all([
      supabase.from("loyalty_cards").select("id", { count: "exact", head: true }).eq("business_id", b.id).gt("stamps", 0),
      supabase.from("loyalty_cards").select("client_id,stamps,clients(name)").eq("business_id", b.id).gte("stamps", prog.visits_required).order("stamps", { ascending: false }).limit(8),
      supabase.from("loyalty_events").select("id", { count: "exact", head: true }).eq("business_id", b.id).eq("kind", "canje").gte("created_at", mes),
    ]);
    setNums({ tarjetas: t.count ?? 0, canjes: c.count ?? 0, listos: (l.data ?? []) as unknown as Lista[] });
  }, [b.id]);
  useEffect(() => { if (gestor) load(); }, [load, gestor]);

  const hitos = useMemo(() => p.milestones.filter((h) => h.at > 0 && h.at < p.visits_required), [p]);
  const repetido = new Set(hitos.map((h) => h.at)).size !== hitos.length;
  const sinTexto = p.milestones.some((h) => !h.reward.trim());
  const cambio = JSON.stringify(p) !== JSON.stringify(guardado ? { ...guardado, milestones: guardado.milestones ?? [] } : null);
  const listo = p.reward.trim().length >= 2 && !repetido && !sinTexto;
  if (!gestor) return <Card className="max-w-[680px]"><Empty img={ICONO.candado} title="La tarjeta de sellos la arma el dueño" text="Vos podés sumar sellos y canjear premios desde la ficha de cada cliente." /></Card>;

  async function guardar(activar?: boolean) {
    setSaving(true);
    const fila = { business_id: b.id, active: activar ?? p.active, visits_required: p.visits_required, reward: p.reward.trim(), milestones: hitos.map((h) => ({ at: h.at, reward: h.reward.trim() })).sort((x, y) => x.at - y.at), updated_at: new Date().toISOString() };
    const { error } = await supabase.from("loyalty_programs").upsert(fila, { onConflict: "business_id" });
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success(fila.active ? (guardado?.active ? "Tarjeta guardada" : "¡Tu tarjeta de sellos ya está activa!") : "Guardado. La tarjeta queda en pausa");
    load();
  }
  const ponerHito = (i: number, h: Partial<Hito>) => setP({ ...p, milestones: p.milestones.map((x, k) => (k === i ? { ...x, ...h } : x)) });
  function sumarHito() {
    const usados = new Set(p.milestones.map((h) => h.at));
    const mitad = Math.max(1, Math.round(p.visits_required / 2));
    const at = [mitad, ...Array.from({ length: p.visits_required - 1 }, (_, i) => i + 1)].find((n) => !usados.has(n)) ?? 1;
    setP({ ...p, milestones: [...p.milestones, { at, reward: "" }] });
  }
  const sellosDemo = demo === "llena" ? p.visits_required : demo === "vacia" ? 0 : Math.max(1, Math.round(p.visits_required * 0.6));

  return (
    <div className="space-y-5 max-w-[1040px]">
      <div className="lg:hidden -mb-2"><Volver href="/panel/mas/">Más</Volver></div>
      <PageHeader eyebrow="Fidelización" title="Tarjeta de sellos" />

      {guardado === undefined ? <Skeleton className="h-[420px] !rounded-[22px]" /> : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5 lg:gap-8 items-start">
          <div className="space-y-5 min-w-0 max-lg:order-2">
            <Card className="px-4">
              <button type="button" role="switch" aria-checked={p.active} onClick={() => (guardado && !cambio ? guardar(!p.active) : setP({ ...p, active: !p.active }))} className="w-full flex items-center gap-4 text-left py-3.5 min-h-14">
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold tracking-[-0.01em]">{p.active ? "Programa activo" : "Programa en pausa"}</span>
                  <span className="block text-[13px] text-tinta-3 mt-0.5">{p.active ? "Cada turno atendido suma un sello solo." : "Los sellos que ya dieron quedan guardados, pero no se suman nuevos."}</span>
                </span>
                <Perilla on={p.active} />
              </button>
            </Card>

            <Card className="divide-y divide-linea">
              <div className="flex items-center justify-between gap-3 pl-4 pr-3 py-3 min-h-[76px]">
                <span className="min-w-0"><span className="block font-semibold tracking-[-0.01em]">Visitas necesarias</span><span className="block text-[13px] text-tinta-3">Cuántos sellos para llevarse el premio</span></span>
                <Stepper label="Visitas necesarias" value={p.visits_required} min={2} max={30} onChange={(n) => setP({ ...p, visits_required: n })} />
              </div>
              <div className="p-4">
                <Field label="Premio al completar la tarjeta" hint="Lo ve tu cliente en su tarjeta. Cortito y concreto.">
                  <Input value={p.reward} onChange={(e) => setP({ ...p, reward: e.target.value })} placeholder="Un corte gratis, 50% en tu próximo color…" maxLength={80} />
                </Field>
              </div>
            </Card>

            <section>
              <h2 className="subtitulo">Premios en el camino <span className="text-tinta-3 font-medium text-[14px]">· opcional</span></h2>
              <p className="text-[13px] text-tinta-3 mt-0.5 mb-3">Un mimo antes del premio final, para que no aflojen.</p>
              <Card className="overflow-hidden">
                {p.milestones.length > 0 && (
                  <ul className="divide-y divide-linea">
                    {p.milestones.map((h, i) => {
                      const mal = h.at >= p.visits_required || p.milestones.some((x, k) => k !== i && x.at === h.at);
                      return (
                        <li key={i} className="p-3 pl-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14px] font-medium flex items-center gap-2"><Gift className="size-4 text-tinta-3" /> En la visita</span>
                            <div className="flex items-center gap-1">
                              <Stepper chico label={`Visita del premio ${i + 1}`} value={h.at} min={1} max={Math.max(1, p.visits_required - 1)} onChange={(n) => ponerHito(i, { at: n })} />
                              <button type="button" aria-label="Quitar este premio" onClick={() => setP({ ...p, milestones: p.milestones.filter((_, k) => k !== i) })} className="size-11 grid place-items-center rounded-[10px] text-tinta-3 hover:text-mal hover:bg-mal-suave transition-colors"><Trash2 className="size-4" /></button>
                            </div>
                          </div>
                          <Input className="!h-11" value={h.reward} onChange={(e) => ponerHito(i, { reward: e.target.value })} placeholder="Un café, 10% de descuento, un producto de regalo…" maxLength={60} aria-label={`Premio de la visita ${h.at}`} />
                          {mal && <p role="alert" className="text-[13px] text-mal">{h.at >= p.visits_required ? "Tiene que ser antes de la última visita." : "Ya hay un premio en esa visita."}</p>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {p.milestones.length < 3 && (
                  <button type="button" onClick={sumarHito} className={cx("w-full flex items-center justify-center gap-2 h-[52px] text-[15px] font-semibold bg-hueso/50 transition-colors hover:bg-hueso", p.milestones.length > 0 && "border-t border-linea")}>
                    <Plus className="size-4" /> Sumar un premio intermedio
                  </button>
                )}
              </Card>
            </section>

            <Button size="lg" variant="acento" className="w-full" loading={saving} disabled={!listo || (!cambio && !!guardado)} onClick={() => guardar(guardado ? undefined : true)}>
              {!guardado ? "Activar mi tarjeta de sellos" : cambio ? "Guardar cambios" : "Todo guardado"}
            </Button>
            {guardado && cambio && guardado.visits_required !== p.visits_required && <p className="text-[13px] text-tinta-3 -mt-2 px-1">Si cambiás las visitas necesarias, vale también para las tarjetas que ya están en curso.</p>}

            {guardado && nums && (
              <section className="pt-2">
                <h2 className="subtitulo mb-3">Cómo viene</h2>
                <Card className="grid grid-cols-3 divide-x divide-linea">
                  {[{ l: "Con sellos", v: nums.tarjetas, d: "clientes" }, { l: "Para canjear", v: nums.listos.length, d: "completas" }, { l: "Canjes", v: nums.canjes, d: "este mes" }].map((x) => (
                    <div key={x.l} className="p-4 min-w-0"><p className="text-[12px] text-tinta-3 truncate">{x.l}</p><p className="num text-[26px] font-semibold tracking-[-0.035em] leading-tight mt-1">{x.v}</p><p className="text-[12px] text-tinta-3 truncate">{x.d}</p></div>
                  ))}
                </Card>
                {nums.listos.length > 0 && (
                  <Card className="divide-y divide-linea overflow-hidden mt-3">
                    {nums.listos.map((x) => (
                      <Link key={x.client_id} href={`/panel/clientes/?id=${x.client_id}`} className="flex items-center gap-3 px-4 min-h-[64px] py-2.5 transition-colors hover:bg-hueso/60">
                        <Avatar name={x.clients?.name ?? "?"} size={40} />
                        <span className="flex-1 min-w-0"><span className="block font-medium truncate">{x.clients?.name ?? "Cliente"}</span><span className="block text-[13px] text-tinta-3 num">{x.stamps} sellos · tiene su premio esperando</span></span>
                        <ChevronRight className="size-5 text-gris" />
                      </Link>
                    ))}
                  </Card>
                )}
              </section>
            )}
          </div>

          <aside className="lg:sticky lg:top-6 max-lg:order-1 space-y-3" aria-label="Así la ve tu cliente">
            <div className="flex items-center justify-between gap-3">
              <p className="eyebrow">Así la ve tu cliente</p>
            </div>
            <TarjetaSellos d={{ negocio: b.name, logo: b.logo_url, color: b.brand_color, rubro: b.rubro, necesarias: p.visits_required, premio: p.reward, hitos, sellos: sellosDemo, cliente: "Martín" }} />
            <Segmented label="Cómo se ve" value={demo} onChange={setDemo} options={[{ value: "vacia", label: "Recién arranca" }, { value: "medio", label: "A mitad" }, { value: "llena", label: "Completa" }]} />
            <p className="text-[13px] text-tinta-3 px-1">Cada cliente recibe el link de su tarjeta al reservar y lo puede guardar en la pantalla de inicio del celu. Usa el color y el logo de <Link href="/panel/sitio/" className="underline underline-offset-4 font-medium text-tinta-2">Mi sitio</Link>.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
