import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "sonner";
import { APP_NAME } from "@/lib/brand";
import { SCRIPT_TEMA } from "@/lib/tema-script";
import { Tema } from "@/components/tema";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_NAME} · Turnos para tu negocio`,
  description: "Agenda, reservas online, cobros y clientes en una sola app.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#f5f5f0",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className={`${GeistSans.variable} antialiased`}>
        <Tema />
        {children}
        <Toaster position="top-center" offset={16} mobileOffset={12}
          toastOptions={{ classNames: { description: "!text-[color:var(--toast-texto)] !opacity-70" }, style: { fontFamily: "var(--font-geist-sans)", background: "var(--toast-fondo)", color: "var(--toast-texto)", border: "none", borderRadius: 18, fontSize: 15, fontWeight: 500, padding: "14px 18px", boxShadow: "0 14px 34px -10px rgb(18 18 18 / 0.4)" } }} />
      </body>
    </html>
  );
}
