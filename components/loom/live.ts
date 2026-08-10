/**
 * Two scalars that the whole route is driven from, and neither of them is a
 * piece of state.
 *
 * `live` is the sustained difference the record makes. It is not the heat
 * envelope: heat spikes on an onset and is gone in a fifth of a second, which
 * is what makes the arrival an *event*. Live is the floor under it — it climbs
 * to one over about a second when the record locks on and sinks back over two
 * when it stops, and while it is up the loom is worked harder: the trail behind
 * every count runs deeper, the ink opens further, the sulphur comes up, the
 * bands tie to each other more readily and more of the photograph burns
 * through.
 *
 * Nothing here ever reaches zero motion. Live is an amplitude, not a switch:
 * at rest every one of those levers is still moving, just less far.
 */

import type { ClockState } from "@/lib/useClock";

/**
 * A smoother for the playing state, per component. Call it once per frame with
 * the clock state and it returns 0-1. Frame-rate independent, so it settles in
 * the same wall-clock time on a 60Hz phone and a 120Hz laptop.
 */
export function makeLive(rise = 2.6, fall = 1.1): (s: ClockState) => number {
  let v = 0;
  return (s: ClockState) => {
    const target = s.playing ? 1 : 0;
    const rate = target > v ? rise : fall;
    const dt = s.dt > 0 ? s.dt : 0;
    v += (target - v) * (1 - Math.exp(-dt * rate));
    if (v < 0.0008) v = 0;
    else if (v > 0.9992) v = 1;
    return v;
  };
}

/** 0 below `a`, 1 above `b`, smoothstep between. The shape of every set piece. */
export function ramp(x: number, a: number, b: number): number {
  if (b <= a) return x >= b ? 1 : 0;
  const t = x < a ? 0 : x > b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
}

/** Clamp to 0-1. */
export function unit(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
