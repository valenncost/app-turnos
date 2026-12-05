"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, CalendarClock, CalendarPlus, CalendarX2, CheckCheck, CreditCard, Hourglass, PackageMinus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/lib/useBusiness";
import { dayShort, localDate, timeOf } from "@/lib/format";
import { ICONO } from "@/lib/rubros";
import { APP_NAME } from "@/lib/brand";
import { Empty, Sheet, cx, useAncho } from "./ui";

/* ---------- Avisos en la app (migración 0005): los crea la base y llegan en vivo ---------- */
export type Aviso = {
  id: string; business_id: string; kind: "reserva" | "cancelacion" | "reprogramacion" | "stock" | "prueba" | "plan" | string;
  title: string; body: string | null; data: { starts_at?: string; appointment_id?: string; product_id?: string } | null;
  read_at: string | null; created_at: string;
};
const ICONOS: Record<string, { icon: typeof Bell; clase: string }> = {
  reserva: { icon: CalendarPlus, clase: "bg-ok-suave text-ok" },
  cancelacion: { icon: CalendarX2, clase: "bg-mal-suave text-mal" },
  reprogramacion: { icon: CalendarClock, clase: "bg-cielo-suave text-cielo" },
  stock: { icon: PackageMinus, clase: "bg-alerta-suave text-alerta" },
  prueba: { icon: Hourglass, clase: "bg-alerta-suave text-alerta" },
  plan: { icon: CreditCard, clase: "bg-lila-suave text-lila" },
};
const destino = (a: Aviso) =>
  a.kind === "stock" ? "/panel/productos/"
    : a.kind === "prueba" || a.kind === "plan" ? "/panel/plan/"
    : a.data?.starts_at ? `/panel/agenda/?dia=${localDate(new Date(a.data.starts_at))}` : "/panel/agenda/";

/** "recién", "hace 5 min", "hace 3 h", "ayer", "4 dic" */
export function hace(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  if (min < 60 * 24 && localDate(new Date(iso)) === localDate()) return `hace ${Math.floor(min / 60)} h`;
  if (localDate(new Date(iso)) === localDate(new Date(Date.now() - 86400000))) return `ayer ${timeOf(iso)}`;
  return dayShort(iso);
}

type Ctx = {
  avisos: Aviso[]; sinLeer: number; listo: boolean;
  leer: (ids?: string[]) => void;
  /** permiso de las notificaciones del navegador: "no" si el navegador no las tiene */
  permiso: NotificationPermission | "no"; pedirPermiso: () => void;
};
const AvisosCtx = createContext<Ctx>({ avisos: [], sinLeer: 0, listo: false, leer: () => {}, permiso: "no", pedirPermiso: () => {} });
export const useAvisos = () => useContext(AvisosCtx);
let canales = 0;

