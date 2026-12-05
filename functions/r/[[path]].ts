import type { Funcion } from "../_lib/tipos";
import { rpcConCache } from "../_lib/publico";
import { metaNegocio, reescribir, respuesta, type NegocioOg } from "../_lib/og";
import { APP_NAME } from "../../src/lib/brand";

/**
 * /r/<negocio>: sirve la misma página estática, pero con el título, la descripción y la foto del negocio
 * en el HTML, para que el link se vea lindo al compartirlo. Si algo falla, devuelve la página tal cual.
 */
export const onRequestGet: Funcion = async (c) => {
  const url = new URL(c.request.url);
  const [, slug, ...resto] = url.pathname.split("/").filter(Boolean);
  // /r/ solo, y los archivos del export (index.txt): sin tocar
  if (!slug || resto.length > 0 || !/^[a-z0-9-]{3,40}$/.test(slug)) return c.next();
  const base = await c.env.ASSETS.fetch(new URL("/r/", url));
  if (!base.ok || !(base.headers.get("content-type") ?? "").includes("text/html")) return base;
  try {
    const [html, b] = await Promise.all([base.clone().text(), rpcConCache<NegocioOg>(c, `r/${slug}`, "public_business", { p_slug: slug })]);
    if (!b?.name) return base;
    return respuesta(reescribir(html, metaNegocio(b, url.origin, APP_NAME)), base);
  } catch {
    return base;
  }
};
