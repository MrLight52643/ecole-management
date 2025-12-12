import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/toast-provider";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Mosquée Omar",
  description: "Application de gestion scolaire complète",
  icons: {
    icon: '/favicon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <head>
        {/* Preconnect to Supabase for faster image loading */}
        <link rel="preconnect" href="https://mxhvcgxzjrophndsklmb.supabase.co" />
        <link rel="dns-prefetch" href="https://mxhvcgxzjrophndsklmb.supabase.co" />
      </head>
      <body className={inter.className}>
        {children}
        <ToastProvider />
      </body>
    </html>
  );
}
