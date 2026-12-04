"use client";
import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect } from "react";

export const cx = clsx;

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primario" | "secundario" | "fantasma" | "peligro";
  size?: "md" | "lg" | "sm";
  loading?: boolean;
};
export function Button({ variant = "primario", size = "md", loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100",
        size === "lg" && "h-14 px-6 text-[16px]",
        size === "md" && "h-11 px-5 text-[15px]",
        size === "sm" && "h-9 px-4 text-[14px]",
        variant === "primario" && "bg-acento text-white hover:brightness-105",
        variant === "secundario" && "bg-white text-tinta border border-linea hover:bg-hueso",
        variant === "fantasma" && "text-tinta-2 hover:bg-white",
        variant === "peligro" && "bg-mal-suave text-mal",
        className,
      )}
    >
      {loading ? <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> : children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium text-tinta-2 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[12px] text-gris mt-1">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full h-12 rounded-xl bg-white border border-linea px-4 text-tinta placeholder:text-gris outline-none focus:border-tinta transition";

export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, p.className)} />;
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("bg-white rounded-[var(--radius-card)] border border-linea", className)}>{children}</div>;
}

export function Chip({ active, children, onClick, className }: { active?: boolean; children: React.ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "h-10 px-4 rounded-full text-[14px] font-medium border transition",
        active ? "bg-tinta text-white border-tinta" : "bg-white text-tinta border-linea hover:border-tinta-2",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Hoja que sube desde abajo en el celu y queda centrada en escritorio */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-tinta/40" onClick={onClose} />
      <div className="relative w-full sm:max-w-md bg-hueso rounded-t-[24px] sm:rounded-[24px] max-h-[92dvh] overflow-y-auto pb-[env(safe-area-inset-bottom)]">
        <div className="sticky top-0 bg-hueso/95 backdrop-blur px-5 pt-4 pb-3 flex items-center justify-between">
          <h2 className="text-[18px] font-semibold">{title}</h2>
          <button onClick={onClose} className="size-9 grid place-items-center rounded-full hover:bg-white" aria-label="Cerrar">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text?: string }) {
  return (
    <div className="text-center py-10 px-6">
      <div className="mx-auto size-12 rounded-full bg-white border border-linea grid place-items-center text-gris mb-3">{icon}</div>
      <p className="font-medium">{title}</p>
      {text && <p className="text-[14px] text-gris mt-1">{text}</p>}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    reservado: "bg-hueso text-tinta-2",
    confirmado: "bg-ok-suave text-ok",
    completado: "bg-tinta text-white",
    cancelado: "bg-mal-suave text-mal line-through",
    no_asistio: "bg-alerta-suave text-alerta",
  };
  const label: Record<string, string> = { reservado: "Reservado", confirmado: "Confirmado", completado: "Cobrado", cancelado: "Cancelado", no_asistio: "No vino" };
  return <span className={cx("text-[12px] font-medium px-2.5 py-1 rounded-full", map[status])}>{label[status] ?? status}</span>;
}
