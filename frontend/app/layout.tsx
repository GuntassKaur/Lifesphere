import type { Metadata } from "next";
import { Sora, Manrope, IBM_Plex_Mono, Cormorant_Garamond, Lora } from "next/font/google";
import "./globals.css";
import ThemeProvider from "@/providers/ThemeProvider";
import MotionProvider from "@/providers/MotionProvider";
import QueryProvider from "@/providers/QueryProvider";
import CustomCursor from "@/components/common/CustomCursor";
import AnimatedBackground from "@/components/background/AnimatedBackground";

import AuthProvider from "@/providers/AuthProvider";

const sora = Sora({
  variable: "--font-sora-var",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const manrope = Manrope({
  variable: "--font-manrope-var",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-mono-var",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-serif-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
});

const lora = Lora({
  variable: "--font-serif-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: {
    default: "LifeSphere — Intelligent Living & Household Management Platform",
    template: "%s | LifeSphere",
  },
  applicationName: "LifeSphere",
  description:
    "Your life. Your home. Your resources. One intelligent ecosystem. LifeSphere unites Personal Intelligence, GRIDMIND Energy Intelligence, Safe-to-Save Financial Intelligence, and Space Intelligence through the Adaptive Household Twin.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "LifeSphere",
    statusBarStyle: "black-translucent",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sora.variable} ${manrope.variable} ${ibmPlexMono.variable} ${cormorantGaramond.variable} ${lora.variable}`}>
      <body className="antialiased bg-[#F5EFE2] text-[#20160F] min-h-screen selection:bg-[#C4A068]/30 selection:text-[#20160F]">
        <QueryProvider>
          <ThemeProvider>
            <MotionProvider>
              <AuthProvider>
                {/* Premium warm ambient background */}
                <AnimatedBackground />
                <CustomCursor />
                
                {/* Main content slot */}
                <div className="relative z-10 min-h-screen flex flex-col">
                  {children}
                </div>
              </AuthProvider>
            </MotionProvider>
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

