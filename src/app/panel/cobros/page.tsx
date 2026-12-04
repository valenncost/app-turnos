"use client";
import { useCallback, useEffect, useState } from "react";
import { Receipt, Plus } from "lucide-react";
import { useBusiness } from "@/lib/useBusiness";
import { loadAppointments, loadPayments, type Appointment, type Payment } from "@/lib/data";
import { addDays, dayRange, localDate, money, timeOf, dayLong } from "@/lib/format";
import { Button, Card, Chip, Empty } from "@/components/ui";
import { CobrarSheet } from "@/components/sheets";

export default function Cobros() {
  const { business } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [rango, setRango] = useState<"hoy" | "semana" | "mes">("hoy");
  const [pagos, setPagos] = useState<Payment[]>([]);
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

  const total = pagos.reduce((s, p) => s + Number(p.amount), 0);
  const efectivo = pagos.reduce((s, p) => s + Number(p.cash_amount), 0);
  const transf = pagos.reduce((s, p) => s + Number(p.transfer_amount), 0);

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[13px] text-gris">Cobros</p>
        <h1 className="text-[26px] font-semibold tracking-tight">Caja</h1>
      </header>
      <div className="flex gap-2">
        <Chip active={rango === "hoy"} onClick={() => setRango("hoy")}>Hoy</Chip>
        <Chip active={rango === "semana"} onClick={() => setRango("semana")}>7 días</Chip>
        <Chip active={rango === "mes"} onClick={() => setRango("mes")}>30 días</Chip>
      </div>

      <Card className="p-5 bg-tinta border-tinta text-white">
        <p className="text-[13px] text-white/60">Cobrado {rango === "hoy" ? "hoy" : rango === "semana" ? "en 7 días" : "en 30 días"}</p>
        <p className="num text-[40px] font-semibold tracking-tight leading-none mt-1">{money(total)}</p>
        <div className="grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-white/10">
          <div><p className="text-[12px] text-white/60">Efectivo</p><p className="num text-[18px] font-semibold">{money(efectivo)}</p></div>
          <div><p className="text-[12px] text-white/60">Transferencia</p><p className="num text-[18px] font-semibold">{money(transf)}</p></div>
        </div>
      </Card>

      <Button variant="secundario" className="w-full" onClick={() => setSuelto(true)}><Plus className="size-4" /> Registrar cobro suelto</Button>

      {pendientes.length > 0 && (
        <section>
          <h2 className="text-[16px] font-semibold mb-2">Turnos para cobrar</h2>
          <Card className="divide-y divide-linea">
            {pendientes.map((t) => (
              <div key={t.id} className="flex items-center gap-3 p-4">
                <span className="num font-semibold w-12">{timeOf(t.starts_at)}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{t.clients?.name ?? "Ocasional"}</span>
                  <span className="block text-[13px] text-gris truncate num">{t.service_name} · {money(t.price)}</span>
                </span>
                <Button size="sm" onClick={() => setCobrar(t)}>Cobrar</Button>
              </div>
            ))}
          </Card>
        </section>
      )}

      <section>
        <h2 className="text-[16px] font-semibold mb-2">Movimientos</h2>
        {pagos.length === 0 ? (
          <Card><Empty icon={<Receipt className="size-5" />} title="Todavía no registraste cobros" /></Card>
        ) : (
          <Card className="divide-y divide-linea">
            {pagos.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-4">
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{p.concept ?? "Cobro"}{p.clients?.name ? ` · ${p.clients.name}` : ""}</span>
                  <span className="block text-[13px] text-gris capitalize">
                    {rango === "hoy" ? timeOf(p.created_at) : dayLong(p.created_at)} · {p.method}
                  </span>
                </span>
                <span className="num font-semibold">{money(p.amount)}</span>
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

