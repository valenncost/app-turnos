"use client";
import { useEffect, useState } from "react";

/** Apariencia de la app (panel, admin, ingresar, onboarding y ayuda). "sistema" sigue lo que tenga el celu o la compu. */
export type Tema = "sistema" | "claro" | "oscuro";
const CLAVE = "tema";
const EVENTO = "tema:cambio";

export function temaGuardado(): Tema {
  try { const t = localStorage.getItem(CLAVE); return t === "claro" || t === "oscuro" ? t : "sistema"; } catch { return "sistema"; }
}
const sistemaOscuro = () => typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
export const esOscuro = (t: Tema) => t === "oscuro" || (t === "sistema" && sistemaOscuro());

/** Pantallas de la app que siguen el modo oscuro. La landing y la web de cada negocio no: esa tiene sus propios temas. */
export const CON_TEMA = /^\/(panel|admin|ingresar|onboarding|ayuda)(\/|$)/;

/** Pone o saca la clase en <html> */
export function aplicarTema(path: string) {
  const oscuro = CON_TEMA.test(path) && esOscuro(temaGuardado());
  document.documentElement.classList.toggle("oscuro", oscuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", oscuro ? "#0e0e0d" : "#f5f5f0");
}

export function guardarTema(t: Tema) {
  try { if (t === "sistema") localStorage.removeItem(CLAVE); else localStorage.setItem(CLAVE, t); } catch {}
  window.dispatchEvent(new Event(EVENTO));
}

/** El tema elegido y si ahora mismo se ve oscuro */
export function useTema() {
  const [tema, setTema] = useState<Tema>("sistema");
  const [oscuro, setOscuro] = useState(false);
  useEffect(() => {
    const leer = () => { const t = temaGuardado(); setTema(t); setOscuro(esOscuro(t)); };
    leer();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    window.addEventListener(EVENTO, leer); mq.addEventListener("change", leer); window.addEventListener("storage", leer);
    return () => { window.removeEventListener(EVENTO, leer); mq.removeEventListener("change", leer); window.removeEventListener("storage", leer); };
  }, []);
  return { tema, oscuro, elegir: guardarTema };
}
