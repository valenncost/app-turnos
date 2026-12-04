"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, MessageCircle } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { dayLong, money, timeOf, waLink } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { Brand, Button, Card, FullMessage, Icon3D, Skeleton, StatusPill, btnBase, btnSize, btnVariant, cx } from "@/components/ui";

type Turno = {
  service: string; price: number; starts_at: string; ends_at: string; status: string; professional: string;
  business: string; slug: string; address: string | null; whatsapp: string | null; cancel_limit_hours: number;
};

const ESTADO: Record<string, { icon: string; t: string; d: string }> = {
  reservado: { icon: ICONO.cronometro, t: "Falta que te lo confirmen", d: "Te avisan apenas lo acepten." },
  confirmado: { icon: ICONO.check, t: "Tu turno está confirmado", d: "Te esperamos." },
  completado: { icon: ICONO.estrella, t: "Ya te atendieron", d: "¡Gracias por venir!" },
  cancelado: { icon: ICONO.zzz, t: "Este turno está cancelado", d: "Si querés, sacá otro cuando te quede bien." },
  no_asistio: { icon: ICONO.zzz, t: "No llegaste a este turno", d: "Podés sacar otro cuando quieras." },
};

export default function MiTurno() {
  const [token, setToken] = useState<string | null>(null);
  const [t, setT] = useState<Turno | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function load(tk: string) {
    const { data } = await supabase.rpc("public_my_appointment", { p_token: tk });
    if (!data) setNotFound(true); else setT(data as Turno);
  }
  useEffect(() => {
    const tk = window.location.pathname.split("/").filter(Boolean)[1] ?? new URLSearchParams(location.search).get("t");
    if (!tk || !/^[0-9a-f-]{36}$/i.test(tk)) { setNotFound(true); return; }
    setToken(tk); load(tk);
  }, []);

  async function cancelar() {
    if (!token) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.rpc("public_cancel", { p_token: token });
    setBusy(false); setConfirm(false);
    if (error) return setErr(error.message.length < 140 && !error.message.includes("fetch") ? error.message : errorMsg(error));
    load(token);
  }

  if (notFound) return <FullMessage img={ICONO.lupa} title="No encontramos este turno" text="Revisá el link: puede que esté incompleto." />;
  if (!t) return (
    <main className="min-h-dvh max-w-[480px] mx-auto px-5 py-10 space-y-5" aria-busy="true">
      <Skeleton className="size-[72px] !rounded-[20px]" /><Skeleton className="h-9 w-64" /><Skeleton className="h-[280px] !rounded-[22px]" />
      <span className="sr-only" role="status">Cargando…</span>
    </main>
  );

  const wa = waLink(t.whatsapp, `Hola! Te escribo por mi turno de ${t.service} del ${dayLong(t.starts_at)} a las ${timeOf(t.starts_at)}.`);
  const activo = t.status === "reservado" || t.status === "confirmado";
  const futuro = new Date(t.starts_at) > new Date();
  const e = ESTADO[t.status] ?? ESTADO.confirmado;

  return (
    <main className="min-h-dvh max-w-[480px] mx-auto px-5 py-10">
      <div className="animate-sube space-y-6">
        <header>
          <Icon3D src={e.icon} size={72} className="animate-pop mb-5" key={t.status} />
          <p className="eyebrow">Tu turno en {t.business}</p>
          <h1 className="titulo mt-2">{e.t}</h1>
          <p className="text-tinta-2 mt-2">{e.d}</p>
        </header>

        <Card className="overflow-hidden">
          <div className={cx("p-5 flex items-start justify-between gap-3", activo ? "tarjeta-tinta" : "bg-hueso-2 text-tinta-2")}>
            <div>
              <p className={cx("text-[13px] first-letter:uppercase", activo ? "text-white/60" : "text-tinta-3")}>{dayLong(t.starts_at)}</p>
              <p className={cx("num text-[48px] font-semibold tracking-[-0.04em] leading-none mt-1.5", !activo && t.status !== "completado" && "line-through decoration-2")}>{timeOf(t.starts_at)}</p>
            </div>
            <StatusPill status={t.status} />
          </div>
          <dl className="p-5 space-y-3 text-[15px]">
            <div className="flex justify-between gap-4"><dt className="text-tinta-3">Servicio</dt><dd className="font-medium text-right">{t.service}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-tinta-3">Con</dt><dd className="font-medium text-right">{t.professional}</dd></div>
            {t.address && <div className="flex justify-between gap-4"><dt className="text-tinta-3">Dónde</dt><dd className="font-medium text-right flex items-center gap-1"><MapPin className="size-4 text-tinta-3" />{t.address}</dd></div>}
            <div className="flex justify-between gap-4 pt-3 border-t border-linea"><dt className="text-tinta-3">Precio</dt><dd className="num font-semibold text-right">{money(t.price)}</dd></div>
          </dl>
        </Card>

        {err && <p role="alert" className="text-[14px] text-mal bg-mal-suave rounded-xl px-4 py-3">{err}</p>}

        <div className="space-y-2">
          {wa && <a href={wa} target="_blank" rel="noreferrer" className={cx(btnBase, btnSize.lg, btnVariant.secundario, "w-full")}><MessageCircle className="size-[18px]" /> Escribirle al local</a>}
          {!activo && <Link href={`/r/${t.slug}`} className={cx(btnBase, btnSize.lg, btnVariant.primario, "w-full")}>Sacar otro turno</Link>}
          {activo && futuro && (confirm ? (
            <Card className="p-4 space-y-3 animate-aparece">
              <p className="font-semibold text-center">¿Seguro que lo cancelás?</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secundario" onClick={() => setConfirm(false)}>No, lo dejo</Button>
                <Button variant="peligro" loading={busy} onClick={cancelar}>Sí, cancelar</Button>
              </div>
            </Card>
          ) : (
            <Button variant="fantasma" className="w-full text-mal" onClick={() => setConfirm(true)}>Cancelar turno</Button>
          ))}
        </div>
        {activo && futuro && (
          <p className="text-[13px] text-tinta-3 text-center">
            {t.cancel_limit_hours > 0 ? `Podés cancelarlo hasta ${t.cancel_limit_hours} h antes.` : "Podés cancelarlo hasta último momento."}
          </p>
        )}
        {activo && <Link href={`/r/${t.slug}`} className="flex items-center justify-center min-h-11 text-[14px] font-medium text-tinta-2 underline underline-offset-4 hover:text-tinta">Sacar otro turno</Link>}
      </div>
      <p className="text-center text-[12px] text-tinta-3 pt-10">Reservas con <Brand className="!text-[13px] text-tinta" /></p>
    </main>
  );
}