export function AvisosProvider({ children }: { children: React.ReactNode }) {
  const { business, user } = useBusiness();
  const bid = business?.id, uid = user?.id;
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [listo, setListo] = useState(false);
  const [permiso, setPermiso] = useState<Ctx["permiso"]>("no");

  const cargar = useCallback(async () => {
    if (!bid || !uid) return;
    const { data } = await supabase.from("notifications").select("id,business_id,kind,title,body,data,read_at,created_at")
      .eq("business_id", bid).eq("user_id", uid).order("created_at", { ascending: false }).limit(40);
    setAvisos((data ?? []) as Aviso[]); // si la tabla todavía no existe, queda vacío
    setListo(true);
  }, [bid, uid]);

  useEffect(() => { setPermiso(typeof Notification === "undefined" ? "no" : Notification.permission); }, []);
  useEffect(() => {
    if (!bid || !uid) return;
    cargar();
    const canal = supabase.channel(`avisos:${uid}:${++canales}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, (p) => {
        const a = p.new as Aviso;
        if (a.business_id !== bid) return;
        setAvisos((l) => (l.some((x) => x.id === a.id) ? l : [a, ...l].slice(0, 40)));
        const oculta = document.visibilityState !== "visible";
        // la reserva nueva ya tiene su cartel (layout del panel); el resto se avisa acá
        if (!oculta && a.kind !== "reserva") toast(a.title, { description: a.body ?? undefined, duration: 6000 });
        if (oculta && typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            const n = new Notification(a.title, { body: a.body ?? undefined, icon: "/icon.svg", tag: a.id });
            n.onclick = () => { window.focus(); n.close(); };
          } catch {} // algunos celus solo las permiten desde un service worker
        }
      })
      .subscribe();
    const alVolver = () => { if (document.visibilityState === "visible") cargar(); };
    document.addEventListener("visibilitychange", alVolver);
    return () => { document.removeEventListener("visibilitychange", alVolver); supabase.removeChannel(canal); };
  }, [bid, uid, cargar]);

  const leer = useCallback((ids?: string[]) => {
    if (!bid) return;
    const ahora = new Date().toISOString();
    setAvisos((l) => l.map((a) => (!a.read_at && (!ids || ids.includes(a.id)) ? { ...a, read_at: ahora } : a)));
    supabase.rpc("mark_notifications_read", { p_business: bid, p_ids: ids ?? null }).then(() => {});
  }, [bid]);

  const pedirPermiso = useCallback(() => {
    if (typeof Notification === "undefined") return;
    Notification.requestPermission().then((p) => {
      setPermiso(p);
      if (p === "granted") toast.success("Listo: te avisamos también con la app en segundo plano");
    }).catch(() => {});
  }, []);

  return <AvisosCtx.Provider value={{ avisos, sinLeer: avisos.filter((a) => !a.read_at).length, listo, leer, permiso, pedirPermiso }}>{children}</AvisosCtx.Provider>;
}

function Lista({ onIr }: { onIr: (a: Aviso) => void }) {
  const { avisos, sinLeer, leer, permiso, pedirPermiso } = useAvisos();
  return (
    <div>
      {permiso === "default" && (
        <div className="flex items-center gap-3 rounded-[14px] bg-hueso-2/70 pl-3.5 pr-1.5 py-1.5 mb-2">
          <BellRing className="size-[18px] text-tinta-2 shrink-0" />
          <p className="flex-1 text-[13px] leading-snug text-tinta-2">Enterate aunque tengas {APP_NAME} en otra pestaña.</p>
          <button type="button" onClick={pedirPermiso} className="h-11 px-3.5 rounded-[10px] bg-tarjeta border border-linea text-[13px] font-semibold whitespace-nowrap transition-[border-color,transform] hover:border-gris active:scale-[0.97]">Activar</button>
        </div>
      )}
      {sinLeer > 0 && (
        <div className="flex items-center justify-between gap-3 mb-1">
          <p className="text-[13px] text-tinta-3 num">{sinLeer === 1 ? "1 sin leer" : `${sinLeer} sin leer`}</p>
          <button type="button" onClick={() => leer()} className="h-11 -mr-2 px-2.5 rounded-[10px] inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-tinta-2 hover:bg-hueso-2 hover:text-tinta transition-colors">
            <CheckCheck className="size-4" /> Marcar todo como leído
          </button>
        </div>
      )}
      {avisos.length === 0 ? (
        <Empty img={ICONO.campana} title="No tenés avisos" text="Acá te avisamos de reservas nuevas, cambios de tus clientes y stock bajo." />
      ) : (
        <>
          <ul className="-mx-2">
            {avisos.map((a) => {
              const k = ICONOS[a.kind] ?? { icon: Bell, clase: "bg-hueso-2 text-tinta-2" };
              const I = k.icon;
              return (
                <li key={a.id}>
                  <button type="button" onClick={() => onIr(a)}
                    className="w-full flex items-start gap-3 text-left px-2 py-2.5 min-h-[60px] rounded-[14px] transition-colors duration-150 hover:bg-hueso-2/60 active:bg-hueso-2">
                    <span className={cx("size-10 rounded-[12px] grid place-items-center shrink-0", k.clase)}><I className="size-[18px]" /></span>
                    <span className="flex-1 min-w-0">
                      <span className={cx("block text-[14.5px] leading-snug tracking-[-0.01em]", a.read_at ? "font-medium text-tinta-2" : "font-semibold")}>{a.title}</span>
                      {a.body && <span className="block text-[13px] leading-snug text-tinta-3 mt-0.5">{a.body}</span>}
                      <span className="block text-[12px] text-tinta-3 mt-1 num">{hace(a.created_at)}</span>
                    </span>
                    {!a.read_at && <span aria-label="Sin leer" className="size-2 rounded-full bg-acento shrink-0 mt-2" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** La campanita: en escritorio abre un panel flotante; en el celu, una hoja */
export function Campana({ className }: { className?: string }) {
  const router = useRouter();
  const { sinLeer, leer } = useAvisos();
  const [abierta, setAbierta] = useState(false);
  const ancho = useAncho(1024);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierta || !ancho) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierta(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierta(false); };
    document.addEventListener("mousedown", fuera); window.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", fuera); window.removeEventListener("keydown", tecla); };
  }, [abierta, ancho]);
  const ir = (a: Aviso) => { leer([a.id]); setAbierta(false); router.push(destino(a)); };
  const etiqueta = sinLeer ? `Avisos: ${sinLeer} sin leer` : "Avisos";
  return (
    <div ref={caja} className={cx("relative shrink-0", className)}>
      <button type="button" onClick={() => setAbierta((v) => !v)} aria-label={etiqueta} title={etiqueta} aria-expanded={abierta} aria-haspopup="dialog"
        className={cx("relative size-11 grid place-items-center rounded-[13px] border border-linea bg-tarjeta text-tinta-2 shadow-card transition-[transform,border-color,color] duration-150 hover:border-gris hover:text-tinta active:scale-90", abierta && "!border-tinta !text-tinta")}>
        <Bell className="size-[19px]" strokeWidth={sinLeer ? 2.2 : 1.9} />
        {sinLeer > 0 && (
          <span key={sinLeer} className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-acento text-tinta text-[11px] font-bold num grid place-items-center border-2 border-hueso animate-pop">{sinLeer > 9 ? "9+" : sinLeer}</span>
        )}
      </button>
      {ancho ? abierta && (
        <div role="dialog" aria-label="Avisos" className="absolute z-50 right-0 top-[52px] w-[388px] max-h-[min(620px,calc(100dvh-96px))] overflow-y-auto overscroll-contain bg-tarjeta border border-linea rounded-[20px] shadow-flota p-4 animate-aparece">
          <p className="subtitulo mb-2.5">Avisos</p>
          <Lista onIr={ir} />
        </div>
      ) : (
        <Sheet open={abierta} onClose={() => setAbierta(false)} title="Avisos"><Lista onIr={ir} /></Sheet>
      )}
    </div>
  );
}
