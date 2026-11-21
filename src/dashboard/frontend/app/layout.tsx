import type { Metadata, Viewport } from "next";
import { Barlow, Geist_Mono, Teko } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const display = Teko({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-teko" });
const bodyFont = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-body" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: { default: "Painel", template: "%s · Painel" },
  description: "Painel de controle do bot.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0a0b0d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`dark ${display.variable} ${bodyFont.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans" suppressHydrationWarning>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        <Toaster theme="dark" richColors closeButton position="bottom-right" />
      </body>
    </html>
  );
}
