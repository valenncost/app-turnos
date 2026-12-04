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
  return m;
}
