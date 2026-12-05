import type { Funcion } from "../_lib/tipos";
import { rpcConCache } from "../_lib/publico";
import { metaTarjeta, reescribir, respuesta, type TarjetaOg } from "../_lib/og";
import { APP_NAME } from "../../src/lib/brand";

/** /tarjeta/<token>: la tarjeta de sellos, con el nombre y el logo del negocio en la vista previa del link */
export const onRequestGet: Funcion = async (c) => {
  const url = new URL(c.request.url);
  const [, token, ...resto] = url.pathname.split("/").filter(Boolean);
  if (!token || resto.length > 0 || !/^[0-9a-f-]{36}$/i.test(token)) return c.next();
  const base = await c.env.ASSETS.fetch(new URL("/tarjeta/", url));
  if (!base.ok || !(base.headers.get("content-type") ?? "").includes("text/html")) return base;
  try {
    const [html, t] = await Promise.all([base.clone().text(), rpcConCache<TarjetaOg>(c, `tarjeta/${token.toLowerCase()}`, "public_card", { p_token: token })]);
    if (!t?.business) return base;
    return respuesta(reescribir(html, metaTarjeta(t, `${url.origin}/tarjeta/${token}`, APP_NAME)), base);
  } catch {
    return base;
  }
};
