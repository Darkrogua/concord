import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./pickers.css";

const manrope = localFont({
  src: [
    { path: "./fonts/manrope-cyrillic.woff2", weight: "200 800", style: "normal" },
    { path: "./fonts/manrope-latin.woff2", weight: "200 800", style: "normal" },
  ],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Concord — Согласование",
  description: "Сервис согласования документов, разделов и решений",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={manrope.variable}>
      <body className={manrope.className}>{children}</body>
    </html>
  );
}
