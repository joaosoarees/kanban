import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeColor } from "@/components/theme-color";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { THEME_COLORS } from "@/lib/theme-colors";
import { appUrl } from "@/server/app-url";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(appUrl("/")),
  title: { default: "Kanbanary", template: "%s · Kanbanary" },
  description: "Quadros, colunas e cards para times pequenos",
  openGraph: { siteName: "Kanbanary", type: "website", locale: "pt_BR" },
  twitter: { card: "summary_large_image" },
  appleWebApp: {
    capable: true,
    title: "Kanbanary",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <ThemeColor />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
