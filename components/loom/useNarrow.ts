"use client";

import { useEffect, useState } from "react";

/**
 * A band is only as legible as its cells are wide, so the narrow layout is a
 * band cut into fewer cells rather than the same band scaled down. Read after
 * mount so the server and the client agree on the first paint.
 */
export function useNarrow(px = 640): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${px}px)`);
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [px]);
  return narrow;
}
