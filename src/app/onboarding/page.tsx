"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, User, Users, UsersRound, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { RUBROS } from "@/lib/rubros";
import { duration, money, slugify } from "@/lib/format";
import { Button, Chip, Field, Input, cx } from "@/components/ui";

type Svc = { name: string; price: number; duration_min: number };
const DIAS = [
  { n: 1, l: "L" }, { n: 2, l: "M" }, { n: 3, l: "X" }, { n: 4, l: "J" }, { n: 5, l: "V" }, { n: 6, l: "S" }, { n: 0, l: "D" },
];
const DURS = [15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120];

export default function Onboarding() {
  const router = useRouter();
  const [paso, setPaso] = useState(0);
  const [rubro, setRubro] = useState("barberia");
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

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/ingresar?modo=registro");
      const { data: m } = await supabase.from("members").select("business_id").eq("user_id", data.user.id).limit(1);
      if (m?.length) router.replace("/panel");
    });
  }, [router]);

  useEffect(() => {
    setServicios(RUBROS.find((r) => r.id === rubro)?.servicios ?? []);
  }, [rubro]);

  const pasos = ["rubro", "nombre", "servicios", "horarios", "detalles"];
  const puede = [true, nombre.trim().length >= 2, servicios.length > 0, dias.length > 0 && cierra > abre, true][paso];

  async function finalizar() {
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Volvé a ingresar");
      const base = slugify(nombre) || "mi-negocio";
      let slug = base.length < 3 ? `${base}-turnos` : base;
      const { data: ya } = await supabase.rpc("public_business", { p_slug: slug });
      if (ya) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

      const { data: b, error } = await supabase.from("businesses").insert({
        owner_id: u.user.id, name: nombre.trim(), slug, rubro, team_size: equipo,
        whatsapp: whatsapp.trim() || null, instagram: instagram.replace("@", "").trim() || null, address: direccion.trim() || null,
      }).select("id").single();
      if (error) throw error;

      const r1 = await supabase.from("professionals").insert({ business_id: b.id, user_id: u.user.id, name: tuNombre.trim() || nombre.trim() });
      if (r1.error) throw r1.error;
      const r2 = await supabase.from("services").insert(servicios.map((s, i) => ({ ...s, business_id: b.id, sort: i })));
      if (r2.error) throw r2.error;
      const r3 = await supabase.from("business_hours").insert(dias.map((d) => ({ business_id: b.id, weekday: d, opens: abre, closes: cierra })));
      if (r3.error) throw r3.error;

      router.replace("/panel?bienvenida=1");
    } catch (e) {
      toast.error(errorMsg(e));
      setSaving(false);
    }
  }

  return (
    <main className="min-h-dvh max-w-md mx-auto px-5 pt-4 pb-32">
      <div className="flex items-center gap-3 h-12">
        {paso > 0 && (
          <button onClick={() => setPaso(paso - 1)} className="size-10 -ml-2 grid place-items-center rounded-full hover:bg-white" aria-label="Volver">
            <ArrowLeft className="size-5" />
          </button>
        )}
        <div className="flex-1 flex gap-1.5">
          {pasos.map((p, i) => <div key={p} className={cx("h-1 flex-1 rounded-full", i <= paso ? "bg-acento" : "bg-linea")} />)}
        </div>
      </div>

      {paso === 0 && (
        <section className="mt-8">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-acento">Tu negocio</p>
          <h1 className="text-[28px] font-semibold tracking-tight mt-1">¿A qué te dedicás?</h1>
          <div className="flex flex-wrap gap-2 mt-6">
            {RUBROS.map((r) => <Chip key={r.id} active={rubro === r.id} onClick={() => setRubro(r.id)}>{r.label}</Chip>)}
          </div>
          <h2 className="text-[17px] font-semibold mt-10 mb-3">¿Cómo trabajás?</h2>
          <div className="space-y-2">
            {[
              { id: "solo", i: User, t: "Trabajo por mi cuenta", d: "Mi agenda y mi actividad." },
              { id: "chico", i: Users, t: "Somos 2 o 3 personas", d: "Hasta 3 integrantes, incluyéndote." },
              { id: "grande", i: UsersRound, t: "Somos 4 o más", d: "La operación de todo el local." },
            ].map(({ id, i: I, t, d }) => (
              <button key={id} onClick={() => setEquipo(id)}
                className={cx("w-full flex gap-4 items-center text-left p-4 rounded-2xl border bg-white transition",
                  equipo === id ? "border-tinta ring-1 ring-tinta" : "border-linea")}>
                <I className="size-5 text-tinta-2" />
                <span><span className="block font-medium">{t}</span><span className="block text-[14px] text-gris">{d}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {paso === 1 && (
        <section className="mt-8 space-y-5">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-acento">Tu espacio</p>
            <h1 className="text-[28px] font-semibold tracking-tight mt-1">¿Cómo se llama tu negocio?</h1>
          </div>
          <Field label="Nombre del negocio" hint={nombre ? `Tu link va a ser: …/${slugify(nombre)}` : undefined}>
            <Input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Guardiola Cuts" />
          </Field>
          <Field label="Tu nombre" hint="Así te ven tus clientes al elegir con quién atenderse.">
            <Input value={tuNombre} onChange={(e) => setTuNombre(e.target.value)} placeholder="Ej.: Ale" />
          </Field>
        </section>
      )}

      {paso === 2 && (
        <section className="mt-8">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-acento">Servicios</p>
          <h1 className="text-[28px] font-semibold tracking-tight mt-1">¿Qué ofrecés?</h1>
          <p className="text-tinta-2 mt-1">Te dejamos algunos para arrancar. Cambiá precios y sacá los que no hagas.</p>
          <ul className="mt-6 space-y-2">
            {servicios.map((s, i) => (
              <li key={i} className="flex items-center gap-3 bg-white border border-linea rounded-2xl p-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{s.name}</p>
                  <p className="text-[13px] text-gris">{duration(s.duration_min)}</p>
                </div>
                <input inputMode="numeric" value={s.price || ""} placeholder="$"
                  onChange={(e) => setServicios(servicios.map((x, j) => j === i ? { ...x, price: Number(e.target.value.replace(/\D/g, "")) } : x))}
                  className="num w-24 h-10 rounded-lg border border-linea px-3 text-right" aria-label={`Precio de ${s.name}`} />
                <button onClick={() => setServicios(servicios.filter((_, j) => j !== i))} className="size-9 grid place-items-center text-gris hover:text-mal" aria-label="Sacar">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5 bg-white border border-dashed border-linea rounded-2xl p-4 space-y-3">
            <p className="font-medium">Agregar servicio</p>
            <Input value={nuevo.name} onChange={(e) => setNuevo({ ...nuevo, name: e.target.value })} placeholder="Nombre (ej.: Corte de pelo)" />
            <div className="grid grid-cols-2 gap-2">
              <Input inputMode="numeric" value={nuevo.price || ""} onChange={(e) => setNuevo({ ...nuevo, price: Number(e.target.value.replace(/\D/g, "")) })} placeholder="Precio" />
              <select value={nuevo.duration_min} onChange={(e) => setNuevo({ ...nuevo, duration_min: Number(e.target.value) })}
                className="h-12 rounded-xl bg-white border border-linea px-3">
                {DURS.map((d) => <option key={d} value={d}>{duration(d)}</option>)}
              </select>
            </div>
            <Button variant="secundario" className="w-full" disabled={!nuevo.name.trim()}
              onClick={() => { setServicios([...servicios, { ...nuevo, name: nuevo.name.trim() }]); setNuevo({ name: "", price: 0, duration_min: 30 }); }}>
              <Plus className="size-4" /> Agregar
            </Button>
          </div>
        </section>
      )}

      {paso === 3 && (
        <section className="mt-8">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-acento">Horarios</p>
          <h1 className="text-[28px] font-semibold tracking-tight mt-1">¿Cuándo abrís?</h1>
          <div className="grid grid-cols-2 gap-3 mt-6">
            <Field label="Abrís"><Input type="time" value={abre} onChange={(e) => setAbre(e.target.value)} /></Field>
            <Field label="Cerrás"><Input type="time" value={cierra} onChange={(e) => setCierra(e.target.value)} /></Field>
          </div>
          <p className="text-[13px] font-medium text-tinta-2 mt-6 mb-2">Días que abrís</p>
          <div className="flex gap-2">
            {DIAS.map((d) => (
              <button key={d.n} onClick={() => setDias(dias.includes(d.n) ? dias.filter((x) => x !== d.n) : [...dias, d.n])}
                className={cx("size-11 rounded-full font-medium border", dias.includes(d.n) ? "bg-tinta text-white border-tinta" : "bg-white border-linea")}>
                {d.l}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-gris mt-4">Después podés poner horarios distintos por día desde Ajustes.</p>
        </section>
      )}

      {paso === 4 && (
        <section className="mt-8 space-y-4">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-acento">Último paso</p>
            <h1 className="text-[28px] font-semibold tracking-tight mt-1">Últimos detalles</h1>
            <p className="text-tinta-2 mt-1">Se muestran en tu web de reservas. Es opcional.</p>
          </div>
          <Field label="WhatsApp"><Input inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="291 123 4567" /></Field>
          <Field label="Instagram"><Input value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@tunegocio" /></Field>
          <Field label="Dirección"><Input value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Calle 123" /></Field>
        </section>
      )}

      <div className="fixed bottom-0 inset-x-0 bg-gradient-to-t from-hueso via-hueso to-transparent pt-8 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="max-w-md mx-auto px-5">
          {paso < 4 ? (
            <Button size="lg" className="w-full" disabled={!puede} onClick={() => setPaso(paso + 1)}>Continuar</Button>
          ) : (
            <Button size="lg" className="w-full" loading={saving} onClick={finalizar}>Finalizar y activar</Button>
          )}
          {paso === 2 && servicios.length > 0 && (
            <p className="text-center text-[13px] text-gris mt-2 num">{servicios.length} servicios · desde {money(Math.min(...servicios.map((s) => s.price)))}</p>
          )}
        </div>
      </div>
    </main>
  );
}
