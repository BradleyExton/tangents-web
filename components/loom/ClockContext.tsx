"use client";

/** One clock for the route, handed down so every band counts off the same frame. */

import { createContext, useContext } from "react";
import type { Clock } from "@/lib/useClock";

const Ctx = createContext<Clock | null>(null);

export const ClockProvider = Ctx.Provider;

export function useLoomClock(): Clock {
  const clock = useContext(Ctx);
  if (!clock) throw new Error("loom: no clock above this band");
  return clock;
}
