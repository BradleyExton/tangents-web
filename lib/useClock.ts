"use client";

/**
 * The engine. The only animation logic shared by the four routes.
 *
 * It runs one requestAnimationFrame loop and, on every frame, writes the
 * current position into a single mutable object and hands that object to every
 * subscriber. It never calls setState in a frame and nothing that reads it
 * re-renders — subscribers are expected to write to the DOM or to a canvas
 * directly.
 *
 * Two timebases:
 *
 *   idle    a free clock of its own, running a shade slower than the record.
 *           This is the resting state and it is the default. The page is
 *           moving the instant it renders; the music is never what starts it.
 *
 *   locked  the recording's own measured grid. One pulse per real onset,
 *           with the strength of that onset.
 *
 * `pulse` is monotonic across the switch: locking on adds an offset rather than
 * jumping to the record's absolute position, so nothing snaps backwards when
 * the music arrives or when it is paused. What makes the arrival an event is
 * the heat spike and whatever each route does with it, not a discontinuity.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DURATION,
  PULSE_COUNT,
  PULSE_STRENGTH,
  SECTIONS,
  pulseAt,
  pulseIndexAt,
  sectionIndexAt,
} from "./song";

/** Milliseconds per pulse at rest. Slightly behind the record's own 157.9. */
export const IDLE_PULSE_MS = 190;
/** Milliseconds per pulse at rest when the visitor has asked for less motion. */
export const IDLE_PULSE_MS_REDUCED = 620;

/** Idle pulses spent in each section of the record before moving to the next. */
const IDLE_SECTION_PULSES = 64;

/**
 * At rest the strength of each pulse is read from the record's own measured
 * attacks, cycled — so the resting state breathes the way the record does
 * without any audio. The last two dozen onsets are the outro fading out; they
 * are left out of the cycle so an idle page never goes flat for ten seconds.
 */
const IDLE_STRENGTH_SPAN = PULSE_COUNT - 24;

/** How fast the heat envelope decays, per second. */
const HEAT_DECAY = 6.5;

export interface ClockState {
  /** performance.now() for this frame, ms. */
  now: number;
  /** Seconds since the previous frame, clamped to 0.1 so a tab-out cannot jump. */
  dt: number;

  /** Fractional pulse. Whole numbers are onsets. Monotonic, never resets. */
  pulse: number;
  /** Math.floor(pulse). */
  step: number;
  /** True on the one frame where `step` changed. */
  stepped: boolean;

  /** Attack strength, 0-1, of the onset at `step`. */
  strength: number;
  /** A decaying 0-1 envelope, kicked by strong onsets and by the music arriving. */
  heat: number;

  /** True while locked to the recording. */
  playing: boolean;
  /** Seconds into the recording. 0 at rest. */
  time: number;
  /** 0-1 through the recording. 0 at rest. */
  progress: number;

  /** Index into SECTIONS. Real when locked; cycling when at rest. */
  section: number;
  /** SECTIONS[section].g — how many pulses this stretch counts in. */
  grouping: number;

  /** prefers-reduced-motion. */
  reduced: boolean;
}

export type Subscriber = (state: ClockState) => void;

export interface Clock {
  /** Mutated in place every frame. Read it; do not hold references to its fields. */
  readonly state: ClockState;
  /** Register a per-frame callback. Returns an unsubscribe function. */
  subscribe(fn: Subscriber): () => void;
  play(): void;
  pause(): void;
  toggle(): void;
  /** Move the record. Keeps the count monotonic across the jump. */
  seek(seconds: number): void;
  /** Where the record is cued, in seconds, playing or not. */
  position(): number;
  /** Register a callback for play/pause/ended. Not called per frame. */
  onTransport(fn: (playing: boolean) => void): () => void;
  /** prefers-reduced-motion. Correct from the first client render, so it is
   *  safe to read as a component attaches, before any effect has run. */
  reduced(): boolean;
  /** The audio element, once mounted. */
  element(): HTMLAudioElement | null;
}

