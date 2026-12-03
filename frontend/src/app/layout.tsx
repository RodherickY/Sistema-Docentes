import type { Metadata } from "next";
import "@fontsource/crimson-pro/400.css";
import "@fontsource/crimson-pro/600.css";
import "@fontsource/crimson-pro/700.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./globals.css";
import { AuthProvider } from "@/components/auth-context";

export const metadata: Metadata = {
  title: "SIGED — Sistema Integral de Gestión Docente",
  description:
    "Plataforma centralizada de colaboración docente, banco de sesiones, planificación semanal y calendario académico.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#F5F3FF] text-[#312E81] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
