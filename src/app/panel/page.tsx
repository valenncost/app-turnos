"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Copy, ExternalLink, Plus, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useBusiness } from "@/lib/useBusiness";
import { loadAppointments, loadCatalog, loadPayments, type Appointment, type Payment, type Professional, type Service } from "@/lib/data";
import { dayRange, localDate, money, timeOf, dayLong } from "@/lib/format";
import { Button, Card, Empty, StatusPill } from "@/components/ui";
import { AppointmentSheet, CobrarSheet, NewAppointmentSheet } from "@/components/sheets";

export default function Inicio() {
  const { business } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [turnos, setTurnos] = useState<Appointment[]>([]);
  const [pagos, setPagos] = useState<Payment[]>([]);
  const [cat, setCat] = useState<{ professionals: Professional[]; services: Service[] }>({ professionals: [], services: [] });
  const [nuevo, setNuevo] = useState(false);
  const [sel, setSel] = useState<Appointment | null>(null);
  const [cobrar, setCobrar] = useState<Appointment | null>(null);

  const load = useCallback(async () => {
    const r = dayRange(hoy);
    const [t, p, c] = await Promise.all([loadAppointments(b.id, r.from, r.to), loadPayments(b.id, r.from, r.to), loadCatalog(b.id)]);
    setTurnos(t); setPagos(p); setCat(c);
  }, [b.id, hoy]);
  useEffect(() => { load(); }, [load]);

  const link = typeof window !== "undefined" ? `${window.location.origin}/r/${b.slug}` : "";
  const cobrado = pagos.reduce((s, p) => s + Number(p.amount), 0);
  const activos = turnos.filter((t) => t.status !== "cancelado" && t.status !== "no_asistio");
  const proximo = activos.find((t) => new Date(t.ends_at) > new Date() && t.status !== "completado");

  async function compartir() {
    if (navigator.share) { try { await navigator.share({ title: b.name, text: `Reservá tu turno en ${b.name}`, url: link }); } catch {} }
    else { await navigator.clipboard.writeText(link); toast.success("Link copiado"); }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[13px] text-gris capitalize">{dayLong(new Date().toISOString())}</p>
        <h1 className="text-[28px] font-semibold tracking-tight">{b.name}</h1>
      </header>

      <Card className="p-5 bg-tinta border-tinta text-white">
        <p className="text-[13px] text-white/60">Cobrado hoy</p>
        <p className="num text-[40px] font-semibold tracking-tight leading-none mt-1">{money(cobrado)}</p>
        <div className="grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-white/10">
          <div><p className="text-[12px] text-white/60">Turnos hoy</p><p className="num text-[20px] font-semibold">{activos.length}</p></div>
          <div><p className="text-[12px] text-white/60">Próximo</p><p className="num text-[20px] font-semibold">{proximo ? timeOf(proximo.starts_at) : "—"}</p></div>
        </div>
      </Card>

      <Card className="p-4">
        <p className="text-[13px] text-gris mb-1">Tu link de reservas</p>
        <p className="font-medium truncate">{link.replace(/^https?:\/\//, "")}</p>
        <div className="flex gap-2 mt-3">
          <Button size="sm" onClick={compartir}><Share2 className="size-4" /> Compartir</Button>
          <Button size="sm" variant="secundario" onClick={async () => { await navigator.clipboard.writeText(link); toast.success("Link copiado"); }}><Copy className="size-4" /> Copiar</Button>
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-9 px-3 items-center rounded-full text-tinta-2 hover:bg-hueso" aria-label="Abrir"><ExternalLink className="size-4" /></a>
        </div>
      </Card>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[18px] font-semibold">Hoy</h2>
          <Button size="sm" variant="secundario" onClick={() => setNuevo(true)}><Plus className="size-4" /> Turno</Button>
        </div>
        {turnos.length === 0 ? (
          <Card><Empty icon={<CalendarDays className="size-5" />} title="Sin turnos por ahora" text="Compartí tu link o cargá un turno a mano." /></Card>
        ) : (
          <Card className="divide-y divide-linea">
            {turnos.map((t) => (
              <button key={t.id} onClick={() => setSel(t)} className="w-full flex items-center gap-4 p-4 text-left">
                <span className="num font-semibold w-12">{timeOf(t.starts_at)}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{t.clients?.name ?? "Ocasional"}</span>
                  <span className="block text-[13px] text-gris truncate">{t.service_name}</span>
                </span>
                <StatusPill status={t.status} />
              </button>
            ))}
          </Card>
        )}
        <Link href="/panel/agenda/" className="block text-center text-[14px] text-tinta-2 mt-3 underline underline-offset-4">Ver la agenda completa</Link>
      </section>

      <NewAppointmentSheet open={nuevo} onClose={() => setNuevo(false)} businessId={b.id} professionals={cat.professionals} services={cat.services} defaultDate={hoy} onSaved={load} />
      <AppointmentSheet appointment={sel} onClose={() => setSel(null)} onCobrar={(a) => { setSel(null); setCobrar(a); }} onSaved={load} />
      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={b.id} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={load} />
    </div>
  );
}
