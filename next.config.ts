import type { NextConfig } from "next";

// Export estático: se publica en Cloudflare Pages como archivos.
// Las rutas con parámetros (/r/<negocio>, /turno/<token>) se resuelven con public/_redirects.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
