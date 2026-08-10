import type { Metadata, Viewport } from "next";
import Shed from "@/components/shed/Shed";

export const metadata: Metadata = {
  title: "TANGENTS — Shed",
  description: "TANGENTS — MOLT. Windows cut in a plaster wall.",
};

/** The phone paints its chrome in this. The root layout's value is the
 *  chooser's near-black, which leaves a visible seam above the plaster wall. */
export const viewport: Viewport = {
  themeColor: "#B6B1A4",
};

export default function ShedPage() {
  return <Shed />;
}
