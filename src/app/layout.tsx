import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { connection } from "next/server";

import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { Toaster } from "@/components/ui/sonner";
import { APP_NAME, APP_SHORT_NAME, APP_THEME_COLOR } from "@/lib/app-meta";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  title: APP_NAME,
  applicationName: APP_NAME,
  description: "Track your stock investments like a value investor",
  appleWebApp: { capable: true, title: APP_SHORT_NAME, statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: APP_THEME_COLOR,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Render every page per request: Next.js puts the CSP nonce from the proxy on its
  // scripts only then, a prerendered page would carry none and be blocked.
  await connection();

  // Always dark: no theme switch, so no theme script that would need the nonce
  return (
    <html lang="en" className="dark">
      <body className={`${plexSans.variable} ${plexMono.variable}`}>
        {children}
        <Toaster richColors theme="dark" />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
