import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const geist = localFont({
  src: "../../../packages/ui/src/assets/geist.woff2",
  weight: "400 600",
  variable: "--font-geist",
});

const serif = localFont({
  src: [
    { path: "../../../packages/ui/src/assets/instrument-serif.woff2", style: "normal" },
    { path: "../../../packages/ui/src/assets/instrument-serif-italic.woff2", style: "italic" },
  ],
  weight: "400",
  variable: "--font-serif",
  adjustFontFallback: "Times New Roman",
});

const description =
  "Add your services, connect your domain, and share one page that shows what is up.";

export const metadata: Metadata = {
  title: { default: "Vane: status pages, and nothing else", template: "%s · Vane" },
  description,
  openGraph: { title: "Vane", description, type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f5f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0c100f" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${serif.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans text-[0.9375rem] leading-normal tabular-nums">
        {children}
      </body>
    </html>
  );
}
