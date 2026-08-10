import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TANGENTS",
  description: "TANGENTS — MOLT. Toronto.",
  /**
   * Not indexed, deliberately.
   *
   * The tracklist, the running times, the four live dates and the booking
   * address on this site are placeholder — see the note at the top of
   * lib/content.ts. Until the band supplies the real ones, this must not
   * become the findable web presence for their name: nobody should be able to
   * search their way to a gig list that isn't real or an address that doesn't
   * receive mail. Anyone with the link can still read it.
   *
   * Remove this, and app/robots.ts, when the content is real.
   */
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  /**
   * `cover` is what makes env(safe-area-inset-*) resolve to anything. Three of
   * the routes pin a transport to the foot of the screen and inset it by the
   * home indicator; without this the browser insets the layout viewport
   * instead, which is safe but throws the strip away.
   */
  viewportFit: "cover",
  /**
   * Each route paints its own ground and overrides this in its own segment —
   * a phone draws its chrome in this colour, and a global near-black leaves a
   * visible seam above SHED's plaster or PLATE's aubergine. This value is only
   * the chooser's.
   */
  themeColor: "#0e0e0e",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
