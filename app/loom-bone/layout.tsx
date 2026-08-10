import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "TANGENTS — Loom, bone",
  description: "TANGENTS — MOLT. Toronto.",
};

/** The phone paints its chrome in this. The root layout's value is the
 *  chooser's near-black, which leaves a visible seam above Polymeter's bone paper. */
export const viewport: Viewport = {
  themeColor: "#E8E0D2",
};

export default function LoomBoneLayout({ children }: { children: React.ReactNode }) {
  return children;
}
