"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import type { Appointment, Client } from "@/lib/data";
import { money, dayLong, timeOf } from "@/lib/format";
import { Button, Card, Empty, Field, Input, StatusPill } from "@/components/ui";
import { CobrarSheet } from "@/components/sheets";

function Lista() {
  const { business } = useBusiness();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Client[]>([]);
  useEffect(() => {
    const t = setTimeout(async () => {
      let qb = supabase.from("clients").select("*").eq("business_id", business!.id).order("name").limit(200);
      if (q.trim()) qb = qb.or(`name.ilike.%${q.trim()}%,phone.ilike.%${q.trim()}%,email.ilike.%${q.trim()}%`);
      const { data } = await qb;
      setItems((data ?? []) as Client[]);
    }, 200);
    return () => clearTimeout(t);
  }, [q, business]);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[13px] text-gris">Clientes</p>
        <h1 className="text-[26px] font-semibold tracking-tight">Tu base</h1>
      </header>
      <div className="relative">
        <Search className="size-4 text-gris absolute left-4 top-4" />
        <Input className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, teléfono o mail" />
      </div>
      {items.length === 0 ? (
        <Card><Empty icon={<Users className="size-5" />} title="Sin clientes todavía" text="Se suman solos cuando reservan por tu link." /></Card>
      ) : (
        <Card className="divide-y divide-linea">
          {items.map((c) => (
            <Link key={c.id} href={`/panel/clientes/?id=${c.id}`} className="flex items-center gap-3 p-4">
              <span className="size-10 rounded-full bg-hueso grid place-items-center font-semibold text-tinta-2">{c.name[0]?.toUpperCase()}</span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium truncate">{c.name}</span>
                <span className="block text-[13px] text-gris truncate">{c.phone ?? c.email ?? "Sin contacto"}</span>
              </span>
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}

function Ficha({ id }: { id: string }) {
  const router = useRouter();
  const { business } = useBusiness();
  const [c, setC] = useState<Client | null>(null);
  const [turnos, setTurnos] = useState<Appointment[]>([]);
  const [deuda, setDeuda] = useState(0);
  const [notas, setNotas] = useState("");
  const [saldar, setSaldar] = useState(false);

  const load = useCallback(async () => {
    const [{ data: cl }, { data: ts }, { data: d }] = await Promise.all([
      supabase.from("clients").select("*").eq("id", id).single(),
      supabase.from("appointments").select("*").eq("client_id", id).order("starts_at", { ascending: false }).limit(50),
      supabase.rpc("client_debt", { c: id }),
    ]);
    setC(cl as Client); setNotas((cl as Client)?.notes ?? ""); setTurnos((ts ?? []) as Appointment[]); setDeuda(Number(d ?? 0));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (!c) return null;
  const completados = turnos.filter((t) => t.status === "completado");
  const gastado = completados.reduce((s, t) => s + Number(t.price), 0);

  async function guardarNotas() {
    const { error } = await supabase.from("clients").update({ notes: notas.trim() || null }).eq("id", id);
    if (error) return toast.error(errorMsg(error));
    toast.success("Notas guardadas");
  }

  return (
    <div className="space-y-5">
      <button onClick={() => router.push("/panel/clientes/")} className="flex items-center gap-1 text-[14px] text-tinta-2"><ArrowLeft className="size-4" /> Clientes</button>
      <header>
        <h1 className="text-[28px] font-semibold tracking-tight">{c.name}</h1>
        <p className="text-tinta-2">{[c.phone, c.email].filter(Boolean).join(" · ") || "Sin contacto"}</p>
      </header>

      {deuda > 0 && (
        <Card className="p-4 border-alerta/30 bg-alerta-suave flex items-center gap-3">
          <div className="flex-1">
            <p className="text-[13px] text-alerta">Debe</p>
            <p className="num text-[24px] font-semibold text-alerta">{money(deuda)}</p>
            {business!.block_if_debt && <p className="text-[12px] text-alerta/80">No puede reservar online hasta saldarlo.</p>}
          </div>
          <Button onClick={() => setSaldar(true)}>Saldar deuda</Button>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4"><p className="text-[12px] text-gris">Visitas</p><p className="num text-[22px] font-semibold">{completados.length}</p></Card>
        <Card className="p-4"><p className="text-[12px] text-gris">Gastó en total</p><p className="num text-[22px] font-semibold">{money(gastado)}</p></Card>
      </div>

      <Field label="Notas (preferencias, alergias, lo que se hizo)">
        <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={3}
          className="w-full rounded-xl bg-white border border-linea p-4 outline-none focus:border-tinta" />
      </Field>
      <Button variant="secundario" size="sm" onClick={guardarNotas}>Guardar notas</Button>

      <section>
        <h2 className="text-[16px] font-semibold mb-2">Historial</h2>
        {turnos.length === 0 ? <Card><Empty icon={<Users className="size-5" />} title="Sin turnos todavía" /></Card> : (
          <Card className="divide-y divide-linea">
            {turnos.map((t) => (
              <div key={t.id} className="flex items-center gap-3 p-4">
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{t.service_name}</span>
                  <span className="block text-[13px] text-gris capitalize num">{dayLong(t.starts_at)} · {timeOf(t.starts_at)} · {money(t.price)}</span>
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
  return id ? <Ficha id={id} /> : <Lista />;
}

export default function Page() {
  return <Suspense><Router /></Suspense>;
}
