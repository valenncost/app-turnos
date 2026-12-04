import Link from "next/link";
import { CalendarCheck, Link2, Wallet, Users } from "lucide-react";
import { APP_NAME } from "@/lib/brand";

export default function Home() {
  return (
    <main className="min-h-dvh max-w-5xl mx-auto px-5 py-6 flex flex-col">
      <header className="flex items-center justify-between">
        <span className="text-[20px] font-semibold tracking-tight">
          {APP_NAME}<span className="text-acento">.</span>
        </span>
        <Link href="/ingresar" className="text-[15px] font-medium text-tinta-2 hover:text-tinta">Ingresar</Link>
      </header>

      <section className="flex-1 grid lg:grid-cols-[1.1fr_1fr] gap-12 items-center py-14">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-acento mb-4">Para barberías, uñas, estética, masajes y más</p>
          <h1 className="text-[44px] sm:text-[56px] leading-[1.02] font-semibold tracking-[-0.03em]">
            Tus turnos, tu caja y tus clientes. En el celu.
          </h1>
          <p className="text-[17px] text-tinta-2 mt-5 max-w-md">
            Tus clientes reservan solos desde un link. Vos ves la agenda, cobrás y sabés cuánto entró hoy.
          </p>
          <Link href="/ingresar?modo=registro"
            className="mt-8 inline-flex h-14 px-7 items-center rounded-full bg-acento text-white font-medium text-[16px]">
            Probalo 15 días gratis
          </Link>
          <p className="text-[13px] text-gris mt-3">Sin tarjeta. Lo configurás en 2 minutos.</p>
        </div>

        <ul className="space-y-3">
          {[
            { i: Link2, t: "Tu link de reservas", d: "Lo ponés en Instagram y WhatsApp. Reservan sin llamarte." },
            { i: CalendarCheck, t: "Agenda del día", d: "Quién viene, a qué hora y qué se hace." },
            { i: Wallet, t: "Cobros", d: "Efectivo o transferencia, y cuánto entró hoy." },
            { i: Users, t: "Clientes", d: "Historial de cada uno y quién te debe." },
          ].map(({ i: I, t, d }) => (
            <li key={t} className="flex gap-4 items-start bg-white border border-linea rounded-[18px] p-5">
              <I className="size-5 text-acento mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">{t}</p>
                <p className="text-[14px] text-tinta-2">{d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
