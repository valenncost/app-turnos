import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "sonner";
import { APP_NAME } from "@/lib/brand";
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
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR">
      <body className={`${GeistSans.variable} antialiased`}>
        {children}
        <Toaster position="top-center" toastOptions={{ style: { fontFamily: "var(--font-geist-sans)" } }} />
      </body>
    </html>
  );
}
