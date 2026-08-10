/**
 * LOOM, in bone and oxblood — Polymeter's paper, which is where this whole
 * route came from.
 *
 * Exactly the same page as /loom, exactly the same component tree, one
 * attribute different. If anything about these two routes ever diverges beyond
 * the palette, the comparison they exist for is worthless.
 */

import LoomRoute from "@/components/loom/LoomRoute";

export default function LoomBonePage() {
  return <LoomRoute colourway="bone" />;
}
