import "@fontsource/bowlby-one/latin-400.css";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Party Tally", template: "%s | Party Tally" },
  description: "Keep score together. Everyone joins from their own phone.",
  appleWebApp: { capable: true, title: "Party Tally", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#14503f", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
