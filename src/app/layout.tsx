import type { Metadata } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import "./globals.css";

const textFont = DM_Sans({ subsets: ["latin"], variable: "--font-text" });
const titleFont = Manrope({ subsets: ["latin"], variable: "--font-title" });

export const metadata: Metadata = {
  title: "AppNet · Gestión de limpieza",
  description: "Aplicación de gestión para negocios de limpieza",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${textFont.variable} ${titleFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
