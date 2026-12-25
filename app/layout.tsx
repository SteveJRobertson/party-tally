import "@fontsource/bowlby-one/latin-400.css";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Party Tally", template: "%s | Party Tally" },
  description: "Keep score together. Everyone joins from their own phone.",
};

export const viewport: Viewport = { themeColor: "#14503f" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
