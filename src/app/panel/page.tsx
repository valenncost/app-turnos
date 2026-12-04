"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Copy, Plus, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { useBusiness } from "@/lib/useBusiness";
import { useLive } from "@/lib/useLive";
import { loadAppointments, loadCatalog, loadPayments, loadPorCobrar, vigentes, type Appointment, type Payment, type Professional, type Service } from "@/lib/data";
import { addDays, dayRange, dayShort, localDate, money, timeOf, dayLong, plural } from "@/lib/format";
import { ICONO, rubroIcon } from "@/lib/rubros";
import { Button, Card, Empty, Icon3D, IconButton, Img, Money, SkeletonRows, cx, useEscritorio } from "@/components/ui";
import { CobrarSheet, NewAppointmentSheet, TurnoAcciones, TurnoRow } from "@/components/sheets";
import { Rendimiento } from "@/components/rendimiento";

const VIVO = ["appointments", "payments", "clients"] as const;

export default function Inicio() {
  const { business, user, gestor, proId } = useBusiness();
  const b = business!;
  const hoy = localDate();
  const escritorio = useEscritorio();
  const soloPro = gestor ? null : proId;
  const [sinCobrar, setSinCobrar] = useState<Appointment[]>([]);
  const [semana, setSemana] = useState<Appointment[] | null>(null); // últimos 7 días + hoy
  const [pagos, setPagos] = useState<Payment[]>([]);
  const [cat, setCat] = useState<{ professionals: Professional[]; services: Service[] }>({ professionals: [], services: [] });
  const [nuevo, setNuevo] = useState(false);
  const [sel, setSel] = useState<Appointment | null>(null);
  const [cobrar, setCobrar] = useState<Appointment | null>(null);
  const [bienvenida, setBienvenida] = useState(false);

  const load = useCallback(async () => {
    const r = dayRange(hoy);
    const desde = dayRange(addDays(hoy, -7)).from;
    const [t, p, c, pc] = await Promise.all([loadAppointments(b.id, desde, r.to, soloPro), loadPayments(b.id, r.from, r.to), loadCatalog(b.id), loadPorCobrar(b.id, desde, soloPro)]);
    setSemana(t); setPagos(vigentes(p)); setCat(c); setSinCobrar(pc);
  }, [b.id, hoy, soloPro]);
  useEffect(() => { load(); }, [load]);
  useLive(b.id, VIVO, load);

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
  const efectivo = pagos.reduce((s, p) => s + Number(p.cash_amount), 0);
  const turnos = semana?.filter((t) => localDate(new Date(t.starts_at)) === hoy) ?? null;
  const lista = turnos ?? [];
  const activos = lista.filter((t) => t.status !== "cancelado" && t.status !== "no_asistio");
  const pendientes = activos.filter((t) => t.status !== "completado");
  const atendidos = activos.length - pendientes.length;
  const proximo = pendientes.find((t) => new Date(t.ends_at) > new Date());
  const porCobrar = pendientes.reduce((s, t) => s + Number(t.price), 0);
  const yo = cat.professionals.find((p) => p.user_id && p.user_id === user?.id)?.name.split(" ")[0];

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
      <header className="flex items-center gap-4 lg:hidden">
        <div className="flex-1 min-w-0">
          <p className="eyebrow">{dayLong(new Date().toISOString())}</p>
          <h1 className="titulo mt-1.5 truncate">{b.name}</h1>
        </div>
        <span className="size-14 rounded-[18px] bg-tarjeta border border-linea shadow-card grid place-items-center shrink-0 overflow-hidden">
          {b.logo_url ? <Img src={b.logo_url} className="size-full object-cover" /> : <Icon3D src={rubroIcon(b.rubro)} size={38} />}
        </span>
      </header>
      <header className="hidden lg:flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">{dayLong(new Date().toISOString())}</p>
          <h1 className="titulo mt-1.5 truncate">Bienvenido de nuevo{yo ? `, ${yo}` : ""}</h1>
        </div>
        <Button onClick={() => setNuevo(true)}><Plus className="size-4" /> Nuevo turno</Button>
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

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 gap-5 items-start">
        <section className={cx("tarjeta-tinta relative rounded-[var(--radius-card)] p-5 overflow-hidden lg:order-2", gestor ? "lg:col-span-4" : "lg:col-span-5")} aria-label="Cobrado hoy">
          <Icon3D src={ICONO.plata} size={84} className="absolute -top-2 -right-1 rotate-12 animate-flota" />
          <p className="text-[13px] text-white/60">{gestor ? "Cobrado hoy" : "Cobraste hoy"}</p>
          <Money value={cobrado} className="block text-[48px] mt-2" />
          <dl className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-white/10 lg:hidden">
            <div><dt className="text-[12px] text-white/60">Turnos hoy</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{turnos ? activos.length : "–"}</dd></div>
            <div><dt className="text-[12px] text-white/60">Próximo</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{proximo ? timeOf(proximo.starts_at) : "–"}</dd></div>
            <div><dt className="text-[12px] text-white/60">Por cobrar</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{turnos ? money(porCobrar) : "–"}</dd></div>
          </dl>
          <dl className="hidden lg:grid grid-cols-2 gap-3 mt-6 pt-4 border-t border-white/10">
            <div><dt className="text-[12px] text-white/60">Efectivo</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(efectivo)}</dd></div>
            <div><dt className="text-[12px] text-white/60">Transferencia</dt><dd className="num text-[20px] font-semibold tracking-[-0.02em] mt-0.5">{money(cobrado - efectivo)}</dd></div>
          </dl>
        </section>

        <div className="grid grid-cols-3 gap-3 lg:hidden">
          {[
            { icon: ICONO.calendario, t: "Agendar", onClick: () => setNuevo(true) },
            { icon: ICONO.billete, t: "Cobrar", href: "/panel/cobros/" },
            { icon: ICONO.clientes, t: "Clientes", href: "/panel/clientes/" },
          ].map((x) => {
            const cls = "group flex flex-col items-start gap-3 p-3.5 h-[104px] rounded-[20px] bg-tarjeta border border-linea shadow-card text-left transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-salida)] hover:border-gris hover:shadow-flota active:scale-[0.96]";
            const inner = <><Icon3D src={x.icon} size={40} className="transition-transform duration-300 ease-[var(--ease-salida)] group-hover:scale-110 group-hover:-rotate-6" /><span className="text-[14px] font-semibold tracking-[-0.01em]">{x.t}</span></>;
            return x.href ? <Link key={x.t} href={x.href} className={cls}>{inner}</Link> : <button key={x.t} type="button" onClick={x.onClick} className={cls}>{inner}</button>;
          })}
        </div>

        {escritorio && gestor && <div className="lg:col-span-8 lg:row-span-2 lg:order-1 self-stretch"><Rendimiento businessId={b.id} /></div>}

        {escritorio && (
          <Card className={cx("p-5 lg:order-3", gestor ? "lg:col-span-4" : "lg:col-span-7")}>
            <div className="flex items-center justify-between">
              <h2 className="subtitulo">Operación de hoy</h2>
              <Link href="/panel/agenda/" className="text-[13px] font-medium text-tinta-2 hover:text-tinta inline-flex items-center gap-0.5 min-h-11">Agenda <ChevronRight className="size-4" /></Link>
            </div>
            <dl className="grid grid-cols-3 gap-3 mt-1">
              {[{ l: "Turnos", v: activos.length }, { l: "Atendidos", v: atendidos }, { l: "Faltan", v: pendientes.length }].map((x) => (
                <div key={x.l}><dt className="text-[12px] text-tinta-3">{x.l}</dt><dd className="num text-[30px] font-semibold tracking-[-0.04em] leading-none mt-1.5">{turnos ? x.v : "–"}</dd></div>
              ))}
            </dl>
            <div className="h-1.5 mt-5 rounded-full bg-hueso-2" role="progressbar" aria-label="Turnos atendidos hoy" aria-valuemin={0} aria-valuemax={activos.length} aria-valuenow={atendidos}>
              <div className="h-full rounded-full bg-acento transition-[width] duration-700 ease-[var(--ease-salida)]" style={{ width: `${activos.length ? (atendidos / activos.length) * 100 : 0}%` }} />
            </div>
            <p className="text-[13px] text-tinta-3 mt-2.5 num">{proximo ? `El próximo es a las ${timeOf(proximo.starts_at)}` : activos.length ? "No quedan turnos por atender" : "Hoy no hay turnos todavía"}</p>
          </Card>
        )}

        <div className="space-y-5 min-w-0 lg:col-span-5 lg:order-5">
          {escritorio && (
            <section>
              <h2 className="subtitulo mb-3 min-h-11 flex items-center">Por cobrar{sinCobrar.length > 0 && <span className="text-tinta-3 font-medium num ml-1.5">· {money(sinCobrar.reduce((s, t) => s + Number(t.price), 0))}</span>}</h2>
              <Card className="divide-y divide-linea">
                {sinCobrar.length === 0 && <p className="p-5 text-[14px] text-tinta-3">Estás al día: no hay turnos que ya pasaron sin cobrar.</p>}
                {sinCobrar.slice(0, 5).map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-4 min-h-[68px] py-2.5">
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium truncate">{t.clients?.name ?? "Cliente ocasional"}</span>
                      <span className="block text-[13px] text-tinta-3 truncate num">{localDate(new Date(t.starts_at)) === hoy ? "Hoy" : dayShort(t.starts_at)} {timeOf(t.starts_at)} · {t.service_name} · {money(t.price)}</span>
                    </span>
                    <Button size="sm" variant="acento" onClick={() => setCobrar(t)}>Cobrar</Button>
                  </div>
                ))}
                {sinCobrar.length > 5 && <Link href="/panel/cobros/" className="flex items-center justify-center min-h-11 text-[13px] font-medium text-tinta-2 hover:text-tinta">Ver los {sinCobrar.length} en Caja</Link>}
              </Card>
            </section>
          )}
          <Card className="overflow-hidden">
            <div className="p-4">
              <div className="flex items-center gap-3">
                <span className="size-12 rounded-2xl bg-hueso grid place-items-center shrink-0"><Icon3D src={ICONO.link} size={32} className="!drop-shadow-none" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-tinta-3">Tu link de reservas</p>
                  <p className="font-semibold tracking-[-0.01em] truncate">{link.replace(/^https?:\/\//, "")}</p>
                </div>
                <a href={link} target="_blank" rel="noreferrer" aria-label="Abrir mi web de reservas" title="Abrir mi web de reservas"
                  className="size-11 grid place-items-center rounded-[var(--radius-boton)] text-tinta-2 hover:bg-hueso-2 transition-colors"><ArrowUpRight className="size-5" /></a>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <Button size="sm" onClick={compartir}><Share2 className="size-4" /> Compartir</Button>
                <Button size="sm" variant="secundario" onClick={copiar}><Copy className="size-4" /> Copiar</Button>
              </div>
            </div>
            {gestor && (
              <Link href="/panel/sitio/" className="flex items-center gap-3 px-4 min-h-[60px] border-t border-linea bg-hueso/50 transition-colors hover:bg-hueso">
                <Icon3D src={ICONO.celular} size={26} className="!drop-shadow-none" />
                <span className="flex-1 min-w-0"><span className="block text-[14px] font-semibold tracking-[-0.01em]">Personalizar mi sitio</span><span className="block text-[12px] text-tinta-3 truncate">Logo, fotos, colores y secciones</span></span>
                <ChevronRight className="size-5 text-gris" />
              </Link>
            )}
          </Card>
        </div>

        <section className="min-w-0 lg:col-span-7 lg:order-4">
          <div className="flex items-center justify-between mb-3 min-h-11">
            <h2 className="subtitulo">Hoy{turnos && activos.length > 0 && <span className="text-tinta-3 font-medium"> · {plural(activos.length, "turno", "turnos")}</span>}</h2>
            <Button size="sm" variant="secundario" className="lg:hidden" onClick={() => setNuevo(true)}><Plus className="size-4" /> Turno</Button>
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

      <NewAppointmentSheet open={nuevo} onClose={() => setNuevo(false)} businessId={b.id} professionals={cat.professionals} services={cat.services} defaultDate={hoy} soloPro={soloPro} allowPast={b.allow_past} onSaved={load} />
      <TurnoAcciones turno={sel} onClose={() => setSel(null)} businessId={b.id} professionals={cat.professionals} soloPro={soloPro} allowPast={b.allow_past} paso={b.slot_step_minutes} onSaved={load} />
      <CobrarSheet open={!!cobrar} onClose={() => setCobrar(null)} businessId={b.id} appointment={cobrar} suggested={Number(cobrar?.price ?? 0)} title="Cobrar turno" onSaved={load} />
    </div>
  );
}
