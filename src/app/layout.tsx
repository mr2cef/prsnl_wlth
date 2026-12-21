import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { headers } from "next/headers";

import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { ThemeProvider } from "@/components/theme-provider";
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
  // CSP nonce from the proxy for the theme script. Reading headers also renders every page
  // per request, which the nonce needs: a prerendered page would carry none.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${plexSans.variable} ${plexMono.variable}`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
          nonce={nonce}
        >
          {children}
          <Toaster richColors />
          <ServiceWorkerRegistration />
        </ThemeProvider>
      </body>
    </html>
  );
}
