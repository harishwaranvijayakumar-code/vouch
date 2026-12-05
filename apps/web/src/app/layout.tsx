import type { Metadata } from "next";
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700", "800"],
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Vouch — Deterministic RAG Grounding & Claim Attribution",
  description:
    "Nest.js control plane + Express.js wire data plane with atomic Redis Lua grounding gates quarantining unverified RAG claims.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${ibmPlexMono.variable} dark`}
    >
      <body className="min-h-screen antialiased selection:bg-[#00223E] selection:text-white">
        <Navbar />
        <main>{children}</main>
      </body>
    </html>
  );
}