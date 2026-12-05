"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Eye, EyeOff } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { ROL, type Rol } from "@/lib/useBusiness";
import { ICONO, rubroIcon } from "@/lib/rubros";
import { Brand, Button, Card, Field, FullMessage, Icon3D, Img, Input, Segmented, Skeleton, btnBase, btnSize, btnVariant, cx } from "@/components/ui";

type Invitacion = { business: string; rubro: string; logo_url: string | null; role: Rol; professional: string | null; estado: "ok" | "usada" | "vencida" };
const PUEDE: Record<Rol, string[]> = {
  dueno: [],
  encargado: ["Ves la agenda de todo el equipo", "Cobrás, anotás gastos y ves la caja", "Cambiás servicios, horarios y la web"],
  profesional: ["Ves y manejás tu agenda", "Cobrás tus turnos", "Tenés a mano a tus clientes"],
};

/** Link de invitación al equipo: /sumate/?c=CODIGO */
export default function Sumate() {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [escrito, setEscrito] = useState("");
  const [inv, setInv] = useState<Invitacion | null | undefined>(undefined); // undefined = cargando, null = no existe
  const [mail, setMail] = useState<string | null>(null); // sesión abierta
  const [modo, setModo] = useState<"registro" | "ingresar">("registro");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ver, setVer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = new URLSearchParams(location.search).get("c")?.trim().toUpperCase() || window.location.pathname.split("/").filter(Boolean)[1]?.toUpperCase() || "";
    setCode(c);
    supabase.auth.getUser().then(({ data }) => setMail(data.user?.email ?? null));
  }, []);
  useEffect(() => {
    if (!code) return;
    setInv(undefined);
    supabase.rpc("public_invite", { p_code: code }).then(({ data }) => setInv((data as Invitacion | null) ?? null));
  }, [code]);

  async function sumarme(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true); setError(null);
    try {
      if (!mail) {
        if (modo === "registro") {
          const { error } = await supabase.auth.signUp({ email: email.trim(), password });
          if (error) throw error;
        }
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setMail(email.trim());
      }
      const { data: sumado, error } = await supabase.rpc("accept_invite", { p_code: code });
      if (error) throw error;
      // si la cuenta ya estaba en otra sede de la marca, el panel abre en la que se acaba de sumar
      const sede = (sumado as { business_id?: string } | null)?.business_id;
      if (sede) { try { localStorage.setItem("sede", sede); } catch {} }
      router.replace("/panel/");
    } catch (err) {
      const m = errorMsg(err);
      setError(m.includes("User already registered") || m.includes("Ya hay una cuenta") ? "Ya hay una cuenta con ese mail. Tocá “Ya tengo cuenta”." : m);
      setLoading(false);
    }
  }

  if (code === null) return null;
  if (!code) return (
    <main className="min-h-dvh max-w-[420px] mx-auto px-5 py-5 flex flex-col">
      <Link href="/" className="inline-flex items-center min-h-11 self-start" aria-label="Volver al inicio"><Brand /></Link>
      <form className="flex-1 flex flex-col justify-center py-8 animate-sube" onSubmit={(e) => { e.preventDefault(); setCode(escrito.trim().toUpperCase()); }}>
        <Icon3D src={ICONO.equipo} size={68} className="mb-5" />
        <h1 className="titulo text-[34px]">Sumate a un equipo</h1>
        <p className="text-tinta-2 mt-2 mb-7">Escribí el código que te pasaron.</p>
        <Field label="Código de invitación"><Input value={escrito} onChange={(e) => setEscrito(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="A3F9C21B07" maxLength={12} autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="num tracking-[0.14em] font-semibold" /></Field>
        <Button type="submit" size="lg" className="w-full mt-6" disabled={escrito.trim().length < 6}>Seguir</Button>
      </form>
    </main>
  );
  if (inv === undefined) return (
    <main className="min-h-dvh max-w-[420px] mx-auto px-5 py-16 space-y-5" aria-busy="true">
      <Skeleton className="size-[72px] !rounded-[20px]" /><Skeleton className="h-9 w-64" /><Skeleton className="h-[220px] !rounded-[22px]" />
      <span className="sr-only" role="status">Cargando…</span>
    </main>
  );
  if (inv === null) return <FullMessage img={ICONO.lupa} title="No encontramos esa invitación" text="Revisá el link o el código. Si sigue sin andar, pedile uno nuevo a quien te invitó."><Link href="/sumate/" className={cx(btnBase, btnSize.md, btnVariant.secundario)}>Escribir el código</Link></FullMessage>;
  if (inv.estado !== "ok") return (
    <FullMessage img={ICONO.reloj} title={inv.estado === "usada" ? "Esta invitación ya se usó" : "Esta invitación venció"}
      text={inv.estado === "usada" ? `Si ya creaste tu cuenta en ${inv.business}, entrá con tu mail.` : `Pedile una nueva a ${inv.business}: valen por 7 días.`}>
      <Link href="/ingresar/" className={cx(btnBase, btnSize.md, btnVariant.primario)}>Ingresar</Link>
    </FullMessage>
  );

  const registro = modo === "registro";
  return (
    <main className="min-h-dvh max-w-[440px] w-full mx-auto px-5 py-5 flex flex-col">
      <Link href="/" className="inline-flex items-center min-h-11 self-start" aria-label="Volver al inicio"><Brand /></Link>
      <div className="flex-1 flex flex-col justify-center py-6 animate-sube">
        <span className="size-[72px] rounded-[22px] bg-tarjeta border border-linea shadow-card grid place-items-center overflow-hidden mb-5">
          {inv.logo_url ? <Img src={inv.logo_url} className="size-full object-cover" /> : <Icon3D src={rubroIcon(inv.rubro)} size={46} />}
        </span>
        <p className="eyebrow">Invitación al equipo</p>
        <h1 className="titulo text-[32px] mt-2">{inv.professional ? `${inv.professional.split(" ")[0]}, sumate a ${inv.business}` : `Sumate a ${inv.business}`}</h1>

        <Card className="p-4 mt-6">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold tracking-[-0.01em]">Entrás como {ROL[inv.role].nombre.toLowerCase()}</p>
            {inv.professional && <span className="text-[13px] text-tinta-3 truncate">Agenda de {inv.professional}</span>}
          </div>
          <ul className="mt-3 space-y-2 text-[14px] text-tinta-2">
            {PUEDE[inv.role].map((t) => <li key={t} className="flex items-center gap-2.5"><span className="size-5 rounded-full bg-ok-suave text-ok grid place-items-center shrink-0"><Check className="size-3" strokeWidth={3} /></span>{t}</li>)}
          </ul>
        </Card>

        {mail ? (
          <div className="mt-6 space-y-3">
            {error && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3 animate-aparece">{error}</p>}
            <Button size="lg" variant="acento" className="w-full" loading={loading} onClick={() => sumarme()}>Sumarme al equipo</Button>
            <p className="text-[13px] text-tinta-3 text-center">
              Entraste como <span className="font-medium text-tinta-2">{mail}</span>.{" "}
              <button type="button" className="font-medium text-tinta underline underline-offset-4 min-h-11" onClick={async () => { await supabase.auth.signOut(); setMail(null); setError(null); }}>Usar otra cuenta</button>
            </p>
          </div>
        ) : (
          <form onSubmit={sumarme} className="space-y-4 mt-6">
            <Segmented label="Tu cuenta" value={modo} onChange={(m) => { setModo(m); setError(null); }}
              options={[{ value: "registro", label: "Crear mi cuenta" }, { value: "ingresar", label: "Ya tengo cuenta" }]} />
            <Field label="Mail">
              <Input type="email" required autoComplete="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@mail.com" />
            </Field>
            <Field label="Contraseña" hint={registro ? "Mínimo 6 caracteres." : undefined}>
              <span className="relative block">
                <Input type={ver ? "text" : "password"} required minLength={6} className="pr-12" autoComplete={registro ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={ver}
                  className="absolute right-1 top-1 size-11 grid place-items-center rounded-xl text-tinta-3 hover:text-tinta">
                  {ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </span>
            </Field>
            {error && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3 animate-aparece">{error}</p>}
            <Button type="submit" size="lg" variant="acento" className="w-full !mt-6" loading={loading}>{registro ? "Crear cuenta y sumarme" : "Entrar y sumarme"}</Button>
          </form>
        )}
      </div>
    </main>
  );
}
