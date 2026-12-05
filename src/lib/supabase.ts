import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/**
 * Panel en solo lectura (plan vencido o cuenta suspendida). Lo prende `BusinessProvider`.
 * Las escrituras se cortan antes de salir, con un mensaje claro; la base igual las rechaza (migración 0005).
 */
export const soloLectura = { activo: false };
const RPC_QUE_ESCRIBE = /\/rest\/v1\/rpc\/(sell|void_payment|pay_period|loyalty_stamp|loyalty_redeem)(\?|$)/;
const TABLA_LIBRE = /\/rest\/v1\/(notifications|members|plans)(\?|$)/;
function frenada(u: string, metodo: string) {
  if (!soloLectura.activo || metodo === "GET" || metodo === "HEAD") return false;
  if (u.includes("/storage/v1/object/")) return !u.includes("/object/sign/");
  if (!u.includes("/rest/v1/")) return false;
  if (u.includes("/rest/v1/rpc/")) return RPC_QUE_ESCRIBE.test(u);
  if (TABLA_LIBRE.test(u)) return false;
  // borrar el negocio se puede siempre
  return !(metodo === "DELETE" && /\/rest\/v1\/businesses(\?|$)/.test(u));
}
const conFreno: typeof fetch = (input, init) => {
  const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const metodo = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
  if (frenada(u, metodo)) {
    return Promise.resolve(new Response(JSON.stringify({ message: "plan_vencido", code: "P0001" }), { status: 403, headers: { "content-type": "application/json" } }));
  }
  return fetch(input, init);
};

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
  global: { fetch: conFreno },
});

export function errorMsg(e: unknown): string {
  if (!e) return "Algo salió mal";
  const m = typeof e === "object" && e && "message" in e ? String((e as { message: string }).message) : String(e);
  if (m.includes("no_overlap")) return "Ese horario se pisa con otro turno";
  if (m.includes("Invalid login credentials")) return "Mail o contraseña incorrectos";
  if (m.includes("User already registered")) return "Ya hay una cuenta con ese mail";
  if (m.includes("Password should be")) return "La contraseña tiene que tener al menos 6 caracteres";
  if (m.includes("Email not confirmed")) return "Te mandamos un mail para confirmar la cuenta. Abrilo y volvé a ingresar";
  if (m.includes("Failed to fetch") || m.includes("NetworkError") || m.includes("Load failed")) return "No hay conexión. Probá de nuevo";
  if (m.includes("rate limit")) return "Demasiados intentos. Esperá un minuto y probá de nuevo";
  if (m.includes("businesses_slug_key")) return "Ese link ya está usado, probá otro";
  if (m.includes("businesses_slug_check")) return "El link solo puede tener letras, números y guiones (de 3 a 40)";
  if (m.includes("schema cache") || m.includes("does not exist") || m.includes("Bucket not found")) return "Falta actualizar la base de datos. Avisale a soporte";
  if (m.includes("products_stock_check")) return "No alcanza el stock para esa venta";
  if (m.includes("professionals_user_unico")) return "Esa cuenta ya está vinculada a otra persona del equipo";
  if (m.includes("plan_vencido")) return "El panel está en solo lectura. Activá tu plan para seguir (Mi cuenta → Tu plan)";
  if (m.includes("mp_activa")) return "Tu plan tiene débito automático: dalo de baja desde Tu plan";
  if (m.includes("No autorizado")) return "No tenés permiso para hacer eso";
  if (m.includes("row-level security") || m.includes("Unauthorized")) return "No tenés permiso para hacer eso";
  if (m.includes("exceeded the maximum allowed size") || m.includes("Payload too large")) return "Esa foto pesa demasiado. Probá con otra";
  return m;
}
