import type { Metadata } from "next";
import { Inter, Newsreader, JetBrains_Mono, Onest } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-serif",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

import { Preloader } from "@/components/preloader";

export const metadata: Metadata = {
  title: "Ghost — Autonomous B2B Lead Generation, 1M+ Database, Scraper Hub & AI CRM",
  description: "Extract verified accounts across Google Maps, LinkedIn & Clutch. Query 1M+ B2B leads, automate email sequencing, and close deals in our AI-powered CRM.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${onest.variable} ${newsreader.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Preloader>{children}</Preloader>
      </body>
    </html>
  );
}
