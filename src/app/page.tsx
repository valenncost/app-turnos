"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ICONO, RUBROS } from "@/lib/rubros";
import { Brand, Icon3D, Money, StatusPill, btnBase, btnSize, btnVariant, cx } from "@/components/ui";

const FUNCIONES = [
  { icon: ICONO.link, t: "Tu link de reservas", d: "Lo ponés en Instagram y WhatsApp. Reservan solos, sin escribirte." },
  { icon: ICONO.calendario, t: "Agenda del día", d: "Quién viene, a qué hora y qué se hace. Siempre al día." },
  { icon: ICONO.plata, t: "Cobros y caja", d: "Efectivo o transferencia, y cuánto entró hoy, de un vistazo." },
  { icon: ICONO.clientes, t: "Tus clientes", d: "El historial de cada uno, sus notas y quién te debe." },
];
const PASOS = [
  { icon: ICONO.tienda, t: "Elegís tu rubro", d: "Te dejamos servicios y horarios medio armados." },
  { icon: ICONO.celular, t: "Compartís tu link", d: "En la bio de Instagram o por WhatsApp." },
  { icon: ICONO.campana, t: "Te caen los turnos", d: "Y vos seguís laburando tranquilo." },
];
const DEMO = [
  { h: "10:00", n: "Martín Sosa", s: "Corte + barba", st: "completado" },
  { h: "11:30", n: "Julián Paz", s: "Corte", st: "confirmado" },
  { h: "12:15", n: "Tomás Ibarra", s: "Perfilado de barba", st: "reservado" },
];