function makeState(reduced: boolean): ClockState {
  return {
    now: 0,
    dt: 0,
    pulse: 0,
    step: -1,
    stepped: false,
    strength: 0,
    heat: 0,
    playing: false,
    time: 0,
    progress: 0,
    section: 0,
    grouping: SECTIONS[0].g,
    reduced,
  };
}

/**
 * Mount the engine. Call once per route, at the top of the page, and pass the
 * returned clock down. The object identity is stable for the life of the page,
 * so it is safe in effect dependency lists.
 */
/** Read the media query, or false on the server. */
function prefersReduced(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function useClock(src: string): Clock {
  const stateRef = useRef<ClockState>(null as unknown as ClockState);
  // Seeded during the first client render, not in an effect. Child effects run
  // before the parent's, so anything that reads clock.state.reduced as it
  // attaches would otherwise always see false on the first pass and have to go
  // to matchMedia itself. It is only ever read, never rendered, so seeding it
  // here cannot desynchronise hydration.
  if (stateRef.current === null) stateRef.current = makeState(prefersReduced());

  const subsRef = useRef<Set<Subscriber>>(null as unknown as Set<Subscriber>);
  if (subsRef.current === null) subsRef.current = new Set();

  const transportRef = useRef<Set<(playing: boolean) => void>>(
    null as unknown as Set<(playing: boolean) => void>,
  );
  if (transportRef.current === null) transportRef.current = new Set();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Added to the record's pulse position so the count never jumps. */
  const offsetRef = useRef(0);
  /** Last onset index consumed, so each onset's strength is read exactly once. */
  const lastOnsetRef = useRef(-1);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      stateRef.current.reduced = mq.matches;
    };
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const audio = new Audio(src);
    audio.preload = "auto";
    audioRef.current = audio;

    const s = stateRef.current;
    const subs = subsRef.current;
    const transport = transportRef.current;

    let raf = 0;
    let alive = true;
    let prev = performance.now();
    // Where the idle clock started, so pausing and resuming does not lurch.
    let idleOrigin = prev - s.pulse * IDLE_PULSE_MS;
    let lastPeriod = IDLE_PULSE_MS;

    const announce = (playing: boolean) => {
      transport.forEach((fn) => fn(playing));
    };

    const onPlay = () => {
      s.playing = true;
      lastOnsetRef.current = -1;
      // Line the record's grid up with wherever the count has got to.
      offsetRef.current = s.pulse - pulseAt(audio.currentTime);
      s.heat = 1;
      announce(true);
    };
    const onStop = () => {
      if (!s.playing) return;
      s.playing = false;
      // `time` and `progress` are deliberately left where the record got to.
      // Every route draws a transport, and a transport that snaps to zero the
      // moment you pause cannot show a cued position. Nothing has played yet
      // means 0; paused means paused.
      idleOrigin = performance.now() - s.pulse * idlePeriod();
      announce(false);
    };

    const idlePeriod = () =>
      s.reduced ? IDLE_PULSE_MS_REDUCED : IDLE_PULSE_MS;

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onStop);
    audio.addEventListener("ended", onStop);

    const frame = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(frame);

      s.dt = Math.min(0.1, (now - prev) / 1000);
      s.now = now;
      prev = now;

      if (s.playing) {
        const t = audio.currentTime;
        s.time = t;
        s.progress = DURATION > 0 ? Math.min(1, t / DURATION) : 0;
        s.pulse = pulseAt(t) + offsetRef.current;
        s.section = sectionIndexAt(t);

        const onset = pulseIndexAt(t);
        if (onset !== lastOnsetRef.current) {
          lastOnsetRef.current = onset;
          s.strength = onset >= 0 ? PULSE_STRENGTH[onset] : 0;
          if (s.strength > 0.5) s.heat = Math.min(1, s.heat + s.strength * 0.8);
        }
      } else {
        const period = idlePeriod();
        if (period !== lastPeriod) {
          // reduced-motion toggled mid-session: re-anchor so nothing jumps.
          idleOrigin = now - s.pulse * period;
          lastPeriod = period;
        }
        s.pulse = (now - idleOrigin) / period;
        const cycled = Math.floor(s.pulse / IDLE_SECTION_PULSES);
        s.section = ((cycled % SECTIONS.length) + SECTIONS.length) % SECTIONS.length;
      }

      const step = Math.floor(s.pulse);
      s.stepped = step !== s.step;
      if (s.stepped) {
        s.step = step;
        if (!s.playing) {
          const i = ((step % IDLE_STRENGTH_SPAN) + IDLE_STRENGTH_SPAN) % IDLE_STRENGTH_SPAN;
          s.strength = PULSE_STRENGTH[i];
          if (s.strength > 0.5) s.heat = Math.min(1, s.heat + s.strength * 0.55);
        }
      }

      s.grouping = SECTIONS[s.section].g;

      subs.forEach((fn) => fn(s));

      s.heat *= Math.exp(-s.dt * HEAT_DECAY);
      if (s.heat < 0.0005) s.heat = 0;
    };

    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onStop);
      audio.removeEventListener("ended", onStop);
      audio.pause();
      audio.src = "";
      audioRef.current = null;
      s.playing = false;
    };
  }, [src]);

  const subscribe = useCallback((fn: Subscriber) => {
    const subs = subsRef.current;
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  }, []);

  const onTransport = useCallback((fn: (playing: boolean) => void) => {
    const set = transportRef.current;
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }, []);

  const play = useCallback(() => {
    const a = audioRef.current;
    if (a) void a.play().catch(() => {});
  }, []);
  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);
  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => {});
    else a.pause();
  }, []);
  const seek = useCallback((seconds: number) => {
    const a = audioRef.current;
    if (!a) return;
    const t = Math.max(0, Math.min(DURATION, seconds));
    const s = stateRef.current;

    // The count is monotonic by construction — locking on adds an offset rather
    // than jumping to the record's absolute position. Scrubbing has to respect
    // that or it undoes the whole point: dragging to 3:00 would otherwise throw
    // `pulse` forward by a thousand and every route would lurch. Re-anchor the
    // offset so the grid continues from exactly where it is.
    offsetRef.current = s.pulse - pulseAt(t);
    // Don't let the onset the playhead lands on read as a fresh attack.
    lastOnsetRef.current = pulseIndexAt(t);

    a.currentTime = t;
    s.time = t;
    s.progress = DURATION > 0 ? Math.min(1, t / DURATION) : 0;
    // A scrub is a physical act; give it something. Clamped rather than
    // accumulated so dragging cannot pin the envelope at full.
    s.heat = Math.max(s.heat, 0.45);
  }, []);

  /**
   * Where the record is cued, in seconds, whether or not it is playing.
   * `state.time` says the same thing; this exists so a transport does not have
   * to reach for the audio element to draw a paused position.
   */
  const position = useCallback(
    () => audioRef.current?.currentTime ?? stateRef.current.time,
    [],
  );
  const element = useCallback(() => audioRef.current, []);
  const reduced = useCallback(() => stateRef.current.reduced, []);

  return useMemo<Clock>(
    () => ({
      get state() {
        return stateRef.current;
      },
      subscribe,
      onTransport,
      play,
      pause,
      toggle,
      seek,
      position,
      reduced,
      element,
    }),
    [subscribe, onTransport, play, pause, toggle, seek, position, reduced, element],
  );
}

/**
 * Play state as React state, for a button label. Changes twice in a session,
 * never in a frame. Put it in a leaf component so nothing large re-renders.
 */
export function useTransport(clock: Clock): boolean {
  const [playing, setPlaying] = useState(false);
  useEffect(() => clock.onTransport(setPlaying), [clock]);
  return playing;
}

/** prefers-reduced-motion, for anything that needs it at render time. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}
