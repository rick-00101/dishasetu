import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Mukta, Newsreader, Tiro_Devanagari_Hindi } from "next/font/google";
import "./globals.css";

const mukta = Mukta({ variable: "--font-mukta", subsets: ["devanagari", "latin"], weight: ["400", "500", "600", "700"] });
const tiro = Tiro_Devanagari_Hindi({ variable: "--font-tiro", subsets: ["devanagari", "latin"], weight: "400" });
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], weight: ["500", "600"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DishaSetu: 10वीं और 12वीं के बाद के रास्ते",
  description:
    "बोलकर पूछें या मार्कशीट दिखाएँ। सरकारी कॉलेज, परीक्षा, ख़र्च और छात्रवृत्ति की जाँची हुई जानकारी अपनी भाषा में सुनें।",
};

export const viewport: Viewport = { themeColor: "#FAF8F4", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className={`${mukta.variable} ${tiro.variable} ${newsreader.variable} ${jetbrains.variable}`}>
      <body>{children}</body>
    </html>
  );
}
