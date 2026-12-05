import type { Funcion } from "../../_lib/tipos";
import { UUID, json, leer, mp, noConfigurado, rpcServicio, sinConfigurar, usuario, type Contexto, type Preapproval } from "../../_lib/mp";
import { APP_NAME } from "../../../src/lib/brand";

/**
 * POST /api/mp/checkout  { business_id, plan_id, payer_email?, back_url? }
 * Arma la suscripción mensual en Mercado Pago (preapproval sin plan asociado) y devuelve { url } para ir a pagar.
 * Si el negocio ya tiene un débito activo, solo actualiza el monto y devuelve { changed: true }.
 * La suscripción se activa cuando Mercado Pago avisa (ver webhook.ts), no acá.
 */
export const onRequestPost: Funcion = async ({ request, env }) => {
  if (sinConfigurar(env)) return noConfigurado();
  const yo = await usuario(env, request);
  if (!yo) return json({ error: "Tu sesión venció. Volvé a entrar y probá de nuevo" }, 401);
  const b = await leer(request);
  const negocio = String(b.business_id ?? ""), plan = String(b.plan_id ?? "");
  if (!UUID.test(negocio) || !/^[a-z0-9_-]{2,30}$/.test(plan)) return json({ error: "Faltan datos para armar el pago" }, 400);

  let ctx: Contexto | null;
  try { ctx = await rpcServicio<Contexto>(env, "billing_context", { p_business: negocio, p_user: yo.id, p_plan: plan }); }
  catch { return json({ error: "No pudimos leer tu plan. Probá de nuevo en un rato" }, 502); }
  if (!ctx || ctx.error) return json({ error: ctx?.error ?? "No encontramos tu negocio" }, 400);

  const monto = Math.round(Number(ctx.plan.price) * 100) / 100;
  const motivo = `${APP_NAME} · Plan ${ctx.plan.name} · ${ctx.business}`.slice(0, 120);

  // Ya paga con débito automático: cambia el monto de esa misma suscripción
  if (ctx.provider === "mercadopago" && ctx.external_id && (ctx.status === "active" || ctx.status === "past_due")) {
    const r = await mp<Preapproval>(env, "PUT", `/preapproval/${ctx.external_id}`, { reason: motivo, auto_recurring: { transaction_amount: monto, currency_id: "ARS" } });
    if (!r.ok) return json({ error: "Mercado Pago no pudo cambiar tu plan. Probá de nuevo en un rato" }, 502);
    await rpcServicio(env, "billing_apply", {
      p_business: ctx.subscription, p_event: "authorized", p_plan: ctx.plan.id, p_external_id: ctx.external_id,
      p_period_end: r.data?.next_payment_date ?? ctx.current_period_end, p_payer: null, p_detail: { cambio_de_plan: true },
    });
    return json({ changed: true });
  }

  const origen = new URL(request.url).origin;
  const vuelta = typeof b.back_url === "string" && b.back_url.startsWith(`${origen}/`) ? b.back_url : `${origen}/panel/plan/?pago=ok`;
  const mail = typeof b.payer_email === "string" && /^\S+@\S+\.\S+$/.test(b.payer_email.trim()) ? b.payer_email.trim() : ctx.email;
  // si todavía le quedan días de prueba, el primer cobro es cuando termina
  const finPrueba = new Date(ctx.trial_ends_at).getTime();
  const inicio = ctx.estado === "prueba" && finPrueba - Date.now() > 86400000 ? new Date(finPrueba).toISOString() : undefined;

  const r = await mp<Preapproval>(env, "POST", "/preapproval", {
    reason: motivo, external_reference: `${ctx.subscription}|${ctx.plan.id}`, payer_email: mail, back_url: vuelta, status: "pending",
    auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: monto, currency_id: "ARS", ...(inicio ? { start_date: inicio } : {}) },
  });
  if (!r.ok || !r.data?.init_point) {
    return json({ error: "Mercado Pago no pudo armar el pago. Revisá que el mail sea el de tu cuenta de Mercado Pago y probá de nuevo", detail: r.data?.message ?? r.status }, 502);
  }
  return json({ url: r.data.init_point, id: r.data.id });
};
