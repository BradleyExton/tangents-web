"use client";

import { useEffect, useMemo, useRef } from "react";
import styles from "@/app/plate/plate.module.css";
import { AUDIO_SRC } from "@/lib/content";
import { DURATION } from "@/lib/song";
import { useClock } from "@/lib/useClock";
import { ColophonPlate } from "./ColophonPlate";
import { Duct } from "./Duct";
import { Hero } from "./Hero";
import { IndexPlate } from "./IndexPlate";
import { ProofPlate } from "./ProofPlate";
import { RunPlate } from "./RunPlate";
import {
  BASE_A,
  BASE_B,
  CROSS_GAIN,
  CROSS_WINDOW,
  FEED_PERIOD,
  IDLE_CREEP,
  PressContext,
  RUN_CREEP,
  SLEW_DEG,
  SPREAD,
  TAU,
  TURN_A,
  TURN_B,
  TURN_GAIN,
  clamp01,
  runText,
  smooth,
  step,
  type Press,
  type PlateHandle,
} from "./press";

/**
 * PLATE.
 *
 * One press sheet, five plates deep. Two line screens are fixed to the window
 * and turn against each other on the clock's pulse; the sheet moves under them.
 * Where the two angles cross, the interference vanishes and whatever is on the
 * register line goes sharp — that happens on its own about every thirteen
 * seconds with nobody touching anything, which is why the page is alive the
 * instant it renders.
 *
 * Three things happen on top of that, and all of them are driven from this one
 * frame callback. Nothing here calls setState, and there is no scroll listener.
 *
 * 1. THE SHEET FEEDS. Every plate's real box is read once a frame. A plate
 *    still below the fold, or already carried off the top, is thrown out of
 *    true — its ink split wide and its trim canted — and it slams square as it
 *    comes up into the reading half of the window. It is dead settled for the
 *    whole time it is under your eye. The gripper rails at the edges of the
 *    window run on the scroll offset, so the paper is visibly travelling.
 *
 * 2. THE RECORD ARRIVES. Not a moment but a state. `dens` eases to 1 while the
 *    record is locked and drives: how fast the two screens turn against each
 *    other, and so how often the whole sheet snaps into register (about every
 *    six seconds against thirteen at rest); how wide the crossing dwells; how
 *    far the inks separate; how heavy the fixed screen bites; how hard the
 *    paper feeds; and how much ink the duct is laying down. `bite` is a fast
 *    per-onset envelope on top — only while locked — so the plates visibly take
 *    the impression, over and over, for as long as the press is running.
 *
 * 3. THE DUCT. Where the run has got to, printed rather than counted.
 *
 * None of it is what starts the motion. Stopped, the press is the same press at
 * a lower amplitude, and it is turning before anything is clicked or scrolled.
 */
