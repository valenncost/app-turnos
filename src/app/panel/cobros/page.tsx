"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useBusiness } from "@/lib/useBusiness";
import { loadAppointments, loadPayments, type Appointment, type Payment } from "@/lib/data";
import { addDays, dayRange, localDate, money, timeOf, dayShort, plural } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Avatar, Button, Card, Empty, Icon3D, Money, PageHeader, Segmented, SkeletonRows } from "@/components/ui";
import { CobrarSheet } from "@/components/sheets";

const RANGO = { hoy: "hoy", semana: "en 7 días", mes: "en 30 días" };
const METODO: Record<string, string> = { efectivo: "Efectivo", transferencia: "Transferencia", mixto: "Mixto" };

export default function Cobros() {
  const { business } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [rango, setRango] = useState<"hoy" | "semana" | "mes">("hoy");
  const [pagos, setPagos] = useState<Payment[] | null>(null);
  const [pendientes, setPendientes] = useState<Appointment[]>([]);
  const [cobrar, setCobrar] = useState<Appointment | null>(null);
  const [suelto, setSuelto] = useState(false);

  const load = useCallback(async () => {
    const desde = rango === "hoy" ? hoy : rango === "semana" ? addDays(hoy, -6) : addDays(hoy, -29);
    const from = dayRange(desde).from, to = dayRange(hoy).to;
    const [p, t] = await Promise.all([loadPayments(b.id, from, to), loadAppointments(b.id, dayRange(hoy).from, dayRange(hoy).to)]);
    setPagos(p);
    setPendientes(t.filter((x) => (x.status === "confirmado" || x.status === "reservado") && new Date(x.starts_at) <= new Date(Date.now() + 3600000)));
  }, [b.id, hoy, rango]);
  useEffect(() => { load(); }, [load]);

  const lista = pagos ?? [];
  const total = lista.reduce((s, p) => s + Number(p.amount), 0);
  const efectivo = lista.reduce((s, p) => s + Number(p.cash_amount), 0);
  const transf = lista.reduce((s, p) => s + Number(p.transfer_amount), 0);
  const pctEf = total > 0 ? Math.round((efectivo / total) * 100) : 0;

  return (
    <div className="space-y-5 max-w-[680px]">
      <PageHeader eyebrow="Cobros" title="Tu caja">
        <Button onClick={() => setSuelto(true)}><Plus className="size-4" /> Cobro</Button>
      </PageHeader>

      <Segmented label="Período" value={rango} onChange={setRango}
        options={[{ value: "hoy", label: "Hoy" }, { value: "semana", label: "7 días" }, { value: "mes", label: "30 días" }]} />

      <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden" aria-label="Total cobrado">
        <Icon3D src={ICONO.bolsa} size={80} className="absolute -top-1 right-1 rotate-6 animate-flota" />
        <p className="text-[13px] text-white/60">Cobrado {RANGO[rango]}</p>
        <Money value={total} className="block text-[48px] mt-2" />
        <p className="text-[13px] text-white/60 mt-2 num">{pagos === null ? " " : plural(lista.length, "cobro", "cobros")}</p>
        <div className="mt-5 h-1.5 rounded-full bg-white/15 overflow-hidden flex" aria-hidden>
          <div className="h-full bg-acento rounded-full transition-[width] duration-700 ease-[var(--ease-salida)]" style={{ width: `${pctEf}%` }} />
        </div>
        <dl className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <dt className="text-[12px] text-white/60 flex items-center gap-1.5"><span className="size-2 rounded-full bg-acento" />Efectivo</dt>
            <dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(efectivo)}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-white/60 flex items-center gap-1.5"><span className="size-2 rounded-full bg-white/30" />Transferencia</dt>
            <dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(transf)}</dd>
          </div>
        </dl>
      </section>

      {pendientes.length > 0 && (
        <section>
          <h2 className="subtitulo mb-3 flex items-center gap-2"><Icon3D src={ICONO.campana} size={22} className="!drop-shadow-none" /> Turnos para cobrar</h2>
          <Card className="divide-y divide-linea">
            {pendientes.map((t) => (
              <div key={t.id} className="flex items-center gap-3 px-4 min-h-[76px] py-3">
                <span className="num font-semibold text-[17px] tracking-[-0.02em] w-12 shrink-0">{timeOf(t.starts_at)}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{t.clients?.name ?? "Cliente ocasional"}</span>
                  <span className="block text-[13px] text-tinta-3 truncate num">{t.service_name} · {money(t.price)}</span>
                </span>
                <Button size="sm" variant="acento" onClick={() => setCobrar(t)}>Cobrar</Button>
              </div>
            ))}
          </Card>
        </section>
      )}

      <section>
        <h2 className="subtitulo mb-3">Movimientos</h2>
        {pagos === null ? <SkeletonRows n={3} avatar /> : lista.length === 0 ? (
          <Card>
            <Empty img={ICONO.recibo} title={rango === "hoy" ? "Hoy todavía no cobraste nada" : "No hay cobros en este período"} text="Cuando cobres un turno o registres un cobro suelto, aparece acá." />
          </Card>
        ) : (
          <Card className="divide-y divide-linea animate-aparece">
            {lista.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 min-h-[72px] py-3">
                {p.clients?.name ? <Avatar name={p.clients.name} size={40} />
                  : <span className="size-10 rounded-full bg-hueso grid place-items-center shrink-0"><Icon3D src={ICONO.billete} size={24} className="!drop-shadow-none" /></span>}
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{p.clients?.name ?? p.concept ?? "Cobro"}</span>
                  <span className="block text-[13px] text-tinta-3 truncate">{p.clients?.name && p.concept ? `${p.concept} · ` : ""}{METODO[p.method] ?? p.method}</span>
                </span>
                <span className="text-right shrink-0">
                  <span className="num block font-semibold text-[16px] tracking-[-0.02em] text-ok">+{money(p.amount)}</span>
                  <span className="num block text-[12px] text-tinta-3">{rango === "hoy" ? timeOf(p.created_at) : `${dayShort(p.created_at)} · ${timeOf(p.created_at)}`}</span>
                </span>
              </div>
            ))}
          </Card>
        )}
      </section>

      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={b.id} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={load} />
      <CobrarSheet open={suelto} onClose={() => setSuelto(false)} businessId={b.id} suggested={0} title="Cobro suelto" onSaved={load} />
    </div>
  );
}
