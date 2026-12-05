"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { APP_NAME, SOPORTE_MAIL, SOPORTE_WHATSAPP } from "@/lib/brand";
import { waLink } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Empty, Icon3D, WhatsAppButton, btnBase, btnSize, btnVariant, cx } from "@/components/ui";
import { Marca } from "@/components/marca";

type Pregunta = { p: string; r: string };
const TEMAS: { titulo: string; icon: string; preguntas: Pregunta[] }[] = [
  { titulo: "Reservas y tu web", icon: ICONO.link, preguntas: [
    { p: "¿Cómo reservan mis clientes?", r: "Les pasás tu link (o lo ponés en la bio de Instagram). Eligen servicio, día y horario, dejan su nombre y celular, y listo: el turno aparece solo en tu agenda. No tienen que crear una cuenta ni bajar nada." },
    { p: "¿Dónde está mi link?", r: "En Inicio, en la tarjeta “Tu link de reservas”. Desde ahí lo copiás o lo compartís por WhatsApp." },
    { p: "¿Puedo confirmar yo cada reserva?", r: "Sí. En Ajustes → Reservas online apagá “Confirmar solo”: las reservas entran como “A confirmar” y las aceptás vos desde la agenda." },
    { p: "¿El cliente puede cambiar o cancelar su turno?", r: "Sí, desde el link que le queda al reservar, hasta el límite de horas que vos elijas en Ajustes. Te avisamos en la campanita cuando lo hace." },
    { p: "¿Cómo personalizo mi web?", r: "En Mi sitio: subís logo, portada y fotos, elegís el color y el tema, y ordenás las secciones. Lo que cambies se ve en la vista previa y se publica cuando tocás Guardar." },
    { p: "Quiero dejar de recibir reservas por unos días", r: "En Ajustes → Reservas online apagá “Recibir reservas online”. Tu web sigue visible, con un botón para escribirte por WhatsApp. Para un rato puntual, bloqueá el horario desde la Agenda." },
  ] },
  { titulo: "Agenda y equipo", icon: ICONO.calendario, preguntas: [
    { p: "¿Cómo cargo un turno a mano?", r: "Tocá “Nuevo turno” en Inicio, o un hueco libre en la Agenda: se abre con esa hora y esa persona ya elegidas." },
    { p: "¿Cómo sumo a alguien al equipo?", r: "En Ajustes → Equipo, escribí su nombre y sumalo. Si querés que entre con su cuenta, tocá “Invitar a alguien” y pasale el link: como profesional ve solo su agenda y sus cobros; como encargado, todo." },
    { p: "¿Cada uno puede tener su horario?", r: "Sí. En Ajustes → Equipo, entrá a la persona y cargale un horario propio, con sus recesos. Si no le cargás nada, usa el del local." },
    { p: "Alguien dejó de trabajar conmigo", r: "Archivalo desde Ajustes → Equipo. Deja de aparecer en la agenda y en la web, pero su historial y sus comisiones quedan guardados." },
  ] },
  { titulo: "Caja y cobros", icon: ICONO.billete, preguntas: [
    { p: "¿Cómo cobro un turno?", r: "Desde el turno, tocá Cobrar: elegís efectivo, transferencia o mixto. También lo podés hacer desde Caja, donde te aparecen los turnos que ya pasaron y siguen sin cobrar." },
    { p: "Me equivoqué al cargar un cobro", r: "En Caja, abrí el cobro y tocá “Anular este cobro”. No se borra: queda tachado con el motivo, y el turno vuelve a “por cobrar”." },
    { p: "¿Cómo anoto que un cliente me quedó debiendo?", r: "Al cobrar el turno, tocá “No pagó: anotar como deuda”. La deuda se ve en su ficha, y si querés podés frenar las reservas online de quien te debe (Ajustes → Reservas online → “Frenar a quien debe”)." },
    { p: "¿Qué es el cierre de caja?", r: "Al final del día contás el efectivo y lo cargás en Caja → Cerrar el día. Te dice si sobra o falta y queda guardado, con su PDF." },
  ] },
  { titulo: "Plan y pagos", icon: ICONO.corona, preguntas: [
    { p: "¿Cuánto dura la prueba?", r: "15 días con todo incluido, sin tarjeta. En Mi cuenta → Tu plan ves cuántos días te quedan." },
    { p: "¿Qué pasa cuando termina?", r: "Si no elegiste un plan, el panel queda en solo lectura y tu web deja de tomar reservas. No se borra nada: apenas activás un plan, seguís donde estabas." },
    { p: "¿Cómo pago?", r: "Con Mercado Pago, por débito automático una vez por mes. Lo activás desde Mi cuenta → Tu plan y lo das de baja cuando quieras, sin permanencia." },
    { p: "¿Puedo cambiar de plan?", r: "Sí, cuando quieras, desde Tu plan. Si tu equipo creció y el plan te queda chico, la app te avisa al querer sumar a alguien." },
    { p: "Tengo más de un local", r: "Con el plan Multi-sede sumás cada local como una sede: cada una con su agenda, su caja, su equipo y su web, y un panel central para verlas juntas." },
  ] },
  { titulo: "Tu cuenta", icon: ICONO.persona, preguntas: [
    { p: "¿Puedo usarla desde el celu y la compu?", r: "Sí, entrás con el mismo mail desde cualquier dispositivo. En el celu la podés agregar a la pantalla de inicio para abrirla como una app." },
    { p: "¿Tiene modo oscuro?", r: "Sí: Mi cuenta → Apariencia. Podés dejarlo automático (como tu celu), siempre claro o siempre oscuro." },
    { p: "¿Cómo cambio mi contraseña o mi mail?", r: "En Mi cuenta → Tus datos. Si cambiás el mail, te llega un correo a la dirección nueva para confirmarla." },
    { p: "Quiero eliminar mi negocio", r: "En Mi cuenta, abajo de todo, está “Eliminar mi negocio”. Borra la agenda, los clientes y la web, y no se puede deshacer. Si tenés un plan con débito automático, primero dalo de baja." },
  ] },
];
const sinTildes = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Preguntas frecuentes. Se abre desde el panel (Más → Ayuda) y desde la landing. */
export default function Ayuda() {
  const [q, setQ] = useState("");
  const [logueado, setLogueado] = useState(false);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setLogueado(Boolean(data.session))); }, []);
  const t = sinTildes(q.trim());
  const temas = TEMAS.map((x) => ({ ...x, preguntas: t ? x.preguntas.filter((y) => sinTildes(y.p + " " + y.r).includes(t)) : x.preguntas })).filter((x) => x.preguntas.length);
  const wa = waLink(SOPORTE_WHATSAPP, `Hola! Tengo una consulta sobre ${APP_NAME}.`);

  return (
    <main className="min-h-dvh max-w-[720px] mx-auto px-5 pt-2.5 pb-16">
      <div className="flex items-center justify-between h-12">
        <Link href={logueado ? "/panel/" : "/"} aria-label={`${APP_NAME}: volver`} className="inline-flex items-center min-h-11 rounded-[12px]"><Marca /></Link>
        <Link href={logueado ? "/panel/mas/" : "/"} className={cx(btnBase, btnSize.sm, btnVariant.fantasma, "-mr-3")}><ArrowLeft className="size-4" /> {logueado ? "Volver al panel" : "Inicio"}</Link>
      </div>
      <header className="pt-8 animate-sube">
        <Icon3D src={ICONO.lupa} size={64} className="mb-4" />
        <p className="eyebrow">Ayuda</p>
        <h1 className="titulo text-[34px] mt-1.5">Preguntas frecuentes</h1>
        <p className="text-tinta-2 mt-2">Lo que más nos preguntan, en dos líneas.</p>
        <div className="relative mt-6">
          <Search className="size-[18px] text-tinta-3 absolute left-4 top-[17px] pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: cobrar, link, plan…" aria-label="Buscar en la ayuda" type="search"
            className="w-full h-[52px] pl-11 pr-11 rounded-[var(--radius-control)] bg-tarjeta border border-linea outline-none transition-[border-color,box-shadow] hover:border-gris focus:border-tinta focus:shadow-[0_0_0_3px_rgba(18,18,18,0.08)] [&::-webkit-search-cancel-button]:hidden" />
          {q && <button type="button" aria-label="Borrar búsqueda" onClick={() => setQ("")} className="absolute right-1 top-1 size-11 grid place-items-center text-tinta-3 hover:text-tinta rounded-[10px]"><X className="size-[18px]" /></button>}
        </div>
      </header>

      <div className="mt-9 space-y-9">
        {temas.length === 0 && <div className="bg-tarjeta border border-linea rounded-[var(--radius-card)]"><Empty img={ICONO.zzz} title="No encontramos nada con eso" text="Probá con otra palabra, más corta." /></div>}
        {temas.map((x) => (
          <section key={x.titulo}>
            <div className="flex items-center gap-3 mb-3">
              <span className="size-11 rounded-[14px] bg-tarjeta border border-linea shadow-card grid place-items-center shrink-0"><Icon3D src={x.icon} size={28} className="!drop-shadow-none" /></span>
              <h2 className="subtitulo">{x.titulo}</h2>
            </div>
            <div className="bg-tarjeta border border-linea shadow-card rounded-[var(--radius-card)] divide-y divide-linea overflow-hidden">
              {x.preguntas.map((y) => (
                <details key={y.p} className="group" open={Boolean(t) || undefined}>
                  <summary className="flex items-center gap-3 px-4 sm:px-5 min-h-[56px] py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-medium tracking-[-0.01em] transition-colors hover:bg-hueso/60">
                    <span className="flex-1">{y.p}</span>
                    <ChevronDown className="size-5 text-gris shrink-0 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="px-4 sm:px-5 pb-4 -mt-0.5 text-[15px] leading-relaxed text-tinta-2 max-w-[60ch]">{y.r}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      {(wa || SOPORTE_MAIL) && (
        <section className="mt-10 tarjeta-tinta rounded-[var(--radius-card)] p-5 flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[220px]">
            <p className="font-semibold text-[17px] tracking-[-0.02em]">¿No encontraste lo que buscabas?</p>
            <p className="text-[14px] text-white/60 mt-0.5">Escribinos y te contestamos lo antes posible.</p>
          </div>
          {wa ? <WhatsAppButton href={wa}>Escribirnos</WhatsAppButton> : <a href={`mailto:${SOPORTE_MAIL}`} className={cx(btnBase, btnSize.md, "bg-white text-[#121212]")}>{SOPORTE_MAIL}</a>}
        </section>
      )}
    </main>
  );
}
