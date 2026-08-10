import type { Metadata, Viewport } from "next";
import PlateRoute from "@/components/plate/PlateRoute";

export const metadata: Metadata = {
  title: "TANGENTS — MOLT — Plate",
  description:
    "TANGENTS. MOLT, out now. One press sheet, two inks, never quite on top of each other.",
};

/** The phone paints its chrome in this. The root layout's value is the
 *  chooser's near-black, which leaves a visible seam above the press sheet's aubergine stock. */
export const viewport: Viewport = {
  themeColor: "#0E0711",
};

export default function Page() {
  return <PlateRoute />;
}
