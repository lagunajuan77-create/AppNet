import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AppNet · Gestión de limpieza",
  description: "Aplicación de gestión para negocios de limpieza",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