export default function PlateRoute() {
  const clock = useClock(AUDIO_SRC);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const pressRef = useRef<HTMLDivElement | null>(null);
  const ductRef = useRef<HTMLDivElement | null>(null);
  const seekRef = useRef<HTMLInputElement | null>(null);
  const scrubRef = useRef(false);
  const platesRef = useRef<Set<PlateHandle>>(new Set());
  const focusRef = useRef(0);
  const impressRef = useRef(0);

  // The two screens are accumulated, not derived from the absolute pulse — see
  // the note on TURN_A. Everything else here is an envelope.
  const angARef = useRef(BASE_A);
  const angBRef = useRef(BASE_B);
  const lastPulseRef = useRef<number | null>(null);
  const densRef = useRef(0);
  const biteRef = useRef(0);
  const feedRef = useRef(0);
  const bandRef = useRef(-1);

  const press = useMemo<Press>(
    () => ({
      add(handle: PlateHandle) {
        const set = platesRef.current;
        set.add(handle);
        return () => {
          set.delete(handle);
        };
      },
    }),
    [],
  );

  // The record arriving, and the press stopping, are both events. The engine's
  // own `heat` is a fast attack; this is the slower settle underneath it.
  useEffect(
    () =>
      clock.onTransport((playing) => {
        impressRef.current = playing ? 1 : 0.55;
        const root = rootRef.current;
        if (root) root.classList.toggle(styles.running, playing);
      }),
    [clock],
  );

  useEffect(
    () =>
      clock.subscribe((s) => {
        const overlay = pressRef.current;
        if (!overlay) return;

        const reduced = s.reduced;
        const p = s.pulse;

        // How much of a running press this is. Eased, so the arrival and the
        // stop are both a settle rather than a switch.
        const target = s.playing ? 1 : 0;
        densRef.current += (target - densRef.current) * Math.min(1, s.dt * 2.4);
        if (Math.abs(densRef.current - target) < 0.002) densRef.current = target;
        const dens = densRef.current;

        // The two screens. They turn faster against each other once the record
        // is locked, so the crossing comes round more than twice as often.
        if (!reduced) {
          const last = lastPulseRef.current;
          const dp = last === null ? 0 : Math.max(0, Math.min(2, p - last));
          lastPulseRef.current = p;
          const gain = 1 + dens * TURN_GAIN;
          angARef.current = (angARef.current + dp * TURN_A * gain) % 360;
          angBRef.current = (angBRef.current + dp * TURN_B * gain) % 360;
        }
        const angA = reduced ? BASE_A : angARef.current;
        const angB = reduced ? BASE_B : angBRef.current;
        const raw = (((angA - angB) % 180) + 180) % 180;
        const screenReg = Math.max(
          0,
          1 -
            Math.min(raw, 180 - raw) / (CROSS_WINDOW * (1 + dens * CROSS_GAIN)),
        );

        impressRef.current *= Math.exp(-s.dt * 1.7);
        if (impressRef.current < 0.002) impressRef.current = 0;
        const impress = impressRef.current;

        // The impression, taken over and over. Only while the record is
        // locked: at rest `heat` is the whole of the sheet's life, and this is
        // the thing that is genuinely not happening then.
        biteRef.current *= Math.exp(-s.dt * 7);
        if (s.playing && s.stepped && s.strength > 0.55) {
          biteRef.current = Math.min(
            1,
            biteRef.current + (s.strength - 0.55) * 2,
          );
        }
        if (biteRef.current < 0.002) biteRef.current = 0;
        const bite = reduced ? biteRef.current * 0.3 : biteRef.current;

        // The layout viewport, which is the space every rect below is
        // measured in. On a phone `innerHeight` is not that number — it can
        // include a strip the visitor cannot see — and `visualViewport` is
        // not it either, because that one shrinks under a pinch. The
        // register line, the arrival window and the gate all want the same
        // ruler the boxes are measured with.
        const vh = document.documentElement.clientHeight || window.innerHeight || 1;
        const line = vh * 0.42;
        const plates = platesRef.current;

        // Read every plate's real box first, then write. One layout flush.
        plates.forEach((h) => {
          const r = h.el.getBoundingClientRect();
          h.top = r.top;
          h.bottom = r.bottom;
          h.width = r.width;
          h.height = r.height;
        });

        const angAs = `${angA.toFixed(3)}deg`;
        const angBs = `${angB.toFixed(3)}deg`;
        const denss = dens.toFixed(3);
        const bites = bite.toFixed(3);
        let sheet = 0;
        let scrolled = 0;

        plates.forEach((h) => {
          let arrive = 0;
          let pull = 0;
          let thrown = 0;
          let dir = 0;

          if (h.hero) {
            // Read off the hero whether or not it is written to: it is the
            // head of the sheet, so it is where the scroll offset and the
            // lift of the fixed screen come from at every scroll position.
            sheet = clamp01((-h.top - vh * 0.25) / (vh * 0.5));
            scrolled = Math.max(0, -h.top);
          }

          // A plate a long way off the window is left exactly as it was. See
          // PlateHandle.near — this is the single biggest saving on the frame
          // and it changes nothing anybody can see, because the gate is a
          // window and a half deep in both directions.
          const near = h.bottom > -vh * 0.6 && h.top < vh * 1.6;
          if (near !== h.near) {
            h.near = near;
            // ...and while it is out there it paints nothing but its own
            // stock. Its pair of line screens are the two largest composited
            // surfaces on the sheet and there is a pair per plate; a screen
            // and a half of scrolling away they are worth nothing and cost
            // their whole area in texture. A class, toggled on the crossing
            // and at no other time — not state, and not per frame.
            h.el.classList.toggle(styles.offPress, !near);
          }
          if (!near) return;

          // The square this plate's own two screens are drawn on. Written
          // only when the plate's box actually changes size, which is on a
          // resize and at nothing else.
          const side = Math.ceil(Math.hypot(h.width, h.height));
          if (side !== h.side) {
            h.side = side;
            h.el.style.setProperty("--gside", `${side}px`);
          }

          if (h.hero) {
            // Leaving the hero drags it off the press.
            pull = clamp01(-h.top / vh) * 1.5;
          } else {
            const mark = h.top + Math.min(h.height * 0.3, vh * 0.3);
            const dist = Math.abs(mark - line) / (vh * 0.5);
            arrive = smooth(clamp01(1 - dist));

            // A plate is thrown out of true only while it is entering from
            // below the fold or being carried off the top — never while it is
            // in the half of the window it gets read in.
            if (!reduced) {
              const enter = clamp01((h.top - vh * 0.45) / (vh * 0.5));
              const leave = clamp01((vh * 0.42 - h.bottom) / (vh * 0.45));
              thrown = smooth(Math.max(enter, leave));
              dir = enter - leave;
            }
          }

          const reg = Math.max(screenReg * h.bias, arrive);
          if (h.top <= line && h.bottom >= line) focusRef.current = reg;

          const soft = 1 - reg;
          const ph = p + h.phase;
          const ox = Math.sin((ph * TAU) / SPREAD);
          const oy = Math.cos((ph * TAU) / (SPREAD * 1.5));
          // The running press opens the separation further, but only by half
          // again at the peak: past that the wordmark stops being a word, and
          // the crossing — which now comes round twice as often — is what the
          // arrival is really spent on.
          const amp =
            h.amp *
            (1 + pull + impress * 1.7 + thrown * 2.2 + dens * 0.25 + bite * 0.4);
          // The throw is a signed bias on top of the breathing, not a bigger
          // wobble: the plate arrives genuinely off register and squares up.
          const cast = dir * thrown * h.amp;

          let dx = soft * ox * (6 + s.heat * (16 + dens * 6)) * amp + cast * 30;
          let dy = soft * oy * (2.5 + s.heat * (5 + dens * 2)) * amp + cast * 6;
          if (reduced) {
            dx *= 0.25;
            dy *= 0.25;
          }

          const st = h.el.style;
          st.setProperty("--dx", `${dx.toFixed(2)}px`);
          st.setProperty("--dy", `${dy.toFixed(2)}px`);
          st.setProperty("--reg", reg.toFixed(3));
          st.setProperty("--heat", s.heat.toFixed(3));
          st.setProperty("--dens", denss);
          st.setProperty("--bite", bites);
          if (!h.hero) {
            st.setProperty("--slew", `${(dir * thrown * SLEW_DEG).toFixed(3)}deg`);
            st.setProperty("--ang-a", angAs);
            st.setProperty("--ang-b", angBs);
          }

          // The ink weight of this plate's photographs, quantised. Same three
          // terms the filter always had — the ink runs heavier as the plate
          // comes into register, as the sheet heats, as the press runs and on
          // every hard impression — but rounded and only written when the
          // rounded value moves, so the filtered layers behind the pictures
          // are not re-rendered on frames where nothing about them changed.
          // The step is a sixty-fourth: over the whole swing of the crossing
          // that is nearly forty of them, which is smoother than the eye.
          const fb = step(
            0.86 + reg * 0.58 + s.heat * 0.3 + dens * 0.14 + bite * 0.1,
            64,
          );
          const fc = step(1.08 + reg * 0.46 + dens * 0.2, 64);
          const fs = step(1 + dens * 0.5, 32);
          if (fb !== h.fb) {
            h.fb = fb;
            st.setProperty("--fb", fb.toFixed(4));
          }
          if (fc !== h.fc) {
            h.fc = fc;
            st.setProperty("--fc", fc.toFixed(4));
          }
          if (fs !== h.fs) {
            h.fs = fs;
            st.setProperty("--fs", fs.toFixed(4));
          }
        });

        // The paper travels with the scroll, and it also creeps on its own —
        // faster, much faster, once the press is running.
        feedRef.current += s.dt * (reduced ? 0 : IDLE_CREEP + dens * RUN_CREEP);
        const feed = (scrolled + feedRef.current) % FEED_PERIOD;

        // Written on the overlay, not the route root: a custom property set on
        // the root would invalidate style for the whole document every frame.
        const ps = overlay.style;
        ps.setProperty("--ang-a", angAs);
        ps.setProperty("--ang-b", angBs);
        ps.setProperty("--impress", impress.toFixed(3));
        ps.setProperty("--focus", focusRef.current.toFixed(3));
        ps.setProperty("--sheet", sheet.toFixed(3));
        ps.setProperty("--dens", denss);
        ps.setProperty("--feed", `${(-feed).toFixed(1)}px`);

        // The duct. Where the run has got to comes from the recording itself,
        // so the strip still shows the sheet cued where you left it after the
        // press has been stopped — the engine's own progress is 0 at rest.
        const duct = ductRef.current;
        if (duct) {
          const audio = clock.element();
          const t = s.playing ? s.time : audio ? audio.currentTime : 0;
          const run = DURATION > 0 ? clamp01(t / DURATION) : 0;
          const ds = duct.style;
          ds.setProperty("--run", run.toFixed(4));
          ds.setProperty("--dens", denss);
          ds.setProperty("--heat", s.heat.toFixed(3));
          ds.setProperty("--focus", focusRef.current.toFixed(3));
          ds.setProperty("--ddx", `${(s.heat * 3.4 + bite * 4).toFixed(2)}px`);
          ds.setProperty("--ddy", `${(Math.sin((p * TAU) / SPREAD) * 1.6).toFixed(2)}px`);

          const input = seekRef.current;
          if (input && !scrubRef.current) {
            // Snapped to the control's own step, or the browser sanitises the
            // write and the value fights the graphic.
            const v = String(Math.round(t / 5) * 5);
            if (input.value !== v) input.value = v;
            // Twenty steps over the record, so a screen reader parked on the
            // slider is told where the run is without being talked over.
            const band = Math.round(run * 20);
            if (band !== bandRef.current) {
              bandRef.current = band;
              input.setAttribute("aria-valuetext", runText(t));
            }
          }
        }
      }),
    [clock],
  );

  return (
    <PressContext.Provider value={press}>
      <div className={styles.route} ref={rootRef}>
        {/* First in the document, not last. It is fixed to the foot of the
            window at every scroll position, so it has to be first in the tab
            order too — otherwise reaching the player from the top of the sheet
            is a dozen presses through the whole run list. */}
        <Duct
          clock={clock}
          rootRef={ductRef}
          inputRef={seekRef}
          scrubRef={scrubRef}
        />

        <main className={styles.sheet}>
          <Hero />
          <IndexPlate />
          <ProofPlate />
          <RunPlate />
          <ColophonPlate />
        </main>

        {/* The press itself. Fixed to the window: the screens do not move,
            the sheet moves under them. */}
        <div className={styles.press} ref={pressRef} aria-hidden="true">
          <span className={styles.screens}>
            <span className={`${styles.screen} ${styles.screenA}`} />
            <span className={`${styles.screen} ${styles.screenB}`} />
          </span>
          <span className={styles.tooth} />
          <span className={styles.impress} />
          {/* The grippers. The perforated edge of the sheet, travelling. */}
          <span className={`${styles.feed} ${styles.feedL}`} />
          <span className={`${styles.feed} ${styles.feedR}`} />
        </div>
      </div>
    </PressContext.Provider>
  );
}
