import type { Metadata } from "next";
import { Archivo, EB_Garamond, IBM_Plex_Mono } from "next/font/google";

import "leaflet/dist/leaflet.css";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const garamond = EB_Garamond({
  subsets: ["latin"],
  variable: "--font-garamond",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: "400",
});

export const metadata: Metadata = {
  title: "Heraldia — One surname. A visual history.",
  description:
    "Research the probable historical, linguistic, and geographic context of a surname and create an original artistic emblem.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${archivo.variable} ${garamond.variable} ${mono.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
