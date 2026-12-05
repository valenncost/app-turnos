import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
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
  if (m.includes("row-level security") || m.includes("Unauthorized")) return "No tenés permiso para hacer eso";
  if (m.includes("exceeded the maximum allowed size") || m.includes("Payload too large")) return "Esa foto pesa demasiado. Probá con otra";
  return m;
}
