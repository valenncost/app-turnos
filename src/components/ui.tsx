"use client";
import clsx from "clsx";
import Link from "next/link";
import { ArrowLeft, Minus, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { APP_NAME } from "@/lib/brand";

export const cx = clsx;

/* ---------- Marca ---------- */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cx("text-[21px] font-semibold tracking-[-0.04em]", className)}>
      {APP_NAME}<span className="text-acento">.</span>
    </span>
  );
}

/* ---------- Ícono 3D (Fluent Emoji) ---------- */
export function Icon3D({ src, size = 56, className, alt = "" }: { src: string; size?: number; className?: string; alt?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={size} height={size} draggable={false} aria-hidden={alt ? undefined : true}
      className={cx("select-none object-contain drop-shadow-[0_6px_10px_rgba(18,18,18,0.12)]", className)} style={{ width: size, height: size }} />
  );
}

/** Foto subida por el negocio (export estático: sin next/image) */
export function Img({ alt = "", className, ...p }: React.ImgHTMLAttributes<HTMLImageElement>) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={alt} draggable={false} decoding="async" {...p} className={cx("select-none", className)} />;
}

/* ---------- Botón ---------- */
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primario" | "acento" | "secundario" | "fantasma" | "peligro";
  size?: "md" | "lg" | "sm";
  loading?: boolean;
};
export const btnBase =
  "relative inline-flex items-center justify-center gap-2 rounded-[var(--radius-boton)] font-semibold tracking-[-0.01em] select-none whitespace-nowrap transition-[transform,background-color,border-color,opacity] duration-150 active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100";
export const btnSize = { lg: "h-14 px-7 text-[16px]", md: "h-12 px-5 text-[15px]", sm: "h-11 px-4 text-[14px]" };
export const btnVariant = {
  primario: "bg-tinta text-sobre hover:bg-tinta-2",
  acento: "bg-acento text-tinta hover:brightness-105",
  secundario: "bg-tarjeta text-tinta border border-linea shadow-card hover:border-gris",
  fantasma: "text-tinta-2 hover:bg-hueso-2",
  peligro: "bg-mal-suave text-mal hover:brightness-[0.97]",
};
export function Button({ variant = "primario", size = "md", loading, className, children, disabled, type = "button", ...p }: BtnProps) {
  return (
    <button {...p} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      className={cx(btnBase, btnSize[size], btnVariant[variant], loading && "!opacity-100", className)}>
      <span className={cx("inline-flex items-center gap-2", loading && "invisible")}>{children}</span>
      {loading && <span className="absolute size-[18px] rounded-full border-2 border-current border-t-transparent animate-spin" />}
    </button>
  );
}

/* ---------- WhatsApp: siempre verde y con su logo ---------- */
export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={cx("size-[18px] shrink-0", className)}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

/** Link a un chat de WhatsApp. `soloIcono` lo deja cuadrado, con el texto solo para lectores de pantalla. */
export function WhatsAppButton({ href, children = "Escribirle por WhatsApp", size = "md", soloIcono, className }: {
  href: string; children?: React.ReactNode; size?: "sm" | "md" | "lg"; soloIcono?: boolean; className?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" aria-label={soloIcono && typeof children === "string" ? children : undefined} title={soloIcono && typeof children === "string" ? children : undefined}
      className={cx(btnBase, btnSize[size], "bg-whatsapp text-white hover:bg-whatsapp-2", soloIcono && "!px-0 aspect-square shrink-0", className)}>
      <WhatsAppIcon className={size === "lg" || soloIcono ? "size-5" : undefined} />
      {!soloIcono && children}
    </a>
  );
}

/** Botón cuadrado solo con ícono (44px mínimo) */
export function IconButton({ label, className, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" {...p} aria-label={label} title={label}
      className={cx("size-11 shrink-0 grid place-items-center rounded-[var(--radius-boton)] text-tinta-2 transition-[transform,background-color,color] duration-150 hover:bg-hueso-2 hover:text-tinta active:scale-90", className)}>
      {children}
    </button>
  );
}

/* ---------- Formularios ---------- */
export function Field({ label, hint, error, children }: { label: string; hint?: React.ReactNode; error?: string | null; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium text-tinta-2 mb-1.5">{label}</span>
      {children}
      {error ? <span role="alert" className="block text-[13px] text-mal mt-1.5">{error}</span>
        : hint ? <span className="block text-[13px] text-tinta-3 mt-1.5">{hint}</span> : null}
    </label>
  );
}

export const inputCls =
  "w-full h-[52px] rounded-[var(--radius-control)] bg-tarjeta border border-linea px-4 text-tinta outline-none transition-[border-color,box-shadow] duration-150 hover:border-gris focus:border-tinta focus:shadow-[0_0_0_3px_rgba(18,18,18,0.08)] disabled:bg-hueso disabled:text-tinta-3";

