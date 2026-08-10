"use client";

/**
 * The transport — the film itself, running down the edge of the page.
 *
 * It is not a widget laid on top of the room; it is the rebate. A strip of
 * stock with sprocket holes down both edges, a shutter at the head of it, a
 * take-up spool at the foot, and a gate travelling between them. It is fixed to
 * the edge of the document and the room is inset by exactly its width, so it
 * never crosses a line of type and the hero's light meter never has to answer
 * for it.
 *
 * ── how it reads position ────────────────────────────────────────────────
 *
 * Graphically, the way film does, and with no digits anywhere on it:
 *
 *   the leader   the whole strip at rest — clear stock, frame lines, nothing
 *                developed. The perforations drift and the spool turns, slowly,
 *                because the room is awake before the record is.
 *   the run      the length that has been taken up. It develops behind the gate
 *                — magnesium at the head cooling to cyanotype — and it is
 *                simply the fraction of the strip that is through.
 *   the gate     a bracket travelling from the head of the strip to the foot,
 *                with a blade that beats on the room's heat.
 *
 * A screen reader gets what the picture gets, in words: the strip is a slider
 * with an `aria-valuetext` in minutes and seconds. Track times are ordinary
 * content; nothing about the measured grid is ever said, drawn or announced.
 *
 * ── seeking ─────────────────────────────────────────────────────────────
 *
 * Click or drag anywhere on the strip; arrow keys step five seconds, page keys
 * thirty, Home and End go to the ends. Down and right are later, up and left
 * are earlier — the film runs from the head of the strip to the foot, and the
 * keys follow the picture rather than the ARIA convention for an abstract
 * vertical slider, which would have Up mean forward and read as backwards here.
 *
 * Seeking works while the record is stopped, which the clock alone cannot show:
 * `state.time` is zero at rest by design. So position is read from the audio
 * element itself whenever the record is not locked, and the film is cued to the
 * frame you picked, ready to run from there.
 */

import { useEffect, useRef } from "react";
import { DURATION } from "@/lib/song";
import { useTransport, type Clock } from "@/lib/useClock";
import styles from "@/app/flash/flash.module.css";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Minutes and seconds, spelled out, for the one place words are better. */
function spoken(sec: number) {
  const whole = Math.max(0, Math.round(sec));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  const mm = m === 1 ? "1 minute" : `${m} minutes`;
  const ss = s === 1 ? "1 second" : `${s} seconds`;
  return m > 0 ? `${mm} ${ss}` : ss;
}

/**
 * The shutter. Closed is a filled aperture, open is a hole with a rim — and it
 * is the only thing on the rail that carries a name, because it is the only
 * thing on it that is a command.
 */
function ShutterButton({ clock }: { clock: Clock }) {
  const playing = useTransport(clock);
  return (
    <button
      type="button"
      className={`${styles.railShutter}${playing ? ` ${styles.railOpen}` : ""}`}
      onClick={() => clock.toggle()}
    >
      <span className={styles.railIris} aria-hidden="true" />
      <span className={styles.vh}>{playing ? "Pause the record" : "Play the record"}</span>
    </button>
  );
}

