"use client";

/**
 * SHED.
 *
 * One plaster wall, fixed behind the whole page. It does not scroll away, it
 * does not repeat and it does not restart per section. Scrolling changes the
 * cuts, not the wall.
 *
 * Everything else on the page is a hole in it — the name, the album title, the
 * five track titles, the four apertures for the shows, the address. Every hole
 * shows the same photograph at the same registration, and every hole drifts off
 * that registration on a whole number of pulses of its own. All those counts
 * divide forty-eight, so once every forty-eight the page comes into agreement
 * and the whole thing is one continuous photograph seen through a broken wall.
 *
 * The wall is a lit surface, so it is alive before anything is playing. When
 * the record arrives it drags every hole into register at once and lets them
 * back out over about a second and a half. That is the event.
 *
 * And then it stays different, which is the other half of it. Resting and
 * playing are two settings of the same wall, not on and off:
 *
 *   drift      every hole moves further off registration with the record on.
 *   agreement  at rest the page comes into full agreement every forty-eighth
 *              pulse and that is all. With the record on it half-agrees on the
 *              twenty-fourth as well, and the full one no longer merely happens
 *              — the wall is pulled bodily into register on the beat and lets
 *              go again, so the best idea on this page becomes an event that
 *              recurs rather than a frame you might miss.
 *   the room   turns over twice as often.
 *   the light  the cobalt rides harder and the plaster is lit brighter.
 *
 * None of it is what starts the motion. The resting wall is the same wall at a
 * lower amplitude, and it is moving before anything has been clicked.
 */

import { useEffect, useMemo, useRef } from "react";
import { AUDIO_SRC, BAND, PHOTOS, TAGLINE } from "@/lib/content";
import { useClock } from "@/lib/useClock";
import Breach from "./Breach";
import Contact from "./Contact";
import Dates from "./Dates";
import Hero from "./Hero";
import Record from "./Record";
import Transport from "./Transport";
import styles from "./shed.module.css";
import { WallCtx } from "./useWall";
import { AGREE, SWAP_LIVE, SWAP_REST, Wall } from "./wall";

/** The rooms behind the wall, in the order they are found. */
const SHOTS = [
  PHOTOS.groupSuits,
  PHOTOS.masksGuns,
  PHOTOS.groupProps,
  PHOTOS.groupBasement,
  PHOTOS.blindfold,
];

/** How fast the pull-into-register from the record arriving lets go, per second. */
const SNAP_DECAY = 2.4;
/** How fast the agreement flare fades, per second. */
const AGREE_DECAY = 3.0;
/** How fast the pull-into-register on a beat lets go. Quicker: it is a jab. */
const BEAT_DECAY = 5.4;

/**
 * How far the cuts drift with nothing playing, against how far they drift with
 * the record on. Sedated is a lower amplitude of the same life, never stillness
 * — at this setting the holes are still travelling most of a fifth of the
 * photograph, and they are doing it from the first frame the page renders.
 */
const REST_GAIN = 0.6;
/** How fast the wall comes up to the record, and settles back after it. */
const LIVE_RATE = 1.3;

/** How hard the wall is pulled into register on a full agreement, playing. */
const BEAT_PULL = 0.55;
/** How bright a full agreement flares, resting and playing. */
const FLARE_REST = 0.62;
/** And the half-agreement on the twenty-fourth, which only happens playing. */
const HALF_FLARE = 0.4;

/** Scroll speed, in px/s, that counts as a full knock on the plaster. */
const KNOCK_AT = 2600;
/** How fast the plaster settles after one, per second. */
const KNOCK_DECAY = 3.4;