export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, p.className)} />;
}

export function Textarea(p: React.ComponentProps<"textarea">) {
  return <textarea rows={3} {...p} className={cx(inputCls, "!h-auto py-3 leading-snug resize-none", p.className)} />;
}

/** Campo de plata: muestra $ 12.000 y devuelve el número */
export function MoneyInput({ value, onChange, className, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number; onChange: (n: number) => void }) {
  return (
    <input {...p} inputMode="numeric" value={value ? "$" + value.toLocaleString("es-AR") : ""} placeholder={p.placeholder ?? "$0"}
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 9)))} className={cx(inputCls, "num", className)} />
  );
}

/** La perilla del interruptor (sin texto). `chico` para listas densas. */
export function Perilla({ on, chico }: { on: boolean; chico?: boolean }) {
  return (
    <span aria-hidden className={cx("rounded-full p-[3px] transition-colors duration-200 shrink-0", chico ? "w-[42px] h-[26px]" : "w-[52px] h-8", on ? "bg-tinta" : "bg-gris/60")}>
      <span className={cx("block rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200 ease-[var(--ease-salida)]",
        chico ? "size-5" : "size-[26px]", on ? "bg-sobre" : "bg-white", on && (chico ? "translate-x-4" : "translate-x-5"))} />
    </span>
  );
}

export function Toggle({ on, onChange, label, hint, chico }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string; chico?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className={cx("w-full flex items-center gap-4 text-left rounded-xl", chico ? "py-2 min-h-11" : "py-3.5 min-h-14")}>
      <span className="flex-1 min-w-0">
        <span className={cx("block font-medium", chico && "text-[15px]")}>{label}</span>
        {hint && <span className="block text-[13px] text-tinta-3 mt-0.5">{hint}</span>}
      </span>
      <Perilla on={on} chico={chico} />
    </button>
  );
}

/** Select con el mismo aspecto que un Input */
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls, "appearance-none bg-no-repeat bg-[right_14px_center] pr-10 bg-[length:16px] bg-[image:var(--flecha-select)]", className)}>{children}</select>;
}

/** Cantidad con − y + (botones de 44 px). */
export function Stepper({ value, onChange, min = 0, max = 999, label, sufijo, chico, editable }: {
  value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; sufijo?: string; chico?: boolean;
  /** el número también se puede escribir (stock) */
  editable?: boolean;
}) {
  const b = "size-11 shrink-0 grid place-items-center rounded-[10px] text-tinta transition-[background-color,transform] duration-150 hover:bg-hueso-2 active:scale-90 disabled:opacity-30 disabled:active:scale-100";
  return (
    <div role="group" aria-label={label} className={cx("inline-flex items-center rounded-[var(--radius-control)] border border-linea bg-tarjeta", chico ? "p-0" : "p-1")}>
      <button type="button" className={b} aria-label={`Menos: ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}><Minus className="size-[18px]" /></button>
      {editable
        ? <input inputMode="numeric" aria-label={label} value={String(value)} onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value.replace(/\D/g, "").slice(0, 5)) || 0)))}
            className="num w-14 h-11 text-center text-[20px] font-semibold tracking-[-0.02em] bg-transparent outline-none rounded-[8px] focus:bg-hueso-2" />
        : <span aria-live="polite" className={cx("num text-center font-semibold tracking-[-0.02em]", chico ? "min-w-8 text-[16px]" : "min-w-14 text-[20px]")}>{value}{sufijo && <span className="text-[13px] font-medium text-tinta-3 ml-1">{sufijo}</span>}</span>}
      <button type="button" className={b} aria-label={`Más: ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}><Plus className="size-[18px]" /></button>
    </div>
  );
}

/** Porcentaje: número de 0 a 100 con el % al lado */
export function PctInput({ value, onChange, className, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number | null; onChange: (n: number | null) => void }) {
  return (
    <span className={cx("relative block", className)}>
      <input {...p} inputMode="numeric" value={value ?? ""} placeholder={p.placeholder ?? "0"}
        onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 3); onChange(t === "" ? null : Math.min(100, Number(t))); }} className={cx(inputCls, "num pr-9")} />
      <span aria-hidden className="absolute right-4 top-1/2 -translate-y-1/2 text-tinta-3 font-medium pointer-events-none">%</span>
    </span>
  );
}

/** Link para volver a la pantalla de antes */
export function Volver({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 min-h-11 -ml-1 pr-3 text-[14px] font-medium text-tinta-2 hover:text-tinta">
      <ArrowLeft className="size-[18px]" /> {children}
    </Link>
  );
}

