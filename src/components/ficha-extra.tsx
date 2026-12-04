"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Gift, ImagePlus, LockKeyhole, Minus, Pencil, Plus, QrCode, Trash2, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import type { Appointment, Tarjeta } from "@/lib/data";
import { dayShort, localDate, timeOf, toISO, waLink } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { prepararFoto, type Foto } from "@/lib/sitio";
import { Aviso, Button, Card, Field, Icon3D, Img, Select, Sheet, Skeleton, Textarea, WhatsAppButton, btnBase, btnSize, cx } from "./ui";
import { QR, TarjetaSellos, estadoTarjeta } from "./sellos";

/* ====================== Tarjeta de sellos del cliente ====================== */
export function SellosCliente({ clientId, nombre, telefono, version }: { clientId: string; nombre: string; telefono: string | null; version?: number }) {
  const { business, gestor } = useBusiness();
  const b = business!;
  const [t, setT] = useState<Tarjeta | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [compartir, setCompartir] = useState(false);
  const [canje, setCanje] = useState<{ at: number | null; premio: string } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("loyalty_card", { p_client: clientId });
    setT(error ? null : ((data as Tarjeta | null) ?? null));
  }, [clientId]);
  useEffect(() => { load(); }, [load, version]);

  if (t === undefined) return <Skeleton className="h-[120px] !rounded-[22px]" />;
  if (t === null) {
    return gestor ? (
      <Link href="/panel/fidelizacion/" className="flex items-center gap-3 bg-tarjeta border border-dashed border-gris/70 rounded-[var(--radius-card)] p-4 min-h-[68px] transition-colors hover:border-tinta">
        <Icon3D src={ICONO.regalo} size={34} className="!drop-shadow-none shrink-0" />
        <span className="flex-1 min-w-0"><span className="block font-semibold tracking-[-0.01em]">Armá tu tarjeta de sellos</span><span className="block text-[13px] text-tinta-3">Un sello por visita y un premio al completarla.</span></span>
      </Link>
    ) : null;
  }

  const p = t.program;
  const e = estadoTarjeta({ necesarias: p.visits_required, premio: p.reward, hitos: p.milestones ?? [], sellos: t.stamps, canjeados: t.redeemed });
  const link = typeof window !== "undefined" ? `${window.location.origin}/tarjeta/${t.token}` : "";
  const mensaje = `Hola ${nombre.split(" ")[0]}! Esta es tu tarjeta de sellos de ${b.name}: ${link}`;

  async function sello(delta: number) {
    setBusy(delta > 0 ? "mas" : "menos");
    const { error } = await supabase.rpc("loyalty_stamp", { p_client: clientId, p_delta: delta });
    setBusy(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(delta > 0 ? "Sello sumado" : "Sello quitado"); load();
  }
  async function canjear() {
    if (!canje) return;
    setBusy("canje");
    const { error } = await supabase.rpc("loyalty_redeem", { p_client: clientId, p_at: canje.at });
    setBusy(null);
    if (error) return toast.error(errorMsg(error));
    toast.success(`Premio canjeado: ${canje.premio}`); setCanje(null); load();
  }
  async function copiar() {
    try { await navigator.clipboard.writeText(link); toast.success("Link copiado"); } catch { toast.error("No se pudo copiar. Mantené apretado el link para copiarlo"); }
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-3 min-h-11">
        <h2 className="subtitulo">Tarjeta de sellos{!p.active && <span className="text-tinta-3 font-medium"> · en pausa</span>}</h2>
        <Button variant="fantasma" size="sm" className="-mr-2" onClick={() => setCompartir(true)}><QrCode className="size-4" /> Pasársela</Button>
      </div>
      <TarjetaSellos chica d={{ negocio: b.name, logo: b.logo_url, color: b.brand_color, rubro: b.rubro, necesarias: p.visits_required, premio: p.reward, hitos: p.milestones ?? [], sellos: t.stamps, canjeados: t.redeemed, cliente: nombre.split(" ")[0] }} />
      <div className="flex flex-wrap gap-2 mt-3">
        {e.listo && <Button variant="acento" className="flex-1 min-w-[180px]" onClick={() => setCanje({ at: null, premio: e.premio })}><Trophy className="size-4" /> Canjear premio</Button>}
        {e.pendiente && <Button variant={e.listo ? "secundario" : "primario"} className="flex-1 min-w-[180px]" onClick={() => setCanje({ at: e.pendiente!.at, premio: e.pendiente!.reward })}><Gift className="size-4" /> <span className="truncate">Canjear: {e.pendiente.reward}</span></Button>}
        <Button variant="secundario" loading={busy === "mas"} onClick={() => sello(1)}><Plus className="size-4" /> Sello</Button>
        <Button variant="secundario" className="!px-0 w-12" aria-label="Quitar un sello" title="Quitar un sello" loading={busy === "menos"} disabled={t.stamps === 0} onClick={() => sello(-1)}><Minus className="size-4" /></Button>
      </div>
      <p className="text-[13px] text-tinta-3 mt-2.5 px-1 num">
        {p.active ? "El sello se suma solo cuando marcás un turno como atendido." : "El programa está en pausa: no se suman sellos solos."}
        {t.rounds > 0 ? ` Ya completó ${t.rounds === 1 ? "una tarjeta" : `${t.rounds} tarjetas`}.` : ""}
      </p>

      <Sheet open={compartir} onClose={() => setCompartir(false)} title={`Tarjeta de ${nombre.split(" ")[0]}`}
        footer={<div className="grid grid-cols-2 gap-2">
          <Button variant="secundario" onClick={copiar}><Copy className="size-4" /> Copiar link</Button>
          {waLink(telefono, mensaje) ? <WhatsAppButton href={waLink(telefono, mensaje)!}>Mandársela</WhatsAppButton>
            : <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noreferrer" className={cx(btnBase, btnSize.md, "bg-whatsapp text-white hover:bg-whatsapp-2")}>WhatsApp</a>}
        </div>}>
        <div className="bg-white border border-linea rounded-[var(--radius-card)] p-5 flex flex-col items-center text-[#121212]">
          <QR texto={link} size={208} className="size-[208px]" />
          <p className="text-[13px] text-[#6b6b66] mt-4 text-center">Que la escanee con la cámara y la guarde en su celu</p>
        </div>
        <p className="text-[13px] text-tinta-3 mt-3 break-all">{link.replace(/^https?:\/\//, "")}</p>
      </Sheet>

      <Sheet open={!!canje} onClose={() => setCanje(null)} title="Canjear premio"
        footer={<Button size="lg" variant="acento" className="w-full" loading={busy === "canje"} onClick={canjear}><Check className="size-[18px]" /> Entregué el premio</Button>}>
        <div className="text-center py-4">
          <Icon3D src={canje?.at === null ? ICONO.trofeo : ICONO.regalo} size={84} className="mx-auto animate-pop" />
          <p className="text-[22px] font-semibold tracking-[-0.03em] mt-4 text-balance">{canje?.premio}</p>
          <p className="text-[14px] text-tinta-3 mt-1.5 max-w-[300px] mx-auto">{canje?.at === null ? `Se le descuentan ${p.visits_required} sellos y la tarjeta arranca de nuevo.` : `Es el premio de la visita ${canje?.at}. Los sellos no se tocan.`}</p>
        </div>
      </Sheet>
    </section>
  );
}

/* ====================== Fotos antes / después ====================== */
type FotoCliente = { id: string; appointment_id: string | null; kind: "antes" | "despues"; path: string; taken_on: string };
const BUCKET_FICHAS = "fichas";

export function FotosCliente({ clientId, turnos }: { clientId: string; turnos: Appointment[] }) {
  const { business } = useBusiness();
  const b = business!;
  const [fotos, setFotos] = useState<FotoCliente[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [sumar, setSumar] = useState(false);
  const [ver, setVer] = useState<FotoCliente | null>(null);
  const [borrando, setBorrando] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("client_photos").select("id,appointment_id,kind,path,taken_on").eq("client_id", clientId).order("taken_on", { ascending: false }).order("created_at");
    const lista = error ? [] : ((data ?? []) as FotoCliente[]);
    setFotos(lista);
    if (lista.length) {
      const { data: firmadas } = await supabase.storage.from(BUCKET_FICHAS).createSignedUrls(lista.map((f) => f.path), 3600);
      setUrls(Object.fromEntries((firmadas ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl]] : []))));
    }
  }, [clientId]);
  useEffect(() => { load(); }, [load]);

  async function borrar(f: FotoCliente) {
    setBorrando(true);
    const { error } = await supabase.from("client_photos").delete().eq("id", f.id);
    if (!error) await supabase.storage.from(BUCKET_FICHAS).remove([f.path]);
    setBorrando(false);
    if (error) return toast.error(errorMsg(error));
    toast.success("Foto borrada"); setVer(null); load();
  }

  // una visita = un turno (o una fecha suelta)
  const visitas = [...new Map((fotos ?? []).map((f) => [f.appointment_id ?? f.taken_on, f])).keys()].map((k) => {
    const mias = (fotos ?? []).filter((f) => (f.appointment_id ?? f.taken_on) === k);
    const turno = turnos.find((t) => t.id === mias[0].appointment_id);
    return { k, dia: mias[0].taken_on, servicio: turno?.service_name ?? null, antes: mias.filter((f) => f.kind === "antes"), despues: mias.filter((f) => f.kind === "despues") };
  });
  const mini = (f: FotoCliente) => (
    <button key={f.id} type="button" onClick={() => setVer(f)} aria-label={`Ver la foto de ${f.kind === "antes" ? "antes" : "después"}`} className="relative aspect-[4/5] w-full rounded-[14px] overflow-hidden bg-hueso-2 transition-transform duration-150 active:scale-[0.97]">
      {urls[f.path] ? <Img src={urls[f.path]} loading="lazy" className="absolute inset-0 size-full object-cover" /> : <Skeleton className="absolute inset-0 !rounded-none" />}
    </button>
  );

  return (
    <section>
      <div className="flex items-center justify-between mb-3 min-h-11">
        <h2 className="subtitulo">Antes y después</h2>
        <Button variant="secundario" size="sm" onClick={() => setSumar(true)}><ImagePlus className="size-4" /> Sumar fotos</Button>
      </div>
      {fotos === null ? <Skeleton className="h-[140px] !rounded-[22px]" /> : visitas.length === 0 ? (
        <button type="button" onClick={() => setSumar(true)} className="w-full flex items-center gap-3 bg-tarjeta border border-dashed border-gris/70 rounded-[var(--radius-card)] p-4 min-h-[76px] text-left transition-colors hover:border-tinta">
          <Icon3D src={ICONO.camara} size={36} className="!drop-shadow-none shrink-0" />
          <span className="flex-1 min-w-0"><span className="block font-semibold tracking-[-0.01em]">Guardá cómo llegó y cómo se fue</span><span className="block text-[13px] text-tinta-3">Las fotos quedan en su ficha, por visita. Solo las ve tu equipo.</span></span>
        </button>
      ) : (
        <div className="space-y-3">
          {visitas.map((v) => (
            <Card key={v.k} className="p-3.5">
              <p className="text-[13px] text-tinta-3 mb-2.5 px-0.5 num"><span className="font-semibold text-tinta">{dayShort(toISO(v.dia, "12:00"))}</span>{v.servicio ? ` · ${v.servicio}` : ""}</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["antes", "despues"] as const).map((k) => {
                  const lista = k === "antes" ? v.antes : v.despues;
                  return (
                    <div key={k}>
                      <p className="eyebrow mb-1.5 px-0.5">{k === "antes" ? "Antes" : "Después"}</p>
                      {lista.length === 0 ? <div className="aspect-[4/5] rounded-[14px] border border-dashed border-linea grid place-items-center text-[12.5px] text-tinta-3">Sin foto</div>
                        : lista.length === 1 ? mini(lista[0]) : <div className="grid grid-cols-2 gap-1.5">{lista.slice(0, 4).map(mini)}</div>}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      <SumarFotos open={sumar} onClose={() => setSumar(false)} businessId={b.id} clientId={clientId} turnos={turnos} onSaved={load} />

      {ver && (
        <div role="dialog" aria-modal="true" aria-label="Foto" className="fixed inset-0 z-[60] bg-black/95 text-white flex flex-col animate-aparece">
          <div className="flex items-center justify-between gap-2 p-3">
            <p className="text-[14px] font-medium pl-2 num">{ver.kind === "antes" ? "Antes" : "Después"} · {dayShort(toISO(ver.taken_on, "12:00"))}</p>
            <div className="flex gap-1">
              <button type="button" onClick={() => borrar(ver)} disabled={borrando} className="h-11 px-3 rounded-[12px] text-[14px] font-medium inline-flex items-center gap-1.5 hover:bg-white/10 disabled:opacity-50"><Trash2 className="size-4" /> Borrar</button>
              <button type="button" onClick={() => setVer(null)} aria-label="Cerrar" className="size-11 grid place-items-center rounded-[12px] hover:bg-white/10"><X className="size-5" /></button>
            </div>
          </div>
          <button type="button" className="flex-1 min-h-0 grid place-items-center p-3 cursor-zoom-out" onClick={() => setVer(null)} aria-label="Cerrar la foto">
            {urls[ver.path] && <Img src={urls[ver.path]} className="max-w-full max-h-full object-contain rounded-[12px]" />}
          </button>
        </div>
      )}
    </section>
  );
}

function SumarFotos({ open, onClose, businessId, clientId, turnos, onSaved }: { open: boolean; onClose: () => void; businessId: string; clientId: string; turnos: Appointment[]; onSaved: () => void }) {
  const visitas = turnos.filter((t) => t.status === "completado" || t.status === "confirmado").slice(0, 12);
  const [visita, setVisita] = useState("");
  const [antes, setAntes] = useState<Foto | null>(null);
  const [despues, setDespues] = useState<Foto | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setAntes(null); setDespues(null);
    setVisita(visitas.find((t) => t.status === "completado")?.id ?? visitas[0]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function guardar() {
    setSaving(true);
    try {
      const turno = visitas.find((t) => t.id === visita);
      const dia = turno ? localDate(new Date(turno.starts_at)) : localDate();
      for (const [kind, foto] of [["antes", antes], ["despues", despues]] as const) {
        if (!foto?.blob) continue;
        const ext = foto.blob.type === "image/webp" ? "webp" : "jpg";
        const path = `${businessId}/clientes/${clientId}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}-${kind}.${ext}`;
        const up = await supabase.storage.from(BUCKET_FICHAS).upload(path, foto.blob, { contentType: foto.blob.type, cacheControl: "3600" });
        if (up.error) throw up.error;
        const ins = await supabase.from("client_photos").insert({ business_id: businessId, client_id: clientId, appointment_id: turno?.id ?? null, kind, path, taken_on: dia });
        if (ins.error) throw ins.error;
      }
      toast.success("Fotos guardadas en la ficha"); onSaved(); onClose();
    } catch (e) { toast.error(errorMsg(e)); } finally { setSaving(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Antes y después"
      footer={<Button size="lg" className="w-full" loading={saving} disabled={!antes && !despues} onClick={guardar}>Guardar en la ficha</Button>}>
      <div className="space-y-5">
        <Field label="¿De qué visita?">
          <Select value={visita} onChange={(e) => setVisita(e.target.value)}>
            {visitas.map((t) => <option key={t.id} value={t.id}>{dayShort(t.starts_at)} · {timeOf(t.starts_at)} · {t.service_name}</option>)}
            <option value="">Hoy, sin turno</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Tile titulo="Antes" foto={antes} onChange={setAntes} />
          <Tile titulo="Después" foto={despues} onChange={setDespues} />
        </div>
        <Aviso>Las fotos son privadas: no aparecen en tu web y solo las ve tu equipo desde esta ficha.</Aviso>
      </div>
    </Sheet>
  );
}

function Tile({ titulo, foto, onChange }: { titulo: string; foto: Foto | null; onChange: (f: Foto | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCargando(true);
    try { onChange(await prepararFoto(file, "clientes")); } catch (err) { toast.error(errorMsg(err)); } finally { setCargando(false); }
  }
  return (
    <div>
      <p className="eyebrow mb-1.5 px-0.5">{titulo}</p>
      <div className="relative aspect-[4/5] rounded-[18px] overflow-hidden bg-hueso-2">
        <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={elegir} />
        {foto ? (
          <>
            <Img src={foto.url} className="absolute inset-0 size-full object-cover" />
            <button type="button" onClick={() => onChange(null)} aria-label={`Quitar la foto de ${titulo.toLowerCase()}`} className="absolute top-1.5 right-1.5 size-11 grid place-items-center rounded-[12px] bg-black/70 text-white"><X className="size-[18px]" /></button>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} aria-busy={cargando} aria-label={`Subir la foto de ${titulo.toLowerCase()}`}
            className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-[18px] border-[1.5px] border-dashed border-gris/70 text-tinta-3 text-[13px] font-medium transition-colors hover:border-tinta hover:text-tinta">
            {cargando ? <span className="size-5 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <ImagePlus className="size-6" />}
            {cargando ? "Preparando…" : "Sacar o elegir"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ====================== Notas privadas (solo quien las escribe) ====================== */
type Nota = { id: string; body: string; created_at: string; updated_at: string };

export function NotasPrivadas({ clientId }: { clientId: string }) {
  const { business } = useBusiness();
  const [notas, setNotas] = useState<Nota[] | null>(null);
  const [texto, setTexto] = useState("");
  const [editando, setEditando] = useState<Nota | null>(null);
  const [saving, setSaving] = useState(false);
  const caja = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("client_notes").select("id,body,created_at,updated_at").eq("client_id", clientId).order("created_at", { ascending: false });
    setNotas(error ? [] : ((data ?? []) as Nota[]));
  }, [clientId]);
  useEffect(() => { load(); }, [load]);

  async function guardar() {
    const body = texto.trim();
    if (!body) return;
    setSaving(true);
    const { error } = editando
      ? await supabase.from("client_notes").update({ body, updated_at: new Date().toISOString() }).eq("id", editando.id)
      : await supabase.from("client_notes").insert({ business_id: business!.id, client_id: clientId, body });
    setSaving(false);
    if (error) return toast.error(errorMsg(error));
    toast.success(editando ? "Nota actualizada" : "Nota guardada"); setTexto(""); setEditando(null); load();
  }
  async function borrar(n: Nota) {
    const { error } = await supabase.from("client_notes").delete().eq("id", n.id);
    if (error) return toast.error(errorMsg(error));
    toast.success("Nota borrada"); if (editando?.id === n.id) { setEditando(null); setTexto(""); } load();
  }

  return (
    <section>
      <h2 className="subtitulo flex items-center gap-2"><LockKeyhole className="size-[17px]" strokeWidth={2.2} /> Notas privadas</h2>
      <p className="text-[13px] text-tinta-3 mt-1 mb-3">Solo las leés vos. Ni el dueño ni el resto del equipo pueden verlas.</p>
      <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)] p-3 focus-within:border-tinta transition-colors">
        <Textarea ref={caja} rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={8000} aria-label="Nota privada"
          placeholder="Lo que trabajaron hoy, cómo llegó, qué queda para la próxima…" className="!border-0 !shadow-none !px-1.5 !py-1 !bg-transparent min-h-[88px] !resize-y" />
        <div className="flex items-center justify-between gap-2 mt-1">
          <p className="text-[12px] text-tinta-3 pl-1.5">{editando ? `Editando la nota del ${dayShort(editando.created_at)}` : "Queda con la fecha de hoy"}</p>
          <div className="flex gap-1.5">
            {editando && <Button variant="fantasma" size="sm" onClick={() => { setEditando(null); setTexto(""); }}>Cancelar</Button>}
            <Button size="sm" loading={saving} disabled={!texto.trim()} onClick={guardar}>{editando ? "Guardar cambios" : "Guardar nota"}</Button>
          </div>
        </div>
      </div>
      {notas === null ? <Skeleton className="h-16 !rounded-[18px] mt-3" /> : notas.length > 0 && (
        <ul className="mt-3 space-y-2.5">
          {notas.map((n) => (
            <li key={n.id} className="bg-tarjeta border border-linea rounded-[18px] pl-4 pr-1.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12.5px] text-tinta-3 num first-letter:uppercase">{dayShort(n.created_at)} · {timeOf(n.created_at)}{n.updated_at > n.created_at ? " · editada" : ""}</p>
                <div className="flex">
                  <button type="button" aria-label="Editar la nota" onClick={() => { setEditando(n); setTexto(n.body); caja.current?.focus(); }} className="size-11 grid place-items-center rounded-[10px] text-tinta-3 hover:text-tinta hover:bg-hueso-2 transition-colors"><Pencil className="size-4" /></button>
                  <button type="button" aria-label="Borrar la nota" onClick={() => borrar(n)} className="size-11 grid place-items-center rounded-[10px] text-tinta-3 hover:text-mal hover:bg-mal-suave transition-colors"><Trash2 className="size-4" /></button>
                </div>
              </div>
              <p className="text-[15px] leading-relaxed whitespace-pre-wrap pr-2.5 pb-1.5">{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
