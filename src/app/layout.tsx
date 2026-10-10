import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/toast-provider";
import { Toaster } from "sonner";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { PWAUpdateNotification } from "@/components/pwa-update-notification";
import { PushForegroundBanner } from "@/components/push-foreground-banner";
import { ThemeProvider } from "@/components/theme-provider";
import { SessionProvider } from "@/components/providers/session-provider";
import { RefreshButtonGlobal } from "@/components/refresh-button";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Mosquée Omar",
  description: "Acceuil",
  icons: {
    icon: '/favicon.png',
    apple: '/icon-192x192.png',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Mosquée Omar',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#3b82f6',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head />
      <body className={inter.className} suppressHydrationWarning>
        <SessionProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            {children}
            <RefreshButtonGlobal />
            <ToastProvider />
            <Toaster position="top-center" richColors closeButton />
            <PushForegroundBanner />
            <PWAInstallPrompt />
            <PWAUpdateNotification />
          </ThemeProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
