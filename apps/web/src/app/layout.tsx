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

export const metadata: Metadata = {
  title: "Resolution Desk",
  description:
    "Independently checkable Solana prediction-market outcomes and settlement receipts.",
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
