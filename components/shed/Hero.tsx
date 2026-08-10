"use client";

/**
 * Eight windows, one room.
 *
 * Each letter of the name is a hole cut in the plaster with the same
 * photograph behind it, and each hole slides on a count of its own — two,
 * three, four, six, eight, twelve, sixteen, twenty-four. They are all home
 * together only on the forty-eighth, and for that one beat the word is a
 * single continuous picture.
 *
 * The empty plaster around the word is the point of the room, but it was
 * running to most of a phone screen. The room is now scaled to the word, and
 * the foot of it carries the way in — three doors and the way back out —
 * so the space below the name is occupied rather than merely blank.
 */

import { useEffect, useRef } from "react";
import { BAND } from "@/lib/content";
import type { Clock } from "@/lib/useClock";
import styles from "./shed.module.css";
import { useCut, useFit, useWall } from "./useWall";

const CYC = [2, 3, 4, 6, 8, 12, 16, 24];
const AMPY = [0.3, -0.24, 0.36, 0.22, -0.32, 0.28, 0.38, -0.26];
const AMPX = [0, 0.05, 0, -0.04, 0, 0.06, 0, -0.05];

function Letter({ ch, i }: { ch: string; i: number }) {
  const ref = useCut<HTMLElement>(CYC[i % 8], AMPY[i % 8], AMPX[i % 8]);
  return (
    <i ref={ref} className={styles.letter} aria-hidden="true">
      {ch}
    </i>
  );
}

export default function Hero({ clock }: { clock: Clock }) {
  const wall = useWall();
  const wordRef = useFit<HTMLDivElement>({ wFrac: 0.98, hFrac: 0.72 });
  const ticksRef = useRef<HTMLDivElement>(null);
  const chars = BAND.split("");

  // The ticks are as wide as the letters they belong to, so they have to be
  // re-read every time the word is re-measured.
  useEffect(
    () =>
      wall.onLayout(() => {
        const w = wordRef.current;
        const t = ticksRef.current;
        if (!w || !t) return;
        const n = Math.min(w.children.length, t.children.length);
        for (let i = 0; i < n; i++) {
          const r = (w.children[i] as HTMLElement).getBoundingClientRect();
          (t.children[i] as HTMLElement).style.width =
            Math.max(2, r.width - 5).toFixed(1) + "px";
        }
      }),
    [wall, wordRef],
  );

  useEffect(
    () =>
      clock.subscribe((s) => {
        if (!s.stepped || s.step < 0) return;
        const t = ticksRef.current;
        if (!t) return;
        for (let i = 0; i < t.children.length; i++) {
          const on = s.step % CYC[i % 8] === 0 ? "1" : "0";
          const el = t.children[i] as HTMLElement;
          if (el.dataset.on !== on) el.dataset.on = on;
        }
      }),
    [clock],
  );

  return (
    <header className={styles.hero}>
      <h1 className={styles.wordBox}>
        <div className={styles.word} ref={wordRef} aria-label={BAND} role="img">
          {chars.map((ch, i) => (
            <Letter key={i} ch={ch} i={i} />
          ))}
        </div>
      </h1>

      <div className={styles.heroFoot}>
        <div className={styles.ticks} ref={ticksRef} aria-hidden="true">
          {chars.map((_, i) => (
            <u key={i} data-on="0" />
          ))}
        </div>
        <p className={styles.cap}>Eight windows, one room</p>

        <div className={styles.heroNav}>
          <nav className={styles.index} aria-label="Sections">
            <a href="#record">The record</a>
            <a href="#live">Live</a>
            <a href="#contact">Contact</a>
          </nav>
          <a className={styles.wayOut} href="/">
            <span aria-hidden="true">&larr;</span> Three more rooms
          </a>
        </div>
      </div>
    </header>
  );
}