export default function Shed() {
  const clock = useClock(AUDIO_SRC);
  const wall = useMemo(() => new Wall(SHOTS), []);

  const rootRef = useRef<HTMLDivElement>(null);
  const snapRef = useRef(0);
  const beatRef = useRef(0);
  const agreeRef = useRef(0);
  const liveRef = useRef(0);
  const knockRef = useRef(0);
  const lastY = useRef(0);
  const lastAgree = useRef(-1);
  const lastHeat = useRef(-1);
  const lastLive = useRef(-1);
  const lastKnock = useRef(-1);

  // Measure, then measure again once the fonts and the layout have settled.
  // Idempotent, because StrictMode mounts this twice in development.
  useEffect(() => {
    wall.preload();

    const relayout = () => wall.layout();
    relayout();

    const raf = requestAnimationFrame(relayout);
    const t1 = window.setTimeout(relayout, 240);
    const t2 = window.setTimeout(relayout, 900);

    if (typeof document !== "undefined" && document.fonts) {
      document.fonts.ready.then(relayout).catch(() => {});
    }

    let d = 0;
    const debounced = () => {
      window.clearTimeout(d);
      d = window.setTimeout(relayout, 90);
    };

    // Only on a genuine width change, or re-measuring would chase its own tail.
    const ro = new ResizeObserver(() => {
      if (wall.widthChanged()) debounced();
    });
    if (rootRef.current) ro.observe(rootRef.current);

    window.addEventListener("resize", debounced);
    window.addEventListener("orientationchange", debounced);
    window.addEventListener("load", relayout);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(d);
      ro.disconnect();
      wall.cancelPendingLayout();
      window.removeEventListener("resize", debounced);
      window.removeEventListener("orientationchange", debounced);
      window.removeEventListener("load", relayout);
    };
  }, [wall]);

  // One subscriber for the whole page. It writes background positions to the
  // cuts, runs the scroll set pieces and sets four custom properties on the
  // root — and nothing anywhere re-renders.
  useEffect(
    () =>
      clock.subscribe((s) => {
        // How much of the record is in the room. Eased, so pressing play is a
        // swell into the new state rather than a switch thrown.
        const wantLive = s.playing ? 1 : 0;
        const lk = 1 - Math.exp(-s.dt * LIVE_RATE);
        const nextLive = liveRef.current + (wantLive - liveRef.current) * lk;
        liveRef.current = Math.abs(wantLive - nextLive) < 0.001 ? wantLive : nextLive;
        const live = s.reduced ? 0 : liveRef.current;

        if (snapRef.current > 0) {
          snapRef.current *= Math.exp(-s.dt * SNAP_DECAY);
          if (snapRef.current < 0.002) snapRef.current = 0;
        }

        if (s.stepped && s.step >= 0) {
          if (s.step % AGREE === 0) {
            agreeRef.current = FLARE_REST + (1 - FLARE_REST) * live;
            // The whole wall is yanked home on the beat, then let go. At rest
            // this is nothing: the agreement is a thing that happens to be
            // true, and only the record makes it a thing that is done.
            if (live > 0.02) beatRef.current = BEAT_PULL * live;
          } else if (s.step % (AGREE / 2) === 0 && live > 0.02) {
            // Half the page's counts are home here too. Playing, it is worth
            // saying so; at rest it would only blur the real one.
            agreeRef.current = Math.max(agreeRef.current, HALF_FLARE * live);
          }
        }

        if (agreeRef.current > 0) {
          agreeRef.current *= Math.exp(-s.dt * AGREE_DECAY);
          if (agreeRef.current < 0.002) agreeRef.current = 0;
        }
        if (beatRef.current > 0) {
          beatRef.current *= Math.exp(-s.dt * BEAT_DECAY);
          if (beatRef.current < 0.002) beatRef.current = 0;
        }

        // Scroll speed, taken off the wall's own frame rather than a listener.
        const y = window.scrollY;
        if (s.dt > 0) {
          const v = Math.abs(y - lastY.current) / s.dt / KNOCK_AT;
          if (v > knockRef.current) knockRef.current = v > 1 ? 1 : v;
        }
        lastY.current = y;
        if (knockRef.current > 0) {
          knockRef.current *= Math.exp(-s.dt * KNOCK_DECAY);
          if (knockRef.current < 0.004) knockRef.current = 0;
        }

        wall.snap = Math.max(snapRef.current, beatRef.current);
        wall.gain = REST_GAIN + (1 - REST_GAIN) * live;
        // A room change is a hard cut, so it stays on the slow count for anyone
        // who has asked for less motion.
        wall.swap = live > 0.5 && !s.reduced ? SWAP_LIVE : SWAP_REST;
        wall.frame(s);

        const root = rootRef.current;
        if (!root) return;

        // A quiet page writes none of these on most frames.
        const a = s.reduced ? agreeRef.current * 0.35 : agreeRef.current;
        if (Math.abs(a - lastAgree.current) > 0.012 || (a === 0 && lastAgree.current !== 0)) {
          lastAgree.current = a;
          root.style.setProperty("--agree", a.toFixed(3));
        }
        const h = s.heat;
        if (Math.abs(h - lastHeat.current) > 0.012 || (h === 0 && lastHeat.current !== 0)) {
          lastHeat.current = h;
          root.style.setProperty("--heat", h.toFixed(3));
        }
        // The light is a slow crossfade rather than movement, so a visitor who
        // has asked for less motion still gets some of the difference between
        // a resting wall and a wall with the record in the room — just not the
        // drift, the pull into register or the faster room, all of which are
        // held off above.
        const lv = s.reduced ? liveRef.current * 0.45 : live;
        if (Math.abs(lv - lastLive.current) > 0.006) {
          lastLive.current = lv;
          root.style.setProperty("--live", lv.toFixed(3));
        }
        const k = s.reduced ? 0 : knockRef.current;
        if (Math.abs(k - lastKnock.current) > 0.012 || (k === 0 && lastKnock.current !== 0)) {
          lastKnock.current = k;
          root.style.setProperty("--knock", k.toFixed(3));
        }
      }),
    [clock, wall],
  );

  // The clamp audit, reachable from a console in development only. A cut that
  // drifts off the edge of the photograph shows plaster and swallows whatever
  // was written across it, and that has happened once already; `Wall.scan`
  // walks every phase of every cut so a sweep of scroll positions and viewport
  // sizes is a proof rather than a spot check. See the method for what it
  // reports and what a clean result looks like.
  // The clock goes with it, because `shedClock.state.reduced = true` is the
  // only way to see the reduced-motion wall without changing a system setting.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as unknown as { shedWall?: Wall; shedClock?: typeof clock };
    w.shedWall = wall;
    w.shedClock = clock;
    return () => {
      delete w.shedWall;
      delete w.shedClock;
    };
  }, [wall, clock]);

  // The record arriving pulls every hole on the page into register at once.
  useEffect(
    () =>
      clock.onTransport((playing) => {
        if (playing) snapRef.current = 1;
        rootRef.current?.classList.toggle(styles.playing, playing);
      }),
    [clock],
  );

  return (
    <WallCtx.Provider value={wall}>
      <div className={styles.shed} ref={rootRef}>
        <div className={styles.wall} aria-hidden="true" />
        <svg
          className={styles.crack}
          viewBox="0 0 1000 1000"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <g fill="none" stroke="rgba(21,20,15,0.20)" strokeWidth="1.1">
            <path d="M812 -12 L806 84 L836 150 L820 232 L858 320 L844 402" />
            <path d="M836 150 L896 178" />
            <path d="M820 232 L764 258" />
            <path d="M-12 642 L74 668 L112 640 L188 692 L232 676" />
          </g>
          <g fill="rgba(21,20,15,0.15)">
            <circle cx="248" cy="118" r="2.3" />
            <circle cx="261" cy="127" r="1.4" />
            <circle cx="700" cy="884" r="2.1" />
            <circle cx="470" cy="330" r="1.6" />
          </g>
        </svg>
        <div className={styles.wash} aria-hidden="true" />
        <div className={styles.lit} aria-hidden="true" />
        <div className={styles.dust} aria-hidden="true" />

        <div className={styles.top}>
          <div className={styles.lbl}>{BAND}</div>
          <div className={styles.lblK}>{TAGLINE}</div>
        </div>

        {/* Fixed, so its place in the source is free — and the record is the
            first thing a keyboard should reach. */}
        <Transport clock={clock} />

        <main className={styles.page}>
          <Hero clock={clock} />
          <Breach />
          <Record />
          <Dates />
          <Contact />
          <div className={styles.tail}>
            <a className={styles.wayOut} href="/">
              <span aria-hidden="true">&larr;</span> Three more rooms
            </a>
          </div>
        </main>

        <div className={styles.grain} aria-hidden="true" />
      </div>
    </WallCtx.Provider>
  );
}
