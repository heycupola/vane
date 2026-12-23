import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { DESCRIPTION, GOOGLE_SITE_VERIFICATION, SEARCHABLE, SITE_URL, TITLE } from "@/lib/site";
import "./globals.css";

const sans = localFont({
  src: "../../../packages/ui/src/assets/host-grotesk.woff2",
  weight: "300 600",
  variable: "--font-host",
});

const mono = localFont({
  src: "../../../packages/ui/src/assets/azeret-mono.woff2",
  weight: "400 700",
  variable: "--font-azeret",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s · Vane" },
  description: DESCRIPTION,
  applicationName: "Vane",
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", siteName: "Vane" },
  twitter: { card: "summary_large_image" },
  robots: SEARCHABLE ? { index: true, "max-image-preview": "large" } : { index: false },
  verification: { google: GOOGLE_SITE_VERIFICATION },
};

/* The top of the clear sky, by day and after dark. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#093c8e" },
    { media: "(prefers-color-scheme: dark)", color: "#030817" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="font-sans leading-normal">{children}</body>
    </html>
  );
}
