import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Serif, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { GeistPixelSquare } from "geist/font/pixel";
import Nav from "@/components/Nav";
import WalletProvider from "@/components/WalletProvider";
import AgeGate from "@/components/AgeGate";
import FooterSwitch from "@/components/FooterSwitch";
import "./globals.css";

const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage" });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "The Long Con",
  description: "Vesper remembers how she fooled you. Your Guardian remembers how to stop her.",
  icons: { icon: "/brand/logo.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${instrument.variable} ${bricolage.variable} ${space.variable} ${mono.variable} ${GeistPixelSquare.variable}`}>
      <body>
        <WalletProvider>
          <AgeGate />
          <Nav />
          {children}
          <FooterSwitch />
        </WalletProvider>
      </body>
    </html>
  );
}
