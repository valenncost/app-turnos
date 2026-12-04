"use client";
import clsx from "clsx";
import { X } from "lucide-react";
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

/* ---------- Botón ---------- */
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primario" | "acento" | "secundario" | "fantasma" | "peligro";
  size?: "md" | "lg" | "sm";
  loading?: boolean;
};
export const btnBase =
  "relative inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] select-none whitespace-nowrap transition-[transform,background-color,border-color,opacity] duration-150 active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100";
export const btnSize = { lg: "h-14 px-7 text-[16px]", md: "h-12 px-5 text-[15px]", sm: "h-11 px-4 text-[14px]" };
export const btnVariant = {
  primario: "bg-tinta text-white hover:bg-tinta-2",
  acento: "bg-acento text-tinta hover:brightness-105",
  secundario: "bg-white text-tinta border border-linea shadow-card hover:border-gris",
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

/** Botón redondo solo con ícono (44px mínimo) */
export function IconButton({ label, className, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" {...p} aria-label={label} title={label}
      className={cx("size-11 shrink-0 grid place-items-center rounded-full text-tinta-2 transition-[transform,background-color,color] duration-150 hover:bg-hueso-2 hover:text-tinta active:scale-90", className)}>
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
  "w-full h-[52px] rounded-[var(--radius-control)] bg-white border border-linea px-4 text-tinta outline-none transition-[border-color,box-shadow] duration-150 hover:border-gris focus:border-tinta focus:shadow-[0_0_0_3px_rgba(18,18,18,0.08)] disabled:bg-hueso disabled:text-tinta-3";

export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, p.className)} />;
}

/** Campo de plata: muestra $ 12.000 y devuelve el número */
export function MoneyInput({ value, onChange, className, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number; onChange: (n: number) => void }) {
  return (
    <input {...p} inputMode="numeric" value={value ? "$" + value.toLocaleString("es-AR") : ""} placeholder={p.placeholder ?? "$0"}
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 9)))} className={cx(inputCls, "num", className)} />
  );
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="w-full flex items-center gap-4 py-3.5 min-h-14 text-left rounded-xl">
      <span className="flex-1">
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-[13px] text-tinta-3 mt-0.5">{hint}</span>}
      </span>
      <span className={cx("w-[52px] h-8 rounded-full p-[3px] transition-colors duration-200 shrink-0", on ? "bg-tinta" : "bg-gris/60")}>
        <span className={cx("block size-[26px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200 ease-[var(--ease-salida)]", on && "translate-x-5")} />
      </span>
    </button>
  );
}

/* ---------- Superficies ---------- */
export function Card({ className, children, style }: { className?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={style} className={cx("bg-white rounded-[var(--radius-card)] border border-linea shadow-card", className)}>{children}</div>;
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
  return (
    <span className={cx("num font-semibold tracking-[-0.04em] leading-none", className)}>
      <span className="text-[0.55em] font-medium opacity-60 mr-[0.12em] align-[0.42em]">$</span>
      {Math.round(Number(value || 0)).toLocaleString("es-AR")}
    </span>
  );
}

/* ---------- Selección ---------- */
export function Chip({ active, children, onClick, className }: { active?: boolean; children: React.ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx(
        "h-11 px-4 rounded-full text-[14px] font-medium border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96]",
        active ? "bg-tinta text-white border-tinta" : "bg-white text-tinta border-linea hover:border-gris",
        className,
      )}>
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex p-1 rounded-full bg-hueso-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx("flex-1 h-10 rounded-full text-[14px] font-medium transition-[background-color,color,box-shadow] duration-200",
            value === o.value ? "bg-white text-tinta shadow-[0_1px_3px_rgba(18,18,18,0.12)]" : "text-tinta-3 hover:text-tinta")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Identidad de personas ---------- */
const TINTES = ["bg-acento-suave text-alerta", "bg-ok-suave text-ok", "bg-[#eceaf7] text-[#4b4680]", "bg-[#e5eef6] text-[#2f5677]", "bg-hueso-2 text-tinta-2"];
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
export function Sheet({ open, onClose, title, children, footer }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode;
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
      <div className={cx("absolute inset-0 bg-tinta/45 backdrop-blur-[2px] transition-opacity duration-300", show ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        className={cx(
          "relative w-full sm:max-w-[440px] bg-hueso rounded-t-[28px] sm:rounded-[28px] max-h-[92dvh] flex flex-col shadow-hoja outline-none",
          "transition-[transform,opacity] duration-300 ease-[var(--ease-salida)]",
          show ? "translate-y-0 opacity-100 sm:scale-100" : "translate-y-full sm:translate-y-4 sm:scale-[0.97] opacity-0 max-sm:opacity-100",
        )}>
        <div className="sm:hidden mx-auto mt-2.5 h-1 w-9 rounded-full bg-gris/50" aria-hidden />
        <div className="px-5 pt-3 sm:pt-5 pb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[20px] font-semibold tracking-[-0.025em] truncate">{title}</h2>
          <IconButton label="Cerrar" onClick={onClose} className="-mr-2 bg-hueso-2/70"><X className="size-5" /></IconButton>
        </div>
        <div className="px-5 pb-6 overflow-y-auto overscroll-contain flex-1">{children}</div>
        {footer && <div className="px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] border-t border-linea bg-hueso rounded-b-[28px] space-y-2">{footer}</div>}
        {!footer && <div className="pb-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>
  );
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
