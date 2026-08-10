/**
 * LOOM, in ink and brass — the blue and the yellow, recalibrated.
 *
 * The page itself lives in components/loom/LoomRoute.tsx, because /loom-bone is
 * the same page in the other colourway and the two must not be able to drift
 * apart. Everything here is one word.
 */

import LoomRoute from "@/components/loom/LoomRoute";

export default function LoomPage() {
  return <LoomRoute colourway="ink" />;
}