export default function Home() {
  return (
    <main className="min-h-dvh max-w-[1120px] mx-auto px-5 sm:px-8 pb-10 overflow-x-clip">
      <header className="flex items-center justify-between h-[72px]">
        <Brand className="text-[23px]" />
        <nav className="flex items-center gap-1">
          <Link href="/ingresar" className={cx(btnBase, btnSize.sm, btnVariant.fantasma)}>Ingresar</Link>
          <Link href="/ingresar?modo=registro" className={cx(btnBase, btnSize.sm, btnVariant.primario, "max-sm:hidden")}>Crear cuenta</Link>
        </nav>
      </header>

      <section className="grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-8 items-center pt-8 sm:pt-14 pb-16">
        <div className="animate-sube">
          <p className="inline-flex items-center gap-2 h-9 pl-2 pr-3.5 rounded-full bg-white border border-linea shadow-card text-[13px] font-medium text-tinta-2">
            <Icon3D src={ICONO.rayo} size={20} className="!drop-shadow-none" /> Reservas online para tu negocio
          </p>
          <h1 className="mt-5 text-[46px] sm:text-[68px] leading-[0.98] font-semibold tracking-[-0.05em] text-balance">
            Tus turnos, tu caja y tus clientes<span className="text-acento">.</span> En el celu<span className="text-acento">.</span>
          </h1>
          <p className="text-[18px] leading-relaxed text-tinta-2 mt-5 max-w-[460px]">
            Tus clientes reservan solos desde un link. Vos ves la agenda, cobrás y sabés cuánto entró hoy.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/ingresar?modo=registro" className={cx(btnBase, btnSize.lg, btnVariant.acento, "shadow-flota")}>
              Probalo 15 días gratis <ArrowRight className="size-[18px]" />
            </Link>
            <p className="text-[14px] text-tinta-3">Sin tarjeta. Lo armás en 2 minutos.</p>
          </div>
        </div>

        {/* Vista previa del panel */}
        <div className="relative mx-auto w-full max-w-[400px] animate-sube [animation-delay:120ms]" aria-hidden>
          <Icon3D src="/rubros/barberia.webp" size={84} className="absolute -top-9 -left-1 sm:-left-10 z-10 -rotate-12 animate-flota" />
          <Icon3D src="/rubros/unas.webp" size={72} className="absolute top-24 -right-1 sm:-right-12 z-10 rotate-12 animate-flota [animation-delay:-2s]" />
          <Icon3D src={ICONO.plata} size={76} className="absolute -bottom-8 -left-1 sm:-left-12 z-10 -rotate-6 animate-flota [animation-delay:-3.5s]" />
          <div className="rounded-[36px] bg-white border border-linea shadow-flota p-3 sm:rotate-[1.5deg]">
            <div className="rounded-[26px] bg-hueso p-4 space-y-3">
              <div className="tarjeta-tinta rounded-[22px] p-5">
                <p className="text-[13px] text-white/60">Cobrado hoy</p>
                <Money value={184000} className="block text-[44px] mt-1.5" />
                <div className="grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-white/10">
                  <div><p className="text-[12px] text-white/60">Turnos hoy</p><p className="num text-[20px] font-semibold">9</p></div>
                  <div><p className="text-[12px] text-white/60">Próximo</p><p className="num text-[20px] font-semibold">11:30</p></div>
                </div>
              </div>
              <div className="bg-white rounded-[22px] border border-linea divide-y divide-linea">
                {DEMO.map((t) => (
                  <div key={t.h} className="flex items-center gap-3 px-4 py-3">
                    <span className="num font-semibold text-[15px] w-11">{t.h}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium text-[14px] truncate">{t.n}</span>
                      <span className="block text-[12px] text-tinta-3 truncate">{t.s}</span>
                    </span>
                    <StatusPill status={t.st} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Rubros" className="py-6">
        <p className="eyebrow text-center">Hecho para tu rubro</p>
        <ul className="mt-5 flex flex-wrap justify-center gap-2.5">
          {RUBROS.filter((r) => r.id !== "otro").map((r) => (
            <li key={r.id} className="flex items-center gap-2 h-12 pl-2.5 pr-4 rounded-full bg-white border border-linea shadow-card font-medium text-[15px]">
              <Icon3D src={r.icon} size={28} className="!drop-shadow-none" /> {r.label}
            </li>
          ))}
          <li className="flex items-center h-12 px-4 rounded-full border border-dashed border-gris text-tinta-3 font-medium text-[15px]">y más</li>
        </ul>
      </section>

      <section className="py-14">
        <h2 className="text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-[1.05] max-w-xl text-balance">Todo lo que usás todos los días. Nada más.</h2>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-8">
          {FUNCIONES.map((f) => (
            <li key={f.t} className="bg-white border border-linea shadow-card rounded-[var(--radius-card)] p-5 transition-[transform,box-shadow] duration-300 ease-[var(--ease-salida)] hover:-translate-y-1 hover:shadow-flota">
              <Icon3D src={f.icon} size={56} />
              <p className="font-semibold text-[17px] tracking-[-0.02em] mt-5">{f.t}</p>
              <p className="text-[14px] leading-relaxed text-tinta-3 mt-1">{f.d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="tarjeta-tinta rounded-[32px] p-6 sm:p-10">
        <div className="flex items-end justify-between gap-6">
          <h2 className="text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-[1.05] max-w-md text-balance">Lo armás en 2 minutos.</h2>
          <Icon3D src={ICONO.cohete} size={88} className="max-sm:hidden animate-flota" />
        </div>
        <ol className="grid sm:grid-cols-3 gap-3 mt-8">
          {PASOS.map((p, i) => (
            <li key={p.t} className="rounded-[22px] bg-white/[0.07] border border-white/10 p-5">
              <div className="flex items-center justify-between">
                <Icon3D src={p.icon} size={48} />
                <span className="num text-[13px] font-semibold text-white/40">0{i + 1}</span>
              </div>
              <p className="font-semibold text-[17px] tracking-[-0.02em] mt-4">{p.t}</p>
              <p className="text-[14px] text-white/60 mt-1">{p.d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href="/ingresar?modo=registro" className={cx(btnBase, btnSize.lg, btnVariant.acento)}>Crear mi agenda gratis <ArrowRight className="size-[18px]" /></Link>
          <p className="text-[14px] text-white/60">15 días de prueba, sin tarjeta.</p>
        </div>
      </section>

      <footer className="flex items-center justify-between pt-8 text-[13px] text-tinta-3">
        <Brand className="text-[17px] text-tinta" />
        <nav className="flex items-center gap-5">
          <Link href="/ayuda/" className="inline-flex items-center min-h-11 underline underline-offset-4 hover:text-tinta">Ayuda</Link>
          <Link href="/ingresar" className="inline-flex items-center min-h-11 underline underline-offset-4 hover:text-tinta">Ya tengo cuenta</Link>
        </nav>
      </footer>
    </main>
  );
}
