"use client";
import { useEffect, useRef } from "react";
import { supabase } from "./supabase";

export type TablaViva = "appointments" | "payments" | "clients" | "blocks" | "expenses" | "products" | "product_sales";
export type CambioVivo = {
  tabla: TablaViva;
  tipo: "INSERT" | "UPDATE" | "DELETE";
  nuevo: Record<string, unknown>;
  viejo: Record<string, unknown>;
};

let n = 0;

/**
 * Panel en vivo: escucha los cambios de la base (Supabase Realtime) en las tablas del negocio
 * y avisa para recargar. Varios cambios seguidos disparan un solo `onChange` (debounce).
 * También recarga al volver a la pestaña o al recuperar la conexión, por si el celu cortó el canal.
 * Si Realtime no conecta, no rompe nada: la pantalla queda como antes.
 *
 * `tablas` tiene que ser estable (una constante fuera del componente).
 */
export function useLive(
  businessId: string | null | undefined,
  tablas: readonly TablaViva[],
  onChange: () => void,
  opts?: { ms?: number; onEvent?: (c: CambioVivo) => void },
) {
  const cambio = useRef(onChange);
  const evento = useRef(opts?.onEvent);
  useEffect(() => { cambio.current = onChange; evento.current = opts?.onEvent; });
  const ms = opts?.ms ?? 400;

  useEffect(() => {
    if (!businessId || tablas.length === 0) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const avisar = () => { clearTimeout(t); t = setTimeout(() => cambio.current(), ms); };

    let canal = supabase.channel(`vivo:${businessId}:${++n}`);
    for (const tabla of tablas) {
      canal = canal.on("postgres_changes", { event: "*", schema: "public", table: tabla, filter: `business_id=eq.${businessId}` }, (p) => {
        evento.current?.({
          tabla, tipo: p.eventType,
          nuevo: (p.new ?? {}) as Record<string, unknown>, viejo: (p.old ?? {}) as Record<string, unknown>,
        });
        avisar();
      });
    }
    canal.subscribe();

    const alVolver = () => { if (document.visibilityState === "visible") avisar(); };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("online", avisar);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("online", avisar);
      supabase.removeChannel(canal);
    };
  }, [businessId, tablas, ms]);
}
