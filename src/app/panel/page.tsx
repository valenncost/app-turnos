"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Copy, Plus, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { useBusiness } from "@/lib/useBusiness";
import { loadAppointments, loadCatalog, loadPayments, type Appointment, type Payment, type Professional, type Service } from "@/lib/data";
import { dayRange, localDate, money, timeOf, dayLong, plural } from "@/lib/format";
import { ICONO, rubroIcon } from "@/lib/rubros";
import { Button, Card, Empty, Icon3D, IconButton, Money, SkeletonRows } from "@/components/ui";
import { AppointmentSheet, CobrarSheet, NewAppointmentSheet, TurnoRow } from "@/components/sheets";

export default function Inicio() {
  const { business } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const [turnos, setTurnos] = useState<Appointment[] | null>(null);
  const [pagos, setPagos] = useState<Payment[]>([]);
  const [cat, setCat] = useState<{ professionals: Professional[]; services: Service[] }>({ professionals: [], services: [] });
  const [nuevo, setNuevo] = useState(false);
  const [sel, setSel] = useState<Appointment | null>(null);
  const [cobrar, setCobrar] = useState<Appointment | null>(null);
  const [bienvenida, setBienvenida] = useState(false);

  const load = useCallback(async () => {
    const r = dayRange(hoy);
    const [t, p, c] = await Promise.all([loadAppointments(b.id, r.from, r.to), loadPayments(b.id, r.from, r.to), loadCatalog(b.id)]);
    setTurnos(t); setPagos(p); setCat(c);
  }, [b.id, hoy]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const k = `bienvenida:${b.id}`;
    try {
      if (new URLSearchParams(window.location.search).get("bienvenida")) {
        localStorage.setItem(k, "1");
        window.history.replaceState(null, "", "/panel/");
      }
      setBienvenida(localStorage.getItem(k) === "1");
    } catch {}
  }, [b.id]);
  function cerrarBienvenida() {
    setBienvenida(false);
    try { localStorage.removeItem(`bienvenida:${b.id}`); } catch {}
  }

  const link = typeof window !== "undefined" ? `${window.location.origin}/r/${b.slug}` : "";
  const cobrado = pagos.reduce((s, p) => s + Number(p.amount), 0);
  const lista = turnos ?? [];
  const activos = lista.filter((t) => t.status !== "cancelado" && t.status !== "no_asistio");
  const pendientes = activos.filter((t) => t.status !== "completado");
  const proximo = pendientes.find((t) => new Date(t.ends_at) > new Date());
  const porCobrar = pendientes.reduce((s, t) => s + Number(t.price), 0);

  async function copiar() {
    try { await navigator.clipboard.writeText(link); toast.success("Link copiado"); }
    catch { toast.error("No se pudo copiar. Mantené apretado el link para copiarlo"); }
  }
  async function compartir() {
    if (navigator.share) { try { await navigator.share({ title: b.name, text: `Reservá tu turno en ${b.name}`, url: link }); } catch {} }
    else copiar();
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <p className="eyebrow">{dayLong(new Date().toISOString())}</p>
          <h1 className="titulo mt-1.5 truncate">{b.name}</h1>
        </div>
        <span className="lg:hidden size-14 rounded-[18px] bg-white border border-linea shadow-card grid place-items-center shrink-0">
          <Icon3D src={rubroIcon(b.rubro)} size={38} />
        </span>
      </header>

      {bienvenida && (
        <Card className="relative p-5 pr-12 overflow-hidden animate-sube border-tinta/15">
          <IconButton label="Cerrar bienvenida" onClick={cerrarBienvenida} className="absolute top-1.5 right-1.5"><X className="size-5" /></IconButton>
          <div className="flex items-start gap-4">
            <Icon3D src={ICONO.fiesta} size={60} className="animate-pop shrink-0" />
            <div>
              <p className="text-[20px] font-semibold tracking-[-0.025em] leading-tight">¡Listo! Tu agenda ya está activa</p>
              <p className="text-[14px] text-tinta-3 mt-1">Ahora compartí tu link para que te empiecen a reservar.</p>
              <div className="flex flex-wrap gap-2 mt-4">
                <Button size="sm" variant="acento" onClick={compartir}><Share2 className="size-4" /> Compartir mi link</Button>
                <Button size="sm" variant="secundario" onClick={() => setNuevo(true)}><Plus className="size-4" /> Cargar un turno</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section className="tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden" aria-label="Resumen de hoy">
            <Icon3D src={ICONO.plata} size={84} className="absolute -top-2 -right-1 rotate-12 animate-flota" />
            <p className="text-[13px] text-white/60">Cobrado hoy</p>
            <Money value={cobrado} className="block text-[48px] mt-2" />
            <dl className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-white/10">
              <div><dt className="text-[12px] text-white/60">Turnos hoy</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{turnos ? activos.length : "–"}</dd></div>
              <div><dt className="text-[12px] text-white/60">Próximo</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{proximo ? timeOf(proximo.starts_at) : "–"}</dd></div>
              <div><dt className="text-[12px] text-white/60">Por cobrar</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{turnos ? money(porCobrar) : "–"}</dd></div>
            </dl>
          </section>

          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: ICONO.calendario, t: "Agendar", onClick: () => setNuevo(true) },
              { icon: ICONO.billete, t: "Cobrar", href: "/panel/cobros/" },
              { icon: ICONO.clientes, t: "Clientes", href: "/panel/clientes/" },
            ].map((x) => {
              const cls = "group flex flex-col items-start gap-3 p-3.5 h-[104px] rounded-[20px] bg-white border border-linea shadow-card text-left transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-salida)] hover:border-gris hover:shadow-flota active:scale-[0.96]";
              const inner = <><Icon3D src={x.icon} size={40} className="transition-transform duration-300 ease-[var(--ease-salida)] group-hover:scale-110 group-hover:-rotate-6" /><span className="text-[14px] font-semibold tracking-[-0.01em]">{x.t}</span></>;
              return x.href ? <Link key={x.t} href={x.href} className={cls}>{inner}</Link> : <button key={x.t} type="button" onClick={x.onClick} className={cls}>{inner}</button>;
            })}
          </div>

          <Card className="p-4">
            <div className="flex items-center gap-3">
              <span className="size-12 rounded-2xl bg-hueso grid place-items-center shrink-0"><Icon3D src={ICONO.link} size={32} className="!drop-shadow-none" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-tinta-3">Tu link de reservas</p>
                <p className="font-semibold tracking-[-0.01em] truncate">{link.replace(/^https?:\/\//, "")}</p>
              </div>
              <a href={link} target="_blank" rel="noreferrer" aria-label="Abrir mi web de reservas" title="Abrir mi web de reservas"
                className="size-11 grid place-items-center rounded-full text-tinta-2 hover:bg-hueso-2 transition-colors"><ArrowUpRight className="size-5" /></a>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4">
              <Button size="sm" onClick={compartir}><Share2 className="size-4" /> Compartir</Button>
              <Button size="sm" variant="secundario" onClick={copiar}><Copy className="size-4" /> Copiar</Button>
            </div>
          </Card>
        </div>

        <section className="min-w-0">
          <div className="flex items-center justify-between mb-3 min-h-11">
            <h2 className="subtitulo">Hoy{turnos && activos.length > 0 && <span className="text-tinta-3 font-medium"> · {plural(activos.length, "turno", "turnos")}</span>}</h2>
            <Button size="sm" variant="secundario" onClick={() => setNuevo(true)}><Plus className="size-4" /> Turno</Button>
          </div>
          {turnos === null ? <SkeletonRows n={4} /> : turnos.length === 0 ? (
            <Card>
              <Empty img={ICONO.calendario} title="Hoy no hay turnos todavía" text="Compartí tu link o cargá uno a mano.">
                <Button size="sm" onClick={compartir}><Share2 className="size-4" /> Compartir link</Button>
              </Empty>
            </Card>
          ) : (
            <Card className="divide-y divide-linea animate-aparece">
              {turnos.map((t) => <TurnoRow key={t.id} t={t} onClick={() => setSel(t)} />)}
            </Card>
          )}
          <Link href="/panel/agenda/" className="flex items-center justify-center gap-1 min-h-11 text-[14px] font-medium text-tinta-2 mt-2 hover:text-tinta">
            Ver la agenda completa <ChevronRight className="size-4" />
          </Link>
        </section>
      </div>

      <NewAppointmentSheet open={nuevo} onClose={() => setNuevo(false)} businessId={b.id} professionals={cat.professionals} services={cat.services} defaultDate={hoy} onSaved={load} />
      <AppointmentSheet appointment={sel} onClose={() => setSel(null)} onCobrar={(a) => { setSel(null); setCobrar(a); }} onSaved={load} />
      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={b.id} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={load} />
    </div>
  );
}
