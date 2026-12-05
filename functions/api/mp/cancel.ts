import type { Funcion } from "../../_lib/tipos";
import { UUID, json, leer, mp, noConfigurado, rpcServicio, sinConfigurar, usuario, type Contexto } from "../../_lib/mp";

/**
 * POST /api/mp/cancel  { business_id, reason? }
 * Baja de un plan con débito automático: primero corta la suscripción en Mercado Pago (para que no se cobre más)
 * y recién después la marca como dada de baja en la base.
 */
export const onRequestPost: Funcion = async ({ request, env }) => {
  if (sinConfigurar(env)) return noConfigurado();
  const yo = await usuario(env, request);
  if (!yo) return json({ error: "Tu sesión venció. Volvé a entrar y probá de nuevo" }, 401);
  const b = await leer(request);
  const negocio = String(b.business_id ?? "");
  if (!UUID.test(negocio)) return json({ error: "Faltan datos" }, 400);

  let ctx: Contexto | null;
  try { ctx = await rpcServicio<Contexto>(env, "billing_context", { p_business: negocio, p_user: yo.id, p_plan: null }); }
  catch { return json({ error: "No pudimos leer tu plan. Probá de nuevo en un rato" }, 502); }
  if (!ctx || ctx.error) return json({ error: ctx?.error ?? "No encontramos tu negocio" }, 400);
  if (ctx.provider !== "mercadopago" || !ctx.external_id) return json({ error: "Tu plan no tiene débito automático" }, 400);

  const r = await mp<{ status?: string }>(env, "PUT", `/preapproval/${encodeURIComponent(ctx.external_id)}`, { status: "cancelled" });
  if (!r.ok) {
    // puede que ya estuviera cancelada allá: se confirma antes de seguir
    const ya = await mp<{ status?: string }>(env, "GET", `/preapproval/${encodeURIComponent(ctx.external_id)}`);
    if (ya.data?.status !== "cancelled") return json({ error: "Mercado Pago no pudo cortar el débito. Probá de nuevo en un rato" }, 502);
  }
  try {
    await rpcServicio(env, "billing_apply", {
      p_business: ctx.subscription, p_event: "cancelled", p_plan: null, p_external_id: ctx.external_id, p_period_end: null, p_payer: null,
      p_detail: { motivo: typeof b.reason === "string" ? b.reason.slice(0, 300) : null, por: "dueno" },
    });
  } catch {
    return json({ error: "Cortamos el débito, pero no pudimos actualizar tu plan. Escribinos" }, 500);
  }
  return json({ ok: true });
};
