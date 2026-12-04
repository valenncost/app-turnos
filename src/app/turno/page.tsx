"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarX, MapPin, MessageCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { dayLong, money, timeOf, STATUS_LABEL } from "@/lib/format";
import { Button, Card, StatusPill } from "@/components/ui";

type Turno = {
  service: string; price: number; starts_at: string; ends_at: string; status: string; professional: string;
  business: string; slug: string; address: string | null; whatsapp: string | null; cancel_limit_hours: number;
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
    if (error) return setErr(error.message);
    load(token);
  }

  if (notFound) return (
    <main className="min-h-dvh grid place-items-center p-6 text-center">
      <div><p className="text-[22px] font-semibold">No encontramos este turno</p><p className="text-gris mt-1">Revisá el link.</p></div>
    </main>
  );
  if (!t) return <main className="min-h-dvh grid place-items-center"><span className="size-6 rounded-full border-2 border-tinta border-t-transparent animate-spin" /></main>;

  const wa = t.whatsapp ? `https://wa.me/${t.whatsapp.replace(/\D/g, "").replace(/^0/, "549")}` : null;
  const activo = t.status === "reservado" || t.status === "confirmado";
  const futuro = new Date(t.starts_at) > new Date();

  return (
    <main className="min-h-dvh max-w-md mx-auto px-5 py-10 space-y-6">
      <header>
        <p className="text-[13px] text-gris">Mi turno en</p>
        <h1 className="text-[28px] font-semibold tracking-tight">{t.business}</h1>
      </header>
      <Card className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-[18px]">{t.service}</p>
            <p className="text-tinta-2">con {t.professional}</p>
          </div>
          <StatusPill status={t.status} />
        </div>
        <div className="pt-3 border-t border-linea">
          <p className="capitalize">{dayLong(t.starts_at)}</p>
          <p className="num text-[32px] font-semibold tracking-tight leading-tight">{timeOf(t.starts_at)}</p>
          <p className="text-[14px] text-gris num">{money(t.price)}</p>
        </div>
        {t.address && <p className="text-[14px] text-tinta-2 flex items-center gap-1"><MapPin className="size-4" />{t.address}</p>}
      </Card>

      {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full bg-white border border-linea font-medium"><MessageCircle className="size-4" /> Escribirle al local</a>}

      {activo && futuro && (confirm ? (
        <Card className="p-4 space-y-3">
          <p className="font-medium">¿Cancelás el turno?</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secundario" onClick={() => setConfirm(false)}>No</Button>
            <Button variant="peligro" loading={busy} onClick={cancelar}>Sí, cancelar</Button>
          </div>
        </Card>
      ) : (
        <Button variant="fantasma" className="w-full text-mal" onClick={() => setConfirm(true)}><CalendarX className="size-4" /> Cancelar turno</Button>
      ))}
      {err && <p className="text-[14px] text-mal text-center">{err}</p>}
      {activo && futuro && <p className="text-[13px] text-gris text-center">Podés cancelar hasta {t.cancel_limit_hours} hs antes.</p>}
      {t.status === "cancelado" && <p className="text-center text-tinta-2">Este turno está {STATUS_LABEL.cancelado.toLowerCase()}.</p>}

      <Link href={`/r/${t.slug}`} className="block text-center text-[14px] underline underline-offset-4 text-tinta-2">Sacar otro turno</Link>
    </main>
  );
}