export function Transport({ clock }: { clock: Clock }) {
  const railRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const runRef = useRef<HTMLDivElement>(null);
  const perfRef = useRef<HTMLDivElement>(null);
  const gateRef = useRef<HTMLDivElement>(null);
  const hubRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const strip = stripRef.current;
    const run = runRef.current;
    const perf = perfRef.current;
    const gate = gateRef.current;
    const hub = hubRef.current;
    if (!rail || !strip || !run || !perf || !gate || !hub) return;

    /** Which way the film runs. Down the edge on a desktop, across the foot on
     *  a phone — one mechanism, measured rather than guessed at. */
    let vertical = true;
    let len = 0;
    /** Last position written out. Reset by a measure, because both the clip and
     *  the gate are in the axis and the length that has just changed. */
    let wroteP = -1;

    const measure = () => {
      const r = strip.getBoundingClientRect();
      vertical = r.height >= r.width;
      len = vertical ? r.height : r.width;
      strip.setAttribute("aria-orientation", vertical ? "vertical" : "horizontal");
      wroteP = -1;
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(strip);

    /* ── seeking ─────────────────────────────────────────────────── */

    /** Where the record is, whether or not it is running. */
    const positionNow = () => clock.element()?.currentTime ?? 0;
    const seekFrac = (f: number) => clock.seek(clamp01(f) * DURATION);
    const fracFrom = (e: PointerEvent) => {
      const r = strip.getBoundingClientRect();
      return vertical
        ? (e.clientY - r.top) / (r.height || 1)
        : (e.clientX - r.left) / (r.width || 1);
    };

    let dragging = false;
    let lastSeek = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      try {
        strip.setPointerCapture(e.pointerId);
      } catch {
        /* a capture that will not take is not worth failing a click over */
      }
      seekFrac(fracFrom(e));
      lastSeek = performance.now();
      strip.focus();
      e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      // Dragging a media element's currentTime at frame rate makes it stutter;
      // sixty milliseconds is smooth to the hand and kind to the decoder.
      const now = performance.now();
      if (now - lastSeek < 60) return;
      lastSeek = now;
      seekFrac(fracFrom(e));
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      seekFrac(fracFrom(e));
      try {
        strip.releasePointerCapture(e.pointerId);
      } catch {
        /* already gone */
      }
    };

    strip.addEventListener("pointerdown", onDown);
    strip.addEventListener("pointermove", onMove);
    strip.addEventListener("pointerup", onUp);
    strip.addEventListener("pointercancel", onUp);

    const onKey = (e: KeyboardEvent) => {
      let d = 0;
      switch (e.key) {
        case "ArrowUp":
        case "ArrowLeft":
          d = -5;
          break;
        case "ArrowDown":
        case "ArrowRight":
          d = 5;
          break;
        case "PageUp":
          d = -30;
          break;
        case "PageDown":
          d = 30;
          break;
        case "Home":
          clock.seek(0);
          e.preventDefault();
          return;
        case "End":
          clock.seek(Math.max(0, DURATION - 0.25));
          e.preventDefault();
          return;
        default:
          return;
      }
      clock.seek(Math.max(0, Math.min(DURATION, positionNow() + d)));
      e.preventDefault();
    };
    strip.addEventListener("keydown", onKey);

    /* ── the frame loop ──────────────────────────────────────────── */

    let wroteSaid = -99;
    let drift = 0;
    let spin = 0;
    let wroteBeat = -1;

    const unsub = clock.subscribe((s) => {
      const t = s.playing ? s.time : positionNow();
      const p = DURATION > 0 ? clamp01(t / DURATION) : 0;

      if (Math.abs(p - wroteP) > 0.0012) {
        const back = ((1 - p) * 100).toFixed(2);
        run.style.clipPath = vertical ? `inset(0 0 ${back}% 0)` : `inset(0 ${back}% 0 0)`;
        const px = (p * len).toFixed(1);
        gate.style.transform = vertical
          ? `translate3d(0,${px}px,0)`
          : `translate3d(${px}px,0,0)`;
        wroteP = p;
      }

      // Announced once a second at most, and only in ordinary time.
      if (Math.abs(t - wroteSaid) >= 1) {
        wroteSaid = t;
        strip.setAttribute("aria-valuenow", t.toFixed(0));
        strip.setAttribute("aria-valuetext", `${spoken(t)} of ${spoken(DURATION)}`);
      }

      // Under reduced motion the film does not run: the gate still moves,
      // because that is information, but nothing on the rail is animated.
      if (s.reduced) return;

      // The one number that separates the two states most plainly: how fast the
      // stock is going through. A crawl at rest, and it never stops.
      const rate = s.playing ? 34 + s.heat * 52 : 6;
      drift += s.dt * rate;
      if (drift >= 16) drift %= 16;
      perf.style.transform = vertical
        ? `translate3d(0,${drift.toFixed(2)}px,0)`
        : `translate3d(${drift.toFixed(2)}px,0,0)`;

      spin += s.dt * (s.playing ? 130 + s.heat * 240 : 22);
      if (spin >= 360) spin %= 360;
      hub.style.transform = `rotate(${spin.toFixed(1)}deg)`;

      const beat = s.playing ? Math.min(1, s.heat) : Math.min(0.42, s.heat * 0.42);
      if (Math.abs(beat - wroteBeat) > 0.012) {
        rail.style.setProperty("--beat", beat.toFixed(3));
        wroteBeat = beat;
      }
    });

    return () => {
      unsub();
      ro.disconnect();
      strip.removeEventListener("pointerdown", onDown);
      strip.removeEventListener("pointermove", onMove);
      strip.removeEventListener("pointerup", onUp);
      strip.removeEventListener("pointercancel", onUp);
      strip.removeEventListener("keydown", onKey);
    };
  }, [clock]);

  return (
    <div className={styles.rail} ref={railRef} role="group" aria-label="Film transport">
      <ShutterButton clock={clock} />

      <div
        className={styles.railStrip}
        ref={stripRef}
        role="slider"
        tabIndex={0}
        aria-label="Position in the record"
        aria-valuemin={0}
        aria-valuemax={Math.round(DURATION)}
        aria-valuenow={0}
        aria-valuetext={`0 seconds of ${spoken(DURATION)}`}
      >
        <span className={styles.railStock} aria-hidden="true" />
        <span className={styles.railRun} ref={runRef} aria-hidden="true" />
        <span className={styles.railPerf} ref={perfRef} aria-hidden="true" />
        <span className={styles.railGate} ref={gateRef} aria-hidden="true" />
      </div>

      <div className={styles.railSpool} aria-hidden="true">
        <span className={styles.railHub} ref={hubRef} />
      </div>
    </div>
  );
}
