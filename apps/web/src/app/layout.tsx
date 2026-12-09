import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { DM_Sans, JetBrains_Mono, Syne } from "next/font/google";

import { AppShell } from "../components/AppShell";
import "./globals.css";

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

const siteDescription =
  "Independently checkable Solana prediction-market outcomes and settlement receipts.";

const siteUrl = (() => {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/$/, "")}`;
  return "https://resolution-desk-defi.vercel.app";
})();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Resolution Desk",
    template: "%s · Resolution Desk",
  },
  description: siteDescription,
  applicationName: "Resolution Desk",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Resolution Desk",
    title: "Resolution Desk — Check what settled",
    description: siteDescription,
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Resolution Desk. Graphite Evidence and Settlement plates meet at a glowing seam.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Resolution Desk — Check what settled",
    description: siteDescription,
    images: ["/og.png"],
  },
};

const fontVars = {
  "--font-display": "var(--font-syne), Syne, sans-serif",
  "--font-body": "var(--font-dm-sans), DM Sans, sans-serif",
  "--font-mono":
    "var(--font-jetbrains), JetBrains Mono, ui-monospace, monospace",
} as CSSProperties;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${syne.variable} ${dmSans.variable} ${jetbrains.variable}`}
    >
      <body style={fontVars}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
