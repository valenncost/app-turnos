"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Search, X } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { useLive } from "@/lib/useLive";
import type { Appointment, Client } from "@/lib/data";
import { money, dayShort, timeOf, waLink, plural } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Avatar, Button, Card, Empty, Icon3D, Input, Money, PageHeader, Skeleton, SkeletonRows, StatusPill, Volver as VolverA, WhatsAppButton } from "@/components/ui";
import { CobrarSheet } from "@/components/sheets";
import { FotosCliente, NotasPrivadas, SellosCliente } from "@/components/ficha-extra";

const VIVO_LISTA = ["clients"] as const;
const VIVO_FICHA = ["clients", "appointments", "payments"] as const;

function Lista() {
  const { business, gestor, proId } = useBusiness();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Client[] | null>(null);
  const [vivo, setVivo] = useState(0);
  useLive(business!.id, VIVO_LISTA, () => setVivo((n) => n + 1));
  useEffect(() => {
    const t = setTimeout(async () => {
      const term = q.trim().replace(/[%,()]/g, "");
      if (!gestor) {
        // el profesional ve solo a quienes atendió (o tiene agendados) él
        const { data } = await supabase.from("appointments").select("clients(*)").eq("business_id", business!.id).eq("professional_id", proId ?? "").not("client_id", "is", null).limit(1000);
        const vistos = new Map<string, Client>();
        for (const f of (data ?? []) as unknown as { clients: Client | null }[]) if (f.clients) vistos.set(f.clients.id, f.clients);
        const b = term.toLowerCase();
        setItems([...vistos.values()].filter((c) => !b || [c.name, c.phone, c.email].some((x) => x?.toLowerCase().includes(b))).sort((a, z) => a.name.localeCompare(z.name)));
        return;
      }
      let qb = supabase.from("clients").select("*").eq("business_id", business!.id).order("name").limit(200);
      if (term) qb = qb.or(`name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`);
      const { data } = await qb;
      setItems((data ?? []) as Client[]);
    }, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [q, business, vivo, gestor, proId]);

  const buscando = q.trim().length > 0;
  return (
    <div className="space-y-5 max-w-[680px]">
      <PageHeader eyebrow="Clientes" title={gestor ? "Tu gente" : "Tus clientes"} />
      <div className="relative">
        <Search className="size-[18px] text-tinta-3 absolute left-4 top-[17px] pointer-events-none" />
        <Input className="px-11" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, celular o mail" aria-label="Buscar clientes" />
        {q && <button type="button" onClick={() => setQ("")} aria-label="Borrar búsqueda" className="absolute right-1 top-1 size-11 grid place-items-center rounded-xl text-tinta-3 hover:text-tinta"><X className="size-[18px]" /></button>}
      </div>
      {items === null ? <SkeletonRows n={5} avatar /> : items.length === 0 ? (
        <Card>
          {buscando
            ? <Empty img={ICONO.lupa} title="No encontramos a nadie" text={`Nada coincide con “${q.trim()}”. Probá con otro nombre o con el celular.`} />
            : <Empty img={ICONO.clientes} title="Acá van a estar tus clientes" text={gestor ? "Se suman solos cuando reservan por tu link o cuando les cargás un turno." : "Aparecen los que atendés vos, apenas tengan un turno con vos."} />}
        </Card>
      ) : (
        <>
          <p className="text-[13px] text-tinta-3 num !mb-2.5">{buscando ? plural(items.length, "resultado", "resultados") : plural(items.length, "cliente", "clientes")}</p>
          <Card className="divide-y divide-linea animate-aparece">
            {items.map((c) => (
              <Link key={c.id} href={`/panel/clientes/?id=${c.id}`}
                className="flex items-center gap-3 px-4 min-h-[72px] py-3 transition-colors duration-150 hover:bg-hueso/60 active:bg-hueso first:rounded-t-[21px] last:rounded-b-[21px]">
                <Avatar name={c.name} />
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{c.name}</span>
                  <span className="block text-[13px] text-tinta-3 truncate num">{c.phone ?? c.email ?? "Sin datos de contacto"}</span>
                </span>
                <ChevronRight className="size-5 text-gris" />
              </Link>
            ))}
          </Card>
        </>
      )}
    </div>
  );
}

const Volver = () => <VolverA href="/panel/clientes/">Clientes</VolverA>;

function Ficha({ id }: { id: string }) {
  const { business } = useBusiness();
  const [c, setC] = useState<Client | null | undefined>(undefined);
  const [turnos, setTurnos] = useState<Appointment[]>([]);
  const [deuda, setDeuda] = useState(0);
  const [notas, setNotas] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [saldar, setSaldar] = useState(false);
  const [vivo, setVivo] = useState(0);
  const privadas = business!.private_notes ?? business!.rubro === "psicologia";

  const load = useCallback(async () => {
    const [{ data: cl }, { data: ts }, { data: d }] = await Promise.all([
      supabase.from("clients").select("*").eq("id", id).maybeSingle(),
      supabase.from("appointments").select("*").eq("client_id", id).order("starts_at", { ascending: false }).limit(50),
      supabase.rpc("client_debt", { c: id }),
    ]);
    setC((cl as Client) ?? null); setNotas((cl as Client)?.notes ?? ""); setTurnos((ts ?? []) as Appointment[]); setDeuda(Number(d ?? 0));
  }, [id]);
  useEffect(() => { load(); }, [load]);
  // en vivo: no pisa las notas si las está escribiendo
  const escribiendo = c != null && notas !== (c.notes ?? "");
  useLive(business!.id, VIVO_FICHA, () => { if (!escribiendo) { load(); setVivo((n) => n + 1); } });

  if (c === undefined) return (
    <div className="space-y-5 max-w-[680px]" aria-busy="true">
      <Volver />
      <div className="flex items-center gap-4"><Skeleton className="size-16 !rounded-full" /><div className="space-y-2 flex-1"><Skeleton className="h-7 w-48" /><Skeleton className="h-4 w-32" /></div></div>
      <div className="grid grid-cols-3 gap-3"><Skeleton className="h-[84px] !rounded-[20px]" /><Skeleton className="h-[84px] !rounded-[20px]" /><Skeleton className="h-[84px] !rounded-[20px]" /></div>
      <SkeletonRows n={3} />
    </div>
  );
  if (c === null) return (
    <div className="max-w-[680px]"><Volver /><Card className="mt-4"><Empty img={ICONO.lupa} title="No encontramos este cliente" text="Puede que lo hayan borrado o que el link esté mal." /></Card></div>
  );

  const completados = turnos.filter((t) => t.status === "completado");
  const gastado = completados.reduce((s, t) => s + Number(t.price), 0);
  const wa = waLink(c.phone);
  const cambio = notas !== (c.notes ?? "");

  async function guardarNotas() {
    setGuardando(true);
    const { error } = await supabase.from("clients").update({ notes: notas.trim() || null }).eq("id", id);
    setGuardando(false);
    if (error) return toast.error(errorMsg(error));
    setC({ ...c!, notes: notas.trim() || null }); setNotas(notas.trim());
    toast.success("Notas guardadas");
  }

  return (
    <div className="space-y-5 max-w-[680px]">
      <Volver />
      <header className="flex items-center gap-4">
        <Avatar name={c.name} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="titulo text-[26px] truncate">{c.name}</h1>
          <p className="text-tinta-3 text-[14px] mt-0.5 truncate num">{[c.phone, c.email].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p>
        </div>
        {wa && <WhatsAppButton href={wa} soloIcono />}
      </header>

      {deuda > 0 && (
        <div className="rounded-[var(--radius-card)] p-4 border border-alerta/25 bg-alerta-suave flex items-center gap-3 animate-sube">
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-alerta">Te debe</p>
            <Money value={deuda} className="block text-[30px] text-alerta mt-1" />
            {business!.block_if_debt && <p className="text-[13px] text-alerta mt-1.5">No puede reservar online hasta que lo salde.</p>}
          </div>
          <Button onClick={() => setSaldar(true)}>Saldar</Button>
        </div>
      )}

      <dl className="grid grid-cols-3 gap-3">
        {[
          { icon: ICONO.check, l: "Visitas", v: String(completados.length) },
          { icon: ICONO.plata, l: "Gastó", v: money(gastado) },
          { icon: ICONO.mes, l: "Última vez", v: completados[0] ? dayShort(completados[0].starts_at) : "–" },
        ].map((x) => (
          <Card key={x.l} className="p-3.5">
            <Icon3D src={x.icon} size={26} className="!drop-shadow-none" />
            <dt className="text-[12px] text-tinta-3 mt-2.5">{x.l}</dt>
            <dd className="num text-[19px] font-semibold tracking-[-0.03em] truncate">{x.v}</dd>
          </Card>
        ))}
      </dl>

      <section>
        <label htmlFor="notas" className="subtitulo block mb-1">Notas</label>
        <p className="text-[13px] text-tinta-3 mb-2.5">Preferencias, alergias, lo que se hizo la última vez. {privadas ? "Las ve todo tu equipo; el cliente, no." : "Solo las ve tu equipo."}</p>
        <textarea id="notas" value={notas} onChange={(e) => setNotas(e.target.value)} rows={3} placeholder="Ej.: fade bajo, no le gusta la navaja"
          className="w-full rounded-[var(--radius-control)] bg-tarjeta border border-linea p-4 outline-none transition-[border-color,box-shadow] duration-150 hover:border-gris focus:border-tinta focus:shadow-[0_0_0_3px_rgba(18,18,18,0.08)] resize-y min-h-24" />
        {cambio && <Button size="sm" className="mt-2 animate-aparece" loading={guardando} onClick={guardarNotas}>Guardar notas</Button>}
      </section>

      {privadas && <NotasPrivadas clientId={id} />}

      <SellosCliente clientId={id} nombre={c.name} telefono={c.phone} version={vivo} />

      <FotosCliente clientId={id} turnos={turnos} />

      <section>
        <h2 className="subtitulo mb-3">Historial</h2>
        {turnos.length === 0 ? <Card><Empty img={ICONO.calendario} title="Todavía no vino" text="Sus turnos van a aparecer acá." /></Card> : (
          <Card className="divide-y divide-linea">
            {turnos.map((t) => (
              <div key={t.id} className="flex items-center gap-3 px-4 min-h-[68px] py-3">
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{t.service_name}</span>
                  <span className="block text-[13px] text-tinta-3 num">{dayShort(t.starts_at)} · {timeOf(t.starts_at)} · {money(t.price)}</span>
                </span>
                <StatusPill status={t.status} />
              </div>
            ))}
          </Card>
        )}
      </section>
      <CobrarSheet open={saldar} onClose={() => setSaldar(false)} businessId={business!.id} clientId={id} suggested={deuda} title="Saldar deuda" onSaved={load} />
    </div>
  );
}

function Router() {
  const id = useSearchParams().get("id");
  return id ? <Ficha id={id} key={id} /> : <Lista />;
}

export default function Page() {
  return <Suspense><Router /></Suspense>;
}
