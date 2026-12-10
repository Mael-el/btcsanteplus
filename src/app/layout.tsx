import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// Polices auto-hébergées : aucun appel à fonts.googleapis.com, qui laissait le site
// s'afficher en police système lorsque le CDN était bloqué.
import "@fontsource-variable/figtree";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { SiteShortcuts } from "@/components/public-shortcuts";
import { PwaProvider } from "@/components/pwa";
import { ScrollReveal } from "@/components/scroll-reveal";

export const metadata: Metadata = {
  title: "BTCsanté+ — Votre santé, connectée",
  description: "La plateforme de santé numérique béninoise qui relie patients, médecins et établissements autour d'un dossier médical unique.",
  applicationName: "BTCsanté+ Bénin",
  keywords: ["BTCsanté+", "santé numérique", "Bénin", "dossier médical", "rendez-vous médical"],
  icons: { icon: "/images/btcsante-plus-mark.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "BTCsanté+", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0d3d31", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Synchrone et placé dans le head : le thème est appliqué avant l'affichage.
            Un script natif évite l'injection client de next/script avant hydratation. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme-bootstrap.js" />
      </head>
      <body suppressHydrationWarning>
        <PwaProvider>
        {children}
        {/* AYABA et le choix du thème restent accessibles partout, y compris
            avant la création d'un compte. */}
        <SiteShortcuts />
        {/* Révélations et filet de progression partagés par toutes les pages. */}
        <ScrollReveal />
        </PwaProvider>
      </body>
    </html>
  );
}
