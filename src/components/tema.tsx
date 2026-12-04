"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { aplicarTema } from "@/lib/tema";

/** Mantiene el modo oscuro al día: al navegar, al cambiar la preferencia y cuando cambia el sistema. No dibuja nada. */
export function Tema() {
  const path = usePathname();
  useEffect(() => {
    const f = () => aplicarTema(path);
    f();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", f); window.addEventListener("tema:cambio", f); window.addEventListener("storage", f);
    return () => { mq.removeEventListener("change", f); window.removeEventListener("tema:cambio", f); window.removeEventListener("storage", f); };
  }, [path]);
  return null;
}
