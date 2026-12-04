"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { supabase, errorMsg } from "@/lib/supabase";
import { APP_NAME } from "@/lib/brand";
import { Button, Field, Input } from "@/components/ui";

function Form() {
  const router = useRouter();
  const params = useSearchParams();
  const [modo, setModo] = useState<"ingresar" | "registro">(params.get("modo") === "registro" ? "registro" : "ingresar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (modo === "registro") {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        const { error: e2 } = await supabase.auth.signInWithPassword({ email, password });
        if (e2) throw e2;
        router.replace("/onboarding");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/panel");
      }
    } catch (err) {
      toast.error(errorMsg(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh max-w-sm mx-auto px-5 py-8 flex flex-col">
      <Link href="/" className="text-[20px] font-semibold tracking-tight">{APP_NAME}<span className="text-acento">.</span></Link>
      <div className="flex-1 flex flex-col justify-center">
        <h1 className="text-[30px] font-semibold tracking-tight leading-tight">
          {modo === "registro" ? "Creá tu cuenta" : "Entrá a tu negocio"}
        </h1>
        <p className="text-tinta-2 mt-2 mb-8">
          {modo === "registro" ? "15 días gratis, sin tarjeta." : "Con el mail y la contraseña que usaste."}
        </p>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Mail"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vos@mail.com" /></Field>
          <Field label="Contraseña" hint={modo === "registro" ? "Mínimo 6 caracteres." : undefined}>
            <Input type="password" required minLength={6} autoComplete={modo === "registro" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" className="w-full !mt-6" loading={loading}>
            {modo === "registro" ? "Crear cuenta" : "Ingresar"}
          </Button>
        </form>
        <button onClick={() => setModo(modo === "registro" ? "ingresar" : "registro")} className="mt-6 text-[15px] text-tinta-2">
          {modo === "registro" ? "¿Ya tenés cuenta? " : "¿Todavía no tenés cuenta? "}
          <span className="text-tinta font-medium underline underline-offset-4">{modo === "registro" ? "Ingresá" : "Creala gratis"}</span>
        </button>
      </div>
    </main>
  );
}

export default function Page() {
  return <Suspense><Form /></Suspense>;
}
