// Tipos mínimos de Cloudflare Pages Functions (sin dependencias: alcanzan para lo que usamos)
export type Env = {
  ASSETS: { fetch: (input: Request | URL | string) => Promise<Response> };
  // Pagos (Mercado Pago Suscripciones). Si faltan, /api/mp/* responde que los pagos no están configurados.
  MP_ACCESS_TOKEN?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_URL?: string;
  /** Opcional: clave secreta de las notificaciones de Mercado Pago, para validar la firma */
  MP_WEBHOOK_SECRET?: string;
  /** Solo para pruebas locales: otra dirección para la API de Mercado Pago */
  MP_API_URL?: string;
  // Opcionales: pisan la URL y la clave pública de `.env.production`
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
};
export type Contexto = {
  request: Request; env: Env; params: Record<string, string | string[]>;
  next: () => Promise<Response>; waitUntil: (p: Promise<unknown>) => void;
};
export type Funcion = (c: Contexto) => Promise<Response> | Response;
