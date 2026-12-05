"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { ICONO, RUBROS, rubroIcon } from "@/lib/rubros";
import { duration, money, plural, slugify } from "@/lib/format";
import { Button, Field, Icon3D, IconButton, Input, MoneyInput, cx, inputCls } from "@/components/ui";

type Svc = { name: string; price: number; duration_min: number };
const DIAS = [
  { n: 1, l: "L", t: "Lunes" }, { n: 2, l: "M", t: "Martes" }, { n: 3, l: "X", t: "Miércoles" }, { n: 4, l: "J", t: "Jueves" },
  { n: 5, l: "V", t: "Viernes" }, { n: 6, l: "S", t: "Sábado" }, { n: 0, l: "D", t: "Domingo" },
];
const DURS = [15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120];
const EQUIPOS = [
  { id: "solo", icon: ICONO.persona, t: "Por mi cuenta", d: "Solo yo" },
  { id: "chico", icon: ICONO.equipo, t: "Somos 2 o 3", d: "Equipo chico" },
  { id: "grande", icon: ICONO.manos, t: "4 o más", d: "Todo un local" },
];

function Encabezado({ paso, de = 5, icon, title, text }: { paso: number; de?: number; icon?: string; title: string; text?: string }) {
  return (
    <div className="animate-sube">
      {icon && <Icon3D src={icon} size={76} className="mb-5 animate-flota" />}
      <p className="eyebrow"><span className="text-acento">Paso {paso + 1 - (5 - de)}</span> de {de}</p>
      <h1 className="titulo mt-2">{title}</h1>
      {text && <p className="text-tinta-2 mt-2">{text}</p>}
    </div>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const [paso, setPaso] = useState(0);
  const [rubro, setRubro] = useState<string | null>(null);
  const [equipo, setEquipo] = useState("solo");
  const [nombre, setNombre] = useState("");
  const [tuNombre, setTuNombre] = useState("");
  const [servicios, setServicios] = useState<Svc[]>([]);
  const [nuevo, setNuevo] = useState<Svc>({ name: "", price: 0, duration_min: 30 });
  const [abre, setAbre] = useState("09:00");
  const [cierra, setCierra] = useState("19:00");
  const [dias, setDias] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [whatsapp, setWhatsapp] = useState("");
  const [instagram, setInstagram] = useState("");
  const [direccion, setDireccion] = useState("");
  const [saving, setSaving] = useState(false);
  // "Agregar sede" (/onboarding/?sede=<negocio>): mismo recorrido sin elegir rubro, y la sede queda en la marca de ese negocio
  const [sede, setSede] = useState<{ id: string; name: string } | null>(null);
  const de = sede ? 4 : 5;
  const [listo, setListo] = useState(false); // ya se sabe si es un negocio nuevo o una sede

  useEffect(() => {
    const desde = new URLSearchParams(window.location.search).get("sede");
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/ingresar?modo=registro");
      if (!desde) {
        setListo(true);
        const { data: m } = await supabase.from("members").select("business_id").eq("user_id", data.user.id).limit(1);
        if (m?.length) router.replace("/panel");
        return;
      }
      const [{ data: b }, { data: sv }, { data: yo }] = await Promise.all([
        supabase.from("businesses").select("id,name,rubro,owner_id,whatsapp,instagram").eq("id", desde).maybeSingle(),
        supabase.from("services").select("name,price,duration_min").eq("business_id", desde).eq("active", true).order("sort"),
        supabase.from("professionals").select("name").eq("business_id", desde).eq("user_id", data.user.id).limit(1),
      ]);
      const o = b as { id: string; name: string; rubro: string; owner_id: string; whatsapp: string | null; instagram: string | null } | null;
      if (!o || o.owner_id !== data.user.id) return router.replace("/panel/sedes/");
      setSede({ id: o.id, name: o.name });
      setRubro(o.rubro);
      setServicios(((sv ?? []) as Svc[]).map((x) => ({ name: x.name, price: Number(x.price), duration_min: x.duration_min })));
      setTuNombre((yo as { name: string }[] | null)?.[0]?.name ?? "");
      setWhatsapp(o.whatsapp ?? ""); setInstagram(o.instagram ?? "");
      setEquipo("chico");
      setPaso(1);
      setListo(true);
    });
  }, [router]);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [paso]);

  function elegirRubro(id: string) {
    if (id !== rubro) setServicios(RUBROS.find((r) => r.id === id)?.servicios ?? []);
    setRubro(id);
  }

  const horarioMal = cierra <= abre;
  const puede = [Boolean(rubro), nombre.trim().length >= 2, servicios.length > 0, dias.length > 0 && !horarioMal, true][paso];
  const slug = slugify(nombre);
  const icono = rubroIcon(rubro);

  async function finalizar() {
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Se venció la sesión. Volvé a ingresar");
      const base = slug || "mi-negocio";
      let s = base.length < 3 ? `${base}-turnos` : base;
      const { data: ya } = await supabase.rpc("public_business", { p_slug: s });
      if (ya) s = `${s}-${Math.random().toString(36).slice(2, 6)}`;

      let marca: string | null = null;
      if (sede) {
        const r = await supabase.rpc("ensure_brand", { p_business: sede.id });
        if (r.error) throw r.error;
        marca = r.data as string;
      }
      const { data: b, error } = await supabase.from("businesses").insert({
        owner_id: u.user.id, name: nombre.trim(), slug: s, rubro: rubro ?? "otro", team_size: equipo, ...(marca ? { brand_id: marca } : {}),
        whatsapp: whatsapp.trim() || null, instagram: instagram.replace("@", "").trim() || null, address: direccion.trim() || null,
      }).select("id").single();
      if (error) throw error;

      const r1 = await supabase.from("professionals").insert({ business_id: b.id, user_id: u.user.id, name: tuNombre.trim() || nombre.trim() });
      if (r1.error) throw r1.error;
      const r2 = await supabase.from("services").insert(servicios.map((x, i) => ({ ...x, business_id: b.id, sort: i })));
      if (r2.error) throw r2.error;
      const r3 = await supabase.from("business_hours").insert(dias.map((d) => ({ business_id: b.id, weekday: d, opens: abre, closes: cierra })));
      if (r3.error) throw r3.error;

      // el panel abre en la sede nueva
      if (sede) { try { localStorage.setItem("sede", b.id); } catch {} }
      router.replace("/panel?bienvenida=1");
    } catch (e) {
      toast.error(errorMsg(e));
      setSaving(false);
    }
  }

  return (
    <main className="min-h-dvh max-w-[520px] mx-auto px-5 pt-3 sm:pt-10 pb-40">
      <div className="flex items-center gap-2 h-12">
        {paso > (sede ? 1 : 0) && <IconButton label="Volver al paso anterior" onClick={() => setPaso(paso - 1)} className="-ml-2.5"><ArrowLeft className="size-5" /></IconButton>}
        {sede && paso === 1 && <Link href="/panel/sedes/" aria-label="Volver a Sedes" title="Volver a Sedes" className="size-11 -ml-2.5 shrink-0 grid place-items-center rounded-[var(--radius-boton)] text-tinta-2 hover:bg-hueso-2 hover:text-tinta transition-colors"><ArrowLeft className="size-5" /></Link>}
        <div className="flex-1 flex gap-1.5" role="progressbar" aria-label="Avance" aria-valuemin={1} aria-valuemax={de} aria-valuenow={paso + 1 - (5 - de)}>
          {(sede ? [1, 2, 3, 4] : [0, 1, 2, 3, 4]).map((i) => (
            <div key={i} className="h-1.5 flex-1 rounded-full bg-hueso-2 overflow-hidden">
              <div className={cx("h-full rounded-full bg-acento transition-transform duration-500 ease-[var(--ease-salida)] origin-left", i <= paso ? "scale-x-100" : "scale-x-0")} />
            </div>
          ))}
        </div>
      </div>

      {paso === 0 && listo && (
        <section className="mt-6">
          <Encabezado paso={0} title="¿A qué te dedicás?" text="Elegí tu rubro y te dejamos todo medio armado." />
          <div role="radiogroup" aria-label="Rubro" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
            {RUBROS.map((r, i) => {
              const on = rubro === r.id;
              return (
                <button key={r.id} type="button" role="radio" aria-checked={on} onClick={() => elegirRubro(r.id)}
                  style={{ "--i": i } as React.CSSProperties}
                  className={cx(
                    "escalona group relative flex flex-col items-center justify-center gap-2 h-[118px] rounded-[var(--radius-card)] border bg-tarjeta transition-[border-color,box-shadow,transform,background-color] duration-200 ease-[var(--ease-salida)] active:scale-[0.97]",
                    on ? "border-tinta shadow-[0_0_0_1.5px_var(--color-tinta),var(--shadow-flota)] -translate-y-0.5" : "border-linea shadow-card hover:border-gris",
                  )}>
                  <span className={cx("absolute top-2.5 right-2.5 size-6 rounded-full bg-acento text-tinta grid place-items-center transition-[transform,opacity] duration-200 ease-[var(--ease-salida)]", on ? "scale-100 opacity-100" : "scale-50 opacity-0")}>
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  <Icon3D src={r.icon} size={58} className={cx("transition-transform duration-300 ease-[var(--ease-salida)]", on ? "scale-110 -rotate-6" : "group-hover:scale-105")} />
                  <span className={cx("text-[15px] tracking-[-0.01em]", on ? "font-semibold" : "font-medium")}>{r.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {paso === 1 && (
        <section className="mt-6 space-y-5">
          <Encabezado paso={1} de={de} icon={ICONO.tienda} title={sede ? "¿Cómo se llama la sede nueva?" : "¿Cómo se llama tu negocio?"} text={sede ? `Va a tener su propia agenda, caja, equipo y web, dentro de ${sede.name}.` : undefined} />
          <Field label={sede ? "Nombre de la sede" : "Nombre del negocio"} hint={slug ? <>{sede ? "Su" : "Tu"} link de reservas: <span className="font-medium text-tinta">…/r/{slug}</span></> : undefined}>
            <Input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={sede ? `Ej.: ${sede.name} Centro` : "Ej.: Guardiola Cuts"} maxLength={60} autoComplete="organization" />
          </Field>
          <Field label="Tu nombre" hint="Así te ven tus clientes cuando reservan.">
            <Input value={tuNombre} onChange={(e) => setTuNombre(e.target.value)} placeholder="Ej.: Ale" maxLength={40} autoComplete="given-name" />
          </Field>
          <div>
            <p className="text-[13px] font-medium text-tinta-2 mb-2">¿Cómo trabajás?</p>
            <div role="radiogroup" aria-label="Cómo trabajás" className="grid grid-cols-3 gap-2">
              {EQUIPOS.map((e) => {
                const on = equipo === e.id;
                return (
                  <button key={e.id} type="button" role="radio" aria-checked={on} onClick={() => setEquipo(e.id)}
                    className={cx("flex flex-col items-center text-center gap-1 px-1 py-3.5 rounded-[18px] border bg-tarjeta transition-[border-color,box-shadow,transform] duration-200 active:scale-[0.97]",
                      on ? "border-tinta shadow-[0_0_0_1.5px_var(--color-tinta)]" : "border-linea shadow-card hover:border-gris")}>
                    <Icon3D src={e.icon} size={44} className={cx("transition-transform duration-300 ease-[var(--ease-salida)]", on && "scale-110")} />
                    <span className="text-[14px] font-semibold tracking-[-0.01em] mt-1">{e.t}</span>
                    <span className="text-[12px] text-tinta-3">{e.d}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {paso === 2 && (
        <section className="mt-6">
          <Encabezado paso={2} de={de} icon={ICONO.etiqueta} title={sede ? "¿Qué se ofrece ahí?" : "¿Qué ofrecés?"} text={sede ? `Copiamos los servicios de ${sede.name}. Cambiá lo que sea distinto en esta sede.` : "Te dejamos algunos para arrancar. Cambiá los precios y sacá los que no hagas."} />
          <ul className="mt-6 space-y-2">
            {servicios.map((s, i) => (
              <li key={`${s.name}-${i}`} className="flex items-center gap-3 bg-tarjeta border border-linea shadow-card rounded-[18px] pl-3 pr-1 min-h-[68px] py-2">
                <span className="size-9 rounded-xl bg-hueso grid place-items-center shrink-0"><Icon3D src={icono} size={22} className="!drop-shadow-none" /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium leading-tight line-clamp-2">{s.name}</p>
                  <p className="text-[13px] text-tinta-3">{duration(s.duration_min)}</p>
                </div>
                <MoneyInput value={s.price} aria-label={`Precio de ${s.name}`}
                  onChange={(n) => setServicios(servicios.map((x, j) => (j === i ? { ...x, price: n } : x)))}
                  className="!w-[94px] !h-11 !px-2.5 text-right font-semibold !rounded-xl shrink-0" />
                <IconButton label={`Sacar ${s.name}`} onClick={() => setServicios(servicios.filter((_, j) => j !== i))} className="hover:!text-mal"><Trash2 className="size-[18px]" /></IconButton>
              </li>
            ))}
          </ul>
          {servicios.length === 0 && <p className="text-[14px] text-tinta-3 mt-2">Cargá al menos un servicio para seguir.</p>}
          <div className="mt-4 border border-dashed border-gris/70 rounded-[var(--radius-card)] p-4 space-y-2.5">
            <p className="font-semibold tracking-[-0.01em]">Sumar otro servicio</p>
            <Input value={nuevo.name} onChange={(e) => setNuevo({ ...nuevo, name: e.target.value })} placeholder="Nombre (ej.: Corte de pelo)" aria-label="Nombre del servicio" maxLength={60} />
            <div className="grid grid-cols-2 gap-2">
              <MoneyInput value={nuevo.price} onChange={(n) => setNuevo({ ...nuevo, price: n })} placeholder="Precio" aria-label="Precio" />
              <select value={nuevo.duration_min} onChange={(e) => setNuevo({ ...nuevo, duration_min: Number(e.target.value) })} aria-label="Duración" className={inputCls}>
                {DURS.map((d) => <option key={d} value={d}>{duration(d)}</option>)}
              </select>
            </div>
            <Button variant="secundario" className="w-full" disabled={nuevo.name.trim().length < 2}
              onClick={() => { setServicios([...servicios, { ...nuevo, name: nuevo.name.trim() }]); setNuevo({ name: "", price: 0, duration_min: 30 }); }}>
              <Plus className="size-4" /> Agregar
            </Button>
          </div>
        </section>
      )}

      {paso === 3 && (
        <section className="mt-6">
          <Encabezado paso={3} de={de} icon={ICONO.reloj} title={sede ? "¿Cuándo abre?" : "¿Cuándo atendés?"} text="Tus clientes solo van a poder reservar en estos horarios." />
          <div className="grid grid-cols-2 gap-3 mt-6">
            <Field label="Abrís a las"><Input type="time" className="num text-[18px] font-semibold" value={abre} onChange={(e) => setAbre(e.target.value)} /></Field>
            <Field label="Cerrás a las" error={horarioMal ? "Tiene que ser después de abrir" : null}>
              <Input type="time" className="num text-[18px] font-semibold" value={cierra} onChange={(e) => setCierra(e.target.value)} />
            </Field>
          </div>
          <p className="text-[13px] font-medium text-tinta-2 mt-6 mb-2">Días que abrís</p>
          <div className="grid grid-cols-7 gap-1.5">
            {DIAS.map((d) => {
              const on = dias.includes(d.n);
              return (
                <button key={d.n} type="button" aria-pressed={on} aria-label={d.t}
                  onClick={() => setDias(on ? dias.filter((x) => x !== d.n) : [...dias, d.n])}
                  className={cx("h-12 rounded-2xl font-semibold border transition-[background-color,border-color,color,transform] duration-150 active:scale-90",
                    on ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta border-linea text-tinta-3 hover:border-gris")}>
                  {d.l}
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex items-center gap-3 bg-tarjeta border border-linea shadow-card rounded-[18px] p-4">
            <Icon3D src={ICONO.calendario} size={36} />
            <p className="text-[14px] text-tinta-2">
              {dias.length === 0 ? "Elegí al menos un día." : <>Atendés <b className="text-tinta">{plural(dias.length, "día", "días")}</b> por semana, de <b className="text-tinta num">{abre}</b> a <b className="text-tinta num">{cierra}</b>.</>}
              {" "}Después podés poner horarios distintos por día.
            </p>
          </div>
        </section>
      )}

      {paso === 4 && (
        <section className="mt-6 space-y-4">
          <Encabezado paso={4} de={de} icon={ICONO.celular} title="Últimos detalles" text={sede ? "Aparecen en la web de esta sede. Si querés, los completás después." : "Aparecen en tu web de reservas. Si querés, los completás después."} />
          <Field label="WhatsApp"><Input inputMode="tel" autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="291 123 4567" /></Field>
          <Field label="Instagram"><Input value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@tunegocio" autoCapitalize="none" /></Field>
          <Field label="Dirección"><Input value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Calle 123" autoComplete="street-address" /></Field>
          <div className="tarjeta-tinta rounded-[var(--radius-card)] p-4 flex items-center gap-3.5 !mt-6">
            <span className="size-14 rounded-2xl bg-white/10 grid place-items-center shrink-0"><Icon3D src={icono} size={38} /></span>
            <div className="min-w-0">
              <p className="font-semibold tracking-[-0.01em] truncate">{nombre.trim() || "Tu negocio"}</p>
              <p className="text-[13px] text-white/60 truncate num">{plural(servicios.length, "servicio", "servicios")} · {plural(dias.length, "día", "días")} · {abre} a {cierra}</p>
            </div>
          </div>
        </section>
      )}

      <div className={cx("fixed bottom-0 inset-x-0 z-10 bg-gradient-to-t from-hueso via-hueso/95 to-transparent pt-10 pb-[max(20px,env(safe-area-inset-bottom))] pointer-events-none", !listo && "invisible")}>
        <div className="max-w-[520px] mx-auto px-5 pointer-events-auto">
          {paso === 2 && servicios.length > 0 && (
            <p className="text-center text-[13px] text-tinta-3 mb-2.5 num">{plural(servicios.length, "servicio", "servicios")} · desde {money(Math.min(...servicios.map((s) => s.price)))}</p>
          )}
          {paso < 4 ? (
            <Button size="lg" className="w-full" disabled={!puede} onClick={() => setPaso(paso + 1)}>Continuar <ArrowRight className="size-[18px]" /></Button>
          ) : (
            <Button size="lg" variant="acento" className="w-full" loading={saving} onClick={finalizar}>{sede ? "Crear la sede" : "Crear mi agenda"}</Button>
          )}
        </div>
      </div>
    </main>
  );
}
