import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

import { FitGuardPreloader } from "@/components/fitguard-preloader";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://fitguardai.vercel.app"),
  title: "FitGuard AI — Predict Returns. Understand Customers. Prevent Losses.",
  description:
    "AI-powered fashion e-commerce return prevention and customer experience intelligence platform.",
  openGraph: {
    title: "FitGuard AI — Return Prevention Intelligence",
    description:
      "Predict avoidable returns, diagnose root causes, recommend better clothing sizes, and quantify ROI in one closed-loop SaaS platform.",
    type: "website",
    siteName: "FitGuard AI",
    images: [
      {
        url: "/og-preview.png",
        width: 1440,
        height: 900,
        alt: "FitGuard AI — AI-Powered Return Prevention Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "FitGuard AI — Predict Returns. Understand Customers. Prevent Losses.",
    description:
      "AI-powered fashion e-commerce return prevention and customer experience intelligence platform.",
    images: ["/og-preview.png"],
  },
};

// Runs synchronously before first paint so light/dark mode never flashes on reload.
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('fitguard-theme');if(t==='light'){document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');}}catch(e){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <FitGuardPreloader />
        {children}
      </body>
    </html>
  );
}