/** Aviso corto dentro de una pantalla (no es un error del formulario) */
export function Aviso({ tono = "neutro", children, className }: { tono?: "neutro" | "alerta" | "ok" | "mal"; children: React.ReactNode; className?: string }) {
  const c = { neutro: "bg-hueso-2/70 text-tinta-2", alerta: "bg-alerta-suave text-alerta", ok: "bg-ok-suave text-ok", mal: "bg-mal-suave text-mal" }[tono];
  return <p className={cx("text-[13.5px] leading-snug rounded-[12px] px-3.5 py-3", c, className)}>{children}</p>;
}

/* ---------- Superficies ---------- */
export function Card({ className, children, style }: { className?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={style} className={cx("bg-tarjeta rounded-[var(--radius-card)] border border-linea shadow-card", className)}>{children}</div>;
}

/** Encabezado de sección con ícono 3D en baldosa (Ajustes, Mi sitio) */
export function Seccion({ icon, title, text, children, id }: { icon: string; title: string; text?: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-6">
      <div className="flex items-center gap-3 mb-3">
        <span className="size-11 rounded-[14px] bg-tarjeta border border-linea shadow-card grid place-items-center shrink-0"><Icon3D src={icon} size={28} className="!drop-shadow-none" /></span>
        <div><h2 className="subtitulo">{title}</h2>{text && <p className="text-[13px] text-tinta-3">{text}</p>}</div>
      </div>
      {children}
    </section>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="titulo mt-1.5 first-letter:uppercase">{title}</h1>
      </div>
      {children && <div className="flex gap-2 shrink-0">{children}</div>}
    </header>
  );
}

/** Cifra grande: el signo $ va más chico y apagado */
export function Money({ value, className }: { value: number | string | null | undefined; className?: string }) {
  const n = Math.round(Number(value || 0));
  return (
    <span className={cx("num font-semibold tracking-[-0.04em] leading-none", className)}>
      {n < 0 && <span className="mr-[0.06em]">−</span>}
      <span className="text-[0.55em] font-medium opacity-60 mr-[0.12em] align-[0.42em]">$</span>
      {Math.abs(n).toLocaleString("es-AR")}
    </span>
  );
}

/* ---------- Selección ---------- */
export function Chip({ active, children, onClick, className }: { active?: boolean; children: React.ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx(
        "h-11 px-4 rounded-[var(--radius-boton)] text-[14px] font-medium border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96]",
        active ? "bg-tinta text-sobre border-tinta" : "bg-tarjeta text-tinta border-linea hover:border-gris",
        className,
      )}>
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex p-1 rounded-[14px] bg-hueso-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx("flex-1 min-w-0 h-10 px-1 rounded-[10px] text-[14px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-200",
            value === o.value ? "bg-tarjeta text-tinta shadow-[0_1px_3px_rgba(18,18,18,0.12)]" : "text-tinta-3 hover:text-tinta")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Identidad de personas ---------- */
const TINTES = ["bg-acento-suave text-alerta", "bg-ok-suave text-ok", "bg-lila-suave text-lila", "bg-cielo-suave text-cielo", "bg-hueso-2 text-tinta-2"];
export function Avatar({ name, size = 44, className }: { name: string; size?: number; className?: string }) {
  const n = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  const ini = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span aria-hidden className={cx("shrink-0 rounded-full grid place-items-center font-semibold tracking-tight", TINTES[n % TINTES.length], className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
      {ini || "·"}
    </span>
  );
}

/* ---------- Hoja: sube desde abajo en el celu, centrada en escritorio ---------- */
export function Sheet({ open, onClose, title, children, footer, ancha }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode;
  /** en escritorio, 560 px en vez de 440 (detalles con tablas) */
  ancha?: boolean;
}) {
  const [render, setRender] = useState(open);
  const [show, setShow] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (open) {
      setRender(true);
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShow(true)));
      return () => cancelAnimationFrame(r);
    }
    setShow(false);
    const t = setTimeout(() => setRender(false), 280);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (!panel.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => panel.current?.focus({ preventScroll: true }), 30);
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
      clearTimeout(t);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!render) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6">
      <div className={cx("absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-300", show ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        className={cx(
          "relative w-full bg-hueso rounded-t-[28px] sm:rounded-[28px] max-h-[92dvh] flex flex-col shadow-hoja outline-none",
          ancha ? "sm:max-w-[560px]" : "sm:max-w-[440px]",
          "transition-[transform,opacity] duration-300 ease-[var(--ease-salida)]",
          show ? "translate-y-0 opacity-100 sm:scale-100" : "translate-y-full sm:translate-y-4 sm:scale-[0.97] opacity-0 max-sm:opacity-100",
        )}>
        <div className="sm:hidden mx-auto mt-2.5 h-1 w-9 rounded-full bg-gris/50" aria-hidden />
        <div className="px-5 pt-3 sm:pt-5 pb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[20px] font-semibold tracking-[-0.025em] truncate">{title}</h2>
          <IconButton label="Cerrar" onClick={onClose} className="-mr-1 bg-hueso-2/70"><X className="size-5" /></IconButton>
        </div>
        <div className="px-5 pb-6 overflow-y-auto overscroll-contain flex-1">{children}</div>
        {footer && <div className="px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] border-t border-linea bg-hueso rounded-b-[28px] space-y-2">{footer}</div>}
        {!footer && <div className="pb-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>
  );
}

/** true si la pantalla tiene al menos ese ancho. En el primer render es false. */
export function useAncho(min: number) {
  const [si, setSi] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${min}px)`);
    const f = () => setSi(mq.matches);
    f(); mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [min]);
  return si;
}
/** true en pantallas de escritorio (≥1024px). En el primer render es false. */
export const useEscritorio = () => useAncho(1024);

/** Un valor que se recuerda en este navegador (vista elegida, filtros) */
export function useRecordado<T extends string>(clave: string, inicial: T, validos: readonly T[]) {
  const [v, setV] = useState<T>(inicial);
  useEffect(() => {
    try { const g = localStorage.getItem(clave) as T | null; if (g && validos.includes(g)) setV(g); } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  const poner = (n: T) => { setV(n); try { localStorage.setItem(clave, n); } catch {} };
  return [v, poner] as const;
}

/** Guarda el último valor no nulo (para que una hoja no se vacíe mientras se cierra) */
export function useLast<T>(v: T | null | undefined): T | null {
  const ref = useRef<T | null>(v ?? null);
  if (v != null) ref.current = v;
  return ref.current;
}

/* ---------- Estados ---------- */
export function Empty({ img, icon, title, text, children }: { img?: string; icon?: React.ReactNode; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="text-center py-10 px-6 animate-aparece">
      {img ? <Icon3D src={img} size={72} className="mx-auto mb-4" />
        : <div className="mx-auto size-12 rounded-full bg-hueso grid place-items-center text-tinta-3 mb-3">{icon}</div>}
      <p className="font-semibold tracking-[-0.01em]">{title}</p>
      {text && <p className="text-[14px] text-tinta-3 mt-1 max-w-[280px] mx-auto">{text}</p>}
      {children && <div className="mt-5 flex justify-center gap-2">{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx("skeleton", className)} />;
}

export function SkeletonRows({ n = 3, avatar }: { n?: number; avatar?: boolean }) {
  return (
    <Card className="divide-y divide-linea" >
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4 h-[76px]" aria-hidden>
          <Skeleton className={avatar ? "size-11 !rounded-full" : "h-5 w-11"} />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-3/5" /></div>
          {!avatar && <Skeleton className="h-6 w-20 !rounded-full" />}
        </div>
      ))}
      <span className="sr-only" role="status">Cargando…</span>
    </Card>
  );
}

/** Pantalla completa para links rotos o cosas que no existen */
export function FullMessage({ img, title, text, children }: { img: string; title: string; text: string; children?: React.ReactNode }) {
  return (
    <main className="min-h-dvh grid place-items-center p-6 text-center">
      <div className="animate-sube">
        <Icon3D src={img} size={96} className="mx-auto mb-6" />
        <h1 className="text-[24px] font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="text-tinta-3 mt-2 max-w-xs mx-auto">{text}</p>
        {children && <div className="mt-6">{children}</div>}
      </div>
    </main>
  );
}

const PILL: Record<string, { c: string; dot: string; l: string }> = {
  reservado: { c: "bg-alerta-suave text-alerta", dot: "bg-acento", l: "A confirmar" },
  confirmado: { c: "bg-ok-suave text-ok", dot: "bg-ok", l: "Confirmado" },
  completado: { c: "bg-hueso-2 text-tinta-2", dot: "bg-tinta", l: "Atendido" },
  cancelado: { c: "bg-mal-suave text-mal", dot: "bg-mal", l: "Cancelado" },
  no_asistio: { c: "bg-hueso-2 text-tinta-3", dot: "bg-gris", l: "No vino" },
};
export function StatusPill({ status }: { status: string }) {
  const s = PILL[status] ?? { c: "bg-hueso-2 text-tinta-2", dot: "bg-gris", l: status };
  return (
    <span className={cx("shrink-0 inline-flex items-center gap-1.5 text-[12px] font-semibold h-[26px] pl-2 pr-2.5 rounded-full", s.c)}>
      <span className={cx("size-1.5 rounded-full", s.dot)} />{s.l}
    </span>
  );
}
