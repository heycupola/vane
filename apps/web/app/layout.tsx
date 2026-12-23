import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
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

const description =
  "Add your services, connect your domain, and share one page that shows what is up.";

export const metadata: Metadata = {
  title: { default: "Vane: status pages, and nothing else", template: "%s · Vane" },
  description,
  openGraph: { title: "Vane", description, type: "website" },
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
