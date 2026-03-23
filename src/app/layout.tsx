import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BuildTracker — Suivi de coûts chantier",
  description: "Pilotage financier chantier : prévisionnel, réel, acompte, marge.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${inter.variable} ${geistMono.variable} h-full overflow-hidden antialiased`}>
      <body
        className={`${inter.className} font-sans flex h-dvh min-h-0 w-full max-w-[100vw] flex-col overflow-hidden`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
