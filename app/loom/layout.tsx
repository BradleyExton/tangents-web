import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "TANGENTS — Loom",
  description: "TANGENTS — MOLT. Toronto.",
};

/** The phone paints its chrome in this. The root layout's value is the
 *  chooser's near-black, which leaves a visible seam above the loom's warmed ink ground. */
export const viewport: Viewport = {
  themeColor: "#14151D",
};

export default function LoomLayout({ children }: { children: React.ReactNode }) {
  return children;
}
