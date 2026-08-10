import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "TANGENTS — Flash",
  description: "TANGENTS — MOLT. A dark room lit only by the camera.",
};

/** The phone paints its chrome in this. The root layout's value is the
 *  chooser's near-black, which leaves a visible seam above the dark room. */
export const viewport: Viewport = {
  themeColor: "#04060F",
};

export default function FlashLayout({ children }: { children: ReactNode }) {
  return children;
}
