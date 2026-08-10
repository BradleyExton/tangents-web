/**
 * The one write a band makes per step: put the count on a cell, leave a
 * short trail of open cells behind it, and put back whatever the cells it
 * has left were before.
 *
 * No layout is read and no state is set — it is class names on at most a
 * handful of elements, and only on the frames where the count actually moved
 * or the trail changed length.
 *
 * The trail's length is asked for on every frame rather than fixed when the
 * band is built, because it is one of the levers the record drives: while the
 * record is locked on, every band on the page carries a longer trail and the
 * weave is visibly running hotter. The caller decides how long; this only
 * clamps it to what there is room for.
 */

export type Depth = number | (() => number);

export function makePainter(
  kids: readonly HTMLElement[],
  bases: readonly string[],
  trail: readonly string[],
  /** How many cells the trail should cover. A function is read every frame. */
  depth?: Depth,
): (index: number) => boolean {
  const n = kids.length;
  let prev = -1;
  let prevDepth = 0;

  return (index: number): boolean => {
    if (n === 0) return false;

    const want = typeof depth === "function" ? depth() : depth ?? trail.length;
    const d = Math.max(1, Math.min(trail.length, n, Math.round(want)));
    if (index === prev && d === prevDepth) return false;

    if (prev >= 0) {
      for (let j = 0; j < prevDepth; j++) {
        const k = ((prev - j) % n + n) % n;
        kids[k].className = bases[k];
      }
    }
    // painted back to front so the lit cell wins on a band shorter than the trail
    for (let j = d - 1; j >= 0; j--) {
      const k = ((index - j) % n + n) % n;
      kids[k].className = bases[k] + " " + trail[j];
    }
    prev = index;
    prevDepth = d;
    return true;
  };
}

/** Where a band of `count` cells is counting, given the clock's pulse. */
export function leadIndex(pulse: number, count: number, rate: number): number {
  if (count <= 0) return 0;
  const step = Math.floor(pulse * rate);
  return ((step % count) + count) % count;
}
