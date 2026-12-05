import type { Funcion } from "../../_lib/tipos";
import { UUID, firmaOk, json, leer, mp, noConfigurado, rpcServicio, sinConfigurar, type Preapproval } from "../../_lib/mp";

type PagoAutorizado = { preapproval_id?: string; status?: string; payment?: { status?: string } };

/**
 * POST /api/mp/webhook — notificaciones de Mercado Pago (Suscripciones).
 * Nunca se confía en lo que viene en el aviso: con el id se va a buscar la suscripción a Mercado Pago
 * y con eso se actualiza la base (billing_apply). Siempre responde 200 si se procesó o no nos interesa;
 * 5xx solo si falló algo nuestro, para que Mercado Pago reintente.
 */
export const onRequestPost: Funcion = async ({ request, env }) => {
  if (sinConfigurar(env)) return noConfigurado();
  const url = new URL(request.url);
  const b = await leer(request.clone());
  const tipo = String(b.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
  const id = String((b.data as { id?: unknown } | undefined)?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (!tipo || !id) return json({ ok: true, ignored: "sin datos" });
  if (env.MP_WEBHOOK_SECRET && !(await firmaOk(request, env.MP_WEBHOOK_SECRET, url.searchParams.get("data.id") ?? id))) return json({ error: "Firma inválida" }, 401);

  let pre: Preapproval | null = null;
  let evento: "authorized" | "payment_approved" | "payment_rejected" | "cancelled" | null = null;
  if (tipo === "subscription_preapproval" || tipo === "preapproval") {
    const r = await mp<Preapproval>(env, "GET", `/preapproval/${encodeURIComponent(id)}`);
    if (!r.ok) return r.status === 404 ? json({ ok: true, ignored: "no existe" }) : json({ error: "Mercado Pago no respondió" }, 502);
    pre = r.data;
    evento = pre?.status === "authorized" ? "authorized" : pre?.status === "cancelled" || pre?.status === "paused" ? "cancelled" : null;
  } else if (tipo === "subscription_authorized_payment" || tipo === "authorized_payment") {
    const a = await mp<PagoAutorizado>(env, "GET", `/authorized_payments/${encodeURIComponent(id)}`);
    if (!a.ok) return a.status === 404 ? json({ ok: true, ignored: "no existe" }) : json({ error: "Mercado Pago no respondió" }, 502);
    if (!a.data?.preapproval_id) return json({ ok: true, ignored: "sin suscripción" });
    const r = await mp<Preapproval>(env, "GET", `/preapproval/${encodeURIComponent(a.data.preapproval_id)}`);
    if (!r.ok) return json({ error: "Mercado Pago no respondió" }, 502);
    pre = r.data;
    const pago = a.data.payment?.status;
    evento = pago === "approved" ? "payment_approved" : pago === "rejected" || a.data.status === "recycling" ? "payment_rejected" : null;
  } else {
    return json({ ok: true, ignored: tipo });
  }
  if (!pre || !evento) return json({ ok: true, ignored: pre?.status ?? "sin cambios" });

  const [negocio, plan] = String(pre.external_reference ?? "").split("|");
  if (!UUID.test(negocio)) return json({ ok: true, ignored: "no es nuestra" });
  try {
    const r = await rpcServicio<{ previous_external_id?: string | null }>(env, "billing_apply", {
      p_business: negocio, p_event: evento, p_plan: plan || null, p_external_id: pre.id, p_period_end: pre.next_payment_date ?? null,
      p_payer: pre.payer_email || null, p_detail: { tipo, estado_mp: pre.status },
    });
    // si reemplazó a una suscripción anterior, se corta la vieja para no cobrar dos veces
    if (evento === "authorized" && r?.previous_external_id) await mp(env, "PUT", `/preapproval/${encodeURIComponent(r.previous_external_id)}`, { status: "cancelled" });
  } catch {
    return json({ error: "No pudimos guardar el cambio" }, 500);
  }
  return json({ ok: true });
};

// Mercado Pago prueba la URL con un GET cuando se carga en su panel
export const onRequestGet: Funcion = ({ env }) => (sinConfigurar(env) ? noConfigurado() : json({ ok: true }));
