"use client";
import { useEffect, useRef } from "react";

type Papel = { x: number; y: number; vx: number; vy: number; w: number; h: number; giro: number; vg: number; color: string; forma: 0 | 1; vida: number };

/** Mezcla un color #rrggbb con blanco (t de 0 a 1) */
const aclarar = (hex: string, t: number) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${c.map((v) => Math.round(v + (255 - v) * t)).join(",")})`;
};

/**
 * Festejo corto al confirmar una reserva: papelitos que caen una sola vez (menos de 2 segundos).
 * Un canvas liviano, sin librerías. Va adentro de un contenedor `relative` y no tapa los toques.
 * Con "reducir movimiento" no hace nada.
 */
export function Confeti({ color = "#121212", cantidad = 70 }: { color?: string; cantidad?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const lienzo = ref.current;
    if (!lienzo || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = lienzo.getContext("2d");
    const caja = lienzo.parentElement;
    if (!ctx || !caja) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = caja.clientWidth, H = caja.clientHeight;
    lienzo.width = W * dpr; lienzo.height = H * dpr;
    ctx.scale(dpr, dpr);
    const base = /^#[0-9a-f]{6}$/i.test(color) ? color : "#121212";
    const colores = [base, aclarar(base, 0.45), "#d9b25f", "#e9e9e2", aclarar(base, 0.72)];
    const azar = (a: number, b: number) => a + Math.random() * (b - a);
    // salen de arriba, desde el centro hacia los costados
    const papeles: Papel[] = Array.from({ length: cantidad }, (_, i) => ({
      x: W / 2 + azar(-W * 0.18, W * 0.18), y: azar(-20, H * 0.12),
      vx: azar(-1, 1) * W * 0.34, vy: azar(-H * 0.5, -H * 0.12),
      w: azar(6, 10), h: azar(8, 14), giro: azar(0, Math.PI * 2), vg: azar(-9, 9),
      color: colores[i % colores.length], forma: i % 4 === 0 ? 1 : 0, vida: azar(1.3, 1.9),
    }));
    let antes = 0, t = 0, cuadro = 0;
    const paso = (ahora: number) => {
      const dt = Math.min(0.04, antes ? (ahora - antes) / 1000 : 0.016);
      antes = ahora; t += dt;
      ctx.clearRect(0, 0, W, H);
      let vivos = 0;
      for (const p of papeles) {
        if (t > p.vida) continue;
        vivos++;
        p.vy += H * 1.5 * dt;            // gravedad
        p.vx *= 1 - 1.6 * dt;             // el aire los frena
        p.x += p.vx * dt; p.y += p.vy * dt; p.giro += p.vg * dt;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (p.vida - t) / 0.45);
        ctx.translate(p.x, p.y); ctx.rotate(p.giro);
        ctx.scale(1, Math.cos(p.giro * 1.7) * 0.6 + 0.4); // se dan vuelta mientras caen
        ctx.fillStyle = p.color;
        if (p.forma) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (vivos) cuadro = requestAnimationFrame(paso);
      else ctx.clearRect(0, 0, W, H);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [color, cantidad]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full z-10" />;
}
