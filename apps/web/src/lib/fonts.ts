import { Aref_Ruqaa, IBM_Plex_Sans_Arabic, Lobster, Plus_Jakarta_Sans } from "next/font/google";

/** Body text. */
export const latin = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-latin",
  display: "swap",
});

export const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

/**
 * Feature headings: a bold retro script close to the "Anwar Sarhad" lettering
 * in the logo. Swap it here if the owner supplies the logo's own font.
 */
export const script = Lobster({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-script",
  display: "swap",
});

/** Big Arabic headings: Ruqaa calligraphy, like "أنوار سرحد" in the logo. */
export const arabicDisplay = Aref_Ruqaa({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-arabic-display",
  display: "swap",
});
