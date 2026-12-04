"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { ICONO, RUBROS } from "@/lib/rubros";
import { Brand, Button, Field, Icon3D, Input, Segmented } from "@/components/ui";

function Form() {
  const router = useRouter();
  const params = useSearchParams();
  const [modo, setModo] = useState<"ingresar" | "registro">(params.get("modo") === "registro" ? "registro" : "ingresar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ver, setVer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const registro = modo === "registro";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      if (registro) {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        const { error: e2 } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (e2) throw e2;
        router.replace("/onboarding");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        router.replace("/panel");
      }
    } catch (err) {
      setError(errorMsg(err));
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1fr_1.05fr]">
      <main className="min-h-dvh max-w-[420px] w-full mx-auto px-5 py-5 flex flex-col">
        <Link href="/" className="inline-flex items-center min-h-11 self-start" aria-label="Volver al inicio"><Brand /></Link>
        <div className="flex-1 flex flex-col justify-center py-8 animate-sube">
          <Icon3D src={registro ? ICONO.cohete : ICONO.hola} size={68} className="mb-5" key={modo} />
          <h1 className="titulo text-[34px]">{registro ? "Creá tu cuenta" : "Hola de nuevo"}</h1>
          <p className="text-tinta-2 mt-2 mb-7">{registro ? "15 días gratis, sin tarjeta." : "Entrá con tu mail y tu contraseña."}</p>
          <Segmented label="Qué querés hacer" value={modo} onChange={(m) => { setModo(m); setError(null); }}
            options={[{ value: "ingresar", label: "Ingresar" }, { value: "registro", label: "Crear cuenta" }]} />
          <form onSubmit={submit} className="space-y-4 mt-5">
            <Field label="Mail">
              <Input type="email" required autoComplete="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@mail.com" />
            </Field>
            <Field label="Contraseña" hint={registro ? "Mínimo 6 caracteres." : undefined}>
              <span className="relative block">
                <Input type={ver ? "text" : "password"} required minLength={6} className="pr-12" autoComplete={registro ? "new-password" : "current-password"}
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={ver}
                  className="absolute right-1 top-1 size-11 grid place-items-center rounded-xl text-tinta-3 hover:text-tinta">
                  {ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </span>
            </Field>
            {error && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3 animate-aparece">{error}</p>}
            <Button type="submit" size="lg" className="w-full !mt-6" loading={loading}>
              {registro ? "Crear cuenta" : "Ingresar"}
            </Button>
          </form>
        </div>
      </main>

      <aside className="hidden lg:flex tarjeta-tinta m-3 rounded-[32px] p-12 flex-col justify-between overflow-hidden" aria-hidden>
        <div className="grid grid-cols-4 gap-4 max-w-[420px]">
          {RUBROS.map((r, i) => (
            <span key={r.id} style={{ "--i": i } as React.CSSProperties} className="escalona aspect-square rounded-[24px] bg-white/[0.07] border border-white/10 grid place-items-center">
              <Icon3D src={r.icon} size={52} />
            </span>
          ))}
        </div>
        <div>
          <p className="text-[44px] font-semibold tracking-[-0.045em] leading-[1.02] max-w-md text-balance">Menos mensajes. Más turnos<span className="text-acento">.</span></p>
          <p className="text-white/60 mt-4 max-w-sm">Tu link de reservas, tu agenda y tu caja, en una sola app.</p>
        </div>
      </aside>
    </div>
  );
}

export default function Page() {
  return <Suspense><Form /></Suspense>;
}
