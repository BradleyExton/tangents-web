"use client";

/**
 * LOOM.
 *
 * The counting grid is the page. There is one device here — a strip cut into
 * cells with a count running along it — and everything is made of it: the
 * wordmark, the tracks, the nine sides of the record, the nights on tour, the
 * address, the transport. Bands are cut into different numbers of cells so
 * they drift against one another, and where two neighbouring counts land
 * level a thread is drawn between them.
 *
 * The hero is woven tight: one character to the cell, full accent, edge to
 * edge. Below it the same loom is woven loose — a whole word to the cell, the
 * count running underneath the words rather than over them — because a track
 * title lighting up whole is a bigger event than its eight letters lighting
 * one at a time, and you can read it while it happens.
 *
 * It is counting the instant it renders, on the clock's own idle timebase.
 * The record only changes what it counts.
 *
 * ## Two colourways
 *
 * This one component is both `/loom` and `/loom-bone`. The palette is a theme
 * layer and nothing else: a `data-colourway` attribute on the root, two blocks
 * of custom properties in the stylesheet, one canvas that reads its four
 * colours out of those properties at build time. There is no branch anywhere
 * below this line on which colourway is in force, and there must never be one
 * — the whole value of the pair is that they are the same page.
 */

import { useEffect, useMemo, useRef } from "react";
import {
  AUDIO_SRC,
  BAND,
  CITY,
  EMAIL,
  LINEUP,
  PENDING_LINKS,
  PHOTOS,
  RECORD,
  SHOWS,
  TAGLINE,
  TRACKS,
} from "@/lib/content";
import { useClock } from "@/lib/useClock";
import BandComponent, { bandOf, chars, gap, type Cell } from "@/components/loom/Band";
import BandStack from "@/components/loom/BandStack";
import { ClockProvider } from "@/components/loom/ClockContext";
import { makeLive } from "@/components/loom/live";
import PlayRail from "@/components/loom/PlayRail";
import { ScrollProvider, makeScroll } from "@/components/loom/ScrollContext";
import Weave from "@/components/loom/Weave";
import { useNarrow } from "@/components/loom/useNarrow";
import css from "@/app/loom/loom.module.css";

/** The two palettes. Colour only; the page is identical in both. */
export type Colourway = "ink" | "bone";

/**
 * How many thin counting cells sit between a track's title and its running
 * time. Different per track, so the five rows drift against one another the
 * way the hero's eight bands do — but the title and the time are single cells
 * and stay still while the count goes past.
 */
const FILL_WIDE = [4, 8, 6, 12, 10];
const FILL_NARROW = [1, 3, 2, 5, 4];

/**
 * How fast each band counts, in cell-steps per pulse.
 *
 * These used to be much higher. The page was doing five or six things a second
 * behind every line a visitor was trying to read, which is most of why it was
 * tiring: not any single band, but the number of them going at once. The hero
 * still counts at full rate — it is meant to be too much — and everything below
 * it now steps roughly twice a second or slower, so the eye can settle on a
 * line and the count is something you notice rather than something you fight.
 */
const RATE = {
  heroTop: 0.5,
  heroWord: 1,
  nav: 0.34,
  /** Section headings. Tight, so this is still the liveliest thing in a stack. */
  head: 0.5,
  /** Anything with words in it that has to be read. */
  read: 0.28,
  note: 0.2,
  shows: 0.18,
  foot: 0.34,
} as const;

/** The way back to the chooser, in the loom's own words. */
const WARP = "Back to the warp";

/** Where each section of this page can be reached from the hero. */
const NAV: readonly { href: string; label: string }[] = [
  { href: "#tracks", label: "Tracks" },
  { href: "#record", label: RECORD.title },
  { href: "#live", label: "Live" },
  { href: "#contact", label: "Contact" },
];

export default function LoomRoute({ colourway }: { colourway: Colourway }) {
  const clock = useClock(AUDIO_SRC);
  const narrow = useNarrow(640);
  const root = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const sticky = useRef<HTMLDivElement>(null);
  const scroll = useMemo(makeScroll, []);

  /*
   * Two custom properties, written once a frame, that the whole page is worked
   * from.
   *
   * --heat is the onset envelope: it spikes and is gone in a fifth of a second,
   * and it is what has always made the arrival an event.
   *
   * --live is the floor under it. It climbs to one when the record locks on and
   * sinks back when it stops, and while it is up the loom is run hotter
   * everywhere at once — the ink opens further, the accent comes up, the ties
   * hold harder, and more of every photograph burns through. It is an
   * amplitude and never a switch: at nought, every one of those things is
   * still happening, which is the whole point.
   */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const live = makeLive();
    let lastHeat = -1;
    let lastLive = -1;
    return clock.subscribe((s) => {
      const h = Math.round(s.heat * 20) / 20;
      if (h !== lastHeat) {
        lastHeat = h;
        el.style.setProperty("--heat", String(h));
      }
      const l = Math.round(live(s) * 40) / 40;
      if (l !== lastLive) {
        lastLive = l;
        el.style.setProperty("--live", String(l));
      }
    });
  }, [clock]);

  /*
   * The weft thrown across a section as it arrives.
   *
   * A passive scroll listener stores one number and the geometry is cached on
   * resize, so the frame callback is arithmetic and at most six writes of a
   * custom property. Everything the property drives — the stagger the bands
   * come in on, the thread that races along the head of the stack, the
   * photograph coming up behind it — is transform and opacity, so nothing here
   * costs a layout.
   *
   * A section is fully settled by the time its head has risen to two thirds of
   * the way up the window, which is well before there is anything in it to
   * read. Under prefers-reduced-motion nothing is written at all and the CSS
   * default of 1 leaves every section in its settled state.
   *
   * The viewport height is read from documentElement.clientHeight rather than
   * window.innerHeight: on a phone innerHeight follows the visual viewport as
   * the URL bar hides and shows, and the two disagree by nearly seventy pixels
   * in some previews. clientHeight is the layout viewport, which is what the
   * elements being measured actually live in.
   */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const stacks = Array.from(el.querySelectorAll<HTMLElement>("[data-stack]"));
    let tops = new Array<number>(stacks.length).fill(0);
    let vh = document.documentElement.clientHeight || 1;

    const measure = () => {
      vh = document.documentElement.clientHeight || 1;
      const y = window.scrollY;
      tops = stacks.map((s) => s.getBoundingClientRect().top + y);
      scroll.measure(pin.current, sticky.current);
    };

    const onScroll = () => scroll.setY(window.scrollY);
    onScroll();
    measure();

    window.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // The layout viewport can change without the document resizing — a phone
    // hiding its URL bar. Re-measure from there too, rather than letting the
    // section arrivals drift by a bar's height mid-scroll.
    const vv = window.visualViewport;
    vv?.addEventListener("resize", measure);

    const shown = new Array<number>(stacks.length).fill(-1);

    const unsub = clock.subscribe((s) => {
      if (s.reduced) return;
      const y = scroll.y();
      const span = vh * 0.38;
      for (let i = 0; i < stacks.length; i++) {
        const raw = (y + vh - tops[i]) / span;
        const v = Math.round((raw < 0 ? 0 : raw > 1 ? 1 : raw) * 24) / 24;
        if (v === shown[i]) continue;
        shown[i] = v;
        stacks[i].style.setProperty("--in", String(v));
      }
    });

    return () => {
      unsub();
      ro.disconnect();
      vv?.removeEventListener("resize", measure);
      window.removeEventListener("scroll", onScroll);
    };
  }, [clock, scroll]);

  /* the record arriving: every cell on the page opens at once, in a wave */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let timer = 0;
    const off = clock.onTransport((playing) => {
      window.clearTimeout(timer);
      el.classList.remove(css.arrive);
      if (!playing) return;
      void el.offsetWidth;
      el.classList.add(css.arrive);
      timer = window.setTimeout(() => el.classList.remove(css.arrive), 2200);
    });
    return () => {
      off();
      window.clearTimeout(timer);
      el.classList.remove(css.arrive);
    };
  }, [clock]);

  /* ------------------------------------------------------------- the hero */

  const topCells: Cell[] = useMemo(
    () => (narrow ? [WARP, null, TAGLINE] : [WARP, null, null, CITY, null, null, null, TAGLINE]),
    [narrow],
  );
  const topTemplate = narrow
    ? "5.5fr 1fr 4.5fr"
    : "5fr 1fr 1fr 3.4fr 1fr 1fr 1fr 4.6fr";

  const wordCells = useMemo(() => chars(BAND), []);

  const navCells: Cell[] = useMemo(
    () => NAV.flatMap((l, i) => (i === NAV.length - 1 ? [l.label] : [l.label, null])),
    [],
  );
  const navTemplate = useMemo(
    () => navCells.map((c) => (c === null ? "0.7fr" : "4fr")).join(" "),
    [navCells],
  );

  /* ----------------------------------------------------------- the tracks */

  const fills = narrow ? FILL_NARROW : FILL_WIDE;

  const trackRows = useMemo(
    () =>
      TRACKS.map((t, i) => {
        const k = fills[i];
        return {
          key: t.n,
          label: `${t.n}. ${t.title}. ${t.length}`,
          cells: [t.n, t.title, ...gap(k), t.length] as Cell[],
          /*
           * The number, the title and the running time are the same width on
           * every row, so the three columns line up and the eye can run down
           * them. Only the thin counting cells between them differ — which is
           * how the five rows drift against one another, and you can see the
           * drift as the number of cells rather than as moving text.
           */
          template: narrow
            ? `minmax(0, 3rem) minmax(0, 10rem) repeat(${k}, minmax(0, 1fr)) minmax(0, 4rem)`
            : `minmax(0, 4.5rem) minmax(0, 17rem) repeat(${k}, minmax(0, 1fr)) minmax(0, 5.5rem)`,
        };
      }),
    [fills, narrow],
  );

  /** heading, then one entry per track row: what the weft may tie together. */
  const trackTies = useMemo<(number | null)[]>(
    () => [null, ...trackRows.map((r) => r.cells.length)],
    [trackRows],
  );
  const trackTieRates = useMemo(
    () => [RATE.head, ...trackRows.map(() => RATE.read)],
    [trackRows],
  );

  /* ----------------------------------------------------------- the record */

  /** Nine cells for nine sides. Five carry a name; four are the gap. */
  const nineCells: Cell[] = useMemo(
    () => [...TRACKS.map((t) => t.title), ...gap(RECORD.trackCount - TRACKS.length)],
    [],
  );

  /* Nine cells in a row is 37px each on a phone, which sets every title in a
     column of syllables. Folded into three by three it is the same nine cells
     and the count snakes through them instead of running across. */
  const blockOfNine = narrow ? "repeat(3, minmax(0, 1fr))" : undefined;

  /** The sanctioned line, set directly under the four cells it is about. */
  const noteCells: Cell[] = useMemo(() => [null, null, RECORD.unlistedNote], []);

  const specCells: Cell[] = useMemo(
    () => [RECORD.runtime, ...gap(narrow ? 2 : 5), RECORD.formats],
    [narrow],
  );
  const specTemplate = narrow
    ? `4fr repeat(2, minmax(0, 1fr)) 6fr`
    : `5fr repeat(5, minmax(0, 1fr)) 7fr`;

  /* ------------------------------------------------------------ the dates */

  const showLabel = useMemo(
    () =>
      SHOWS.map((s) => `${s.date} ${s.city} ${s.venue}${s.soldOut ? " sold out" : ""}`).join(". "),
    [],
  );

  const railCells = useMemo(() => SHOWS.map((s) => s.date), []);

  /* ---------------------------------------------------------- the address */

  const contactCells: Cell[] = useMemo(
    () => [EMAIL, ...gap(narrow ? 2 : 4), CITY],
    [narrow],
  );
  const contactTemplate = narrow
    ? `9fr repeat(2, minmax(0, 1fr)) 5fr`
    : `10fr repeat(4, minmax(0, 1fr)) 5fr`;

  const lineupCells: Cell[] = useMemo(() => LINEUP.count.split(" "), []);

  /** The links the band has not supplied yet, kept honest rather than hidden. */
  const offsite = PENDING_LINKS;
  const offsiteCells: Cell[] = useMemo(
    () => [...offsite.flatMap((l) => [l.label, null]), ...gap(2)],
    [offsite],
  );
  const offsiteTemplate = useMemo(
    () => offsiteCells.map((c) => (c === null ? "0.8fr" : "5fr")).join(" "),
    [offsiteCells],
  );

  const footCells: Cell[] = useMemo(() => bandOf(narrow ? 4 : 7, [WARP], [CITY]), [narrow]);
  const footTemplate = narrow ? "5fr 1fr 1fr 4fr" : undefined;

  return (
    <ClockProvider value={clock}>
      <ScrollProvider value={scroll}>
      <div className={css.page} data-colourway={colourway} ref={root}>
        <span className={css.flash} aria-hidden />

        <a className={css.skip} href="#tracks">
          Skip to the tracklist
        </a>

        {/* -------------------------------------------------------- the hero

            The hero holds while the visitor scrolls through a screen of extra
            travel, and the weave is taken apart underneath them: it shears, it
            re-cuts into different numbers of cells, and the warp winds onto the
            top until the photograph is coming through a coarse, racked loom.
            All of it is inside the canvas. Under prefers-reduced-motion the
            stylesheet takes the travel to nothing, and the hero is simply a
            hero. */}
        <div className={css.heroPin} ref={pin}>
        <div className={css.heroSticky} ref={sticky}>
        <div className={css.hero}>
          <BandStack photo={PHOTOS.groupProps.src} flush>
            <BandComponent
              cells={topCells}
              register="micro"
              tension="loose"
              rate={RATE.heroTop}
              interactive
              template={topTemplate}
              b={0}
              render={(c, i) =>
                i === 0 ? (
                  <a className={css.cellLink} href="/">
                    {WARP}
                  </a>
                ) : c !== null ? (
                  <span>{c}</span>
                ) : null
              }
            />
          </BandStack>

          <Weave photo={PHOTOS.masksGuns.src} alt={PHOTOS.masksGuns.alt} />

          <BandStack photo={PHOTOS.keyTeal.src} flush>
            <BandComponent
              cells={wordCells}
              register="display"
              rate={RATE.heroWord}
              label={BAND}
              b={1}
            />
          </BandStack>

          {/* the way out of the hero, and the only navigation the page needs */}
          <BandStack flush className={css.navStack}>
            <BandComponent
              cells={navCells}
              register="word"
              tension="loose"
              rate={RATE.nav}
              interactive
              template={navTemplate}
              className={css.navBand}
              b={2}
              render={(c) => {
                const item = NAV.find((l) => l.label === c);
                return item ? (
                  <a className={css.cellLink} href={item.href}>
                    {item.label}
                  </a>
                ) : null;
              }}
            />
          </BandStack>
        </div>
        </div>
        </div>

        <PlayRail />

        {/* ----------------------------------------------------- the tracks */}
        <BandStack
          photo={PHOTOS.groupSuits.src}
          ties={trackTies}
          tieRates={trackTieRates}
          id="tracks"
        >
          <BandComponent
            cells={chars("TRACKS")}
            register="display"
            rate={RATE.head}
            label="Tracks"
            b={3}
          />
          {trackRows.map((r, i) => (
            <BandComponent
              key={r.key}
              cells={r.cells}
              template={r.template}
              register="row"
              tension="loose"
              rate={RATE.read}
              label={r.label}
              b={4 + i}
              render={(c, i2) =>
                c === null ? null : (
                  <span
                    className={
                      i2 === 0 ? css.tnum : i2 === r.cells.length - 1 ? css.ttime : css.ttitle
                    }
                  >
                    {c}
                  </span>
                )
              }
            />
          ))}
        </BandStack>

        {/* ----------------------------------------------------- the record */}
        <BandStack photo={PHOTOS.dumpster.src} id="record">
          <BandComponent
            cells={chars(RECORD.title)}
            register="display"
            rate={RATE.head}
            label={`${RECORD.title} — the record`}
            b={9}
          />
          <BandComponent
            cells={nineCells}
            register="word"
            tension="loose"
            rate={RATE.read}
            template={blockOfNine}
            label={`${RECORD.trackCount} sides. ${TRACKS.map((t) => t.title).join(", ")}.`}
            b={10}
          />
          <BandComponent
            cells={noteCells}
            register="note"
            tension="loose"
            rate={RATE.note}
            template="2.5fr 2.5fr 4fr"
            label={RECORD.unlistedNote}
            b={11}
          />
          <BandComponent
            cells={specCells}
            register="row"
            tension="loose"
            rate={RATE.read}
            template={specTemplate}
            label={`${RECORD.runtime}. ${RECORD.formats}.`}
            b={12}
            render={(c, i) =>
              c === null ? null : <span className={i === 0 ? css.ttime : undefined}>{c}</span>
            }
          />
        </BandStack>

        {/* ------------------------------------------------------ the dates

            One band, four nights. There used to be a column of empty counting
            cells down either side of it; they were the loom restating itself
            over something that was already hard enough to scan, and they are
            gone. */}
        <BandStack photo={PHOTOS.groupBasement.src} id="live">
          <BandComponent
            cells={chars("LIVE")}
            register="display"
            rate={RATE.head}
            label="Live"
            b={13}
          />
          <BandComponent
            cells={railCells}
            vertical
            rate={RATE.shows}
            register="row"
            tension="loose"
            label={showLabel}
            b={14}
            className={css.showsBand}
            render={(_, i) => {
              const s = SHOWS[i];
              return (
                <span className={css.show}>
                  <span className={css.showDate}>{s.date}</span>
                  <span className={css.showCity}>{s.city}</span>
                  <span className={css.showVenue}>
                    {s.venue}
                    {s.soldOut ? <span className={css.soldOut}> · Sold out</span> : null}
                  </span>
                </span>
              );
            }}
          />
        </BandStack>

        {/* ---------------------------------------------------- the address */}
        <BandStack photo={PHOTOS.wallpaperSolo.src} id="contact">
          <BandComponent
            cells={chars("CONTACT")}
            register="display"
            rate={RATE.head}
            label="Contact"
            b={15}
          />

          <BandComponent
            cells={contactCells}
            register="row"
            tension="loose"
            rate={RATE.read}
            interactive
            template={contactTemplate}
            b={16}
            render={(c, i) =>
              i === 0 ? (
                <a className={`${css.cellLink} ${css.email}`} href={`mailto:${EMAIL}`}>
                  {EMAIL}
                </a>
              ) : c !== null ? (
                <span className={css.place}>{c}</span>
              ) : null
            }
          />

          <BandComponent
            cells={lineupCells}
            register="word"
            tension="loose"
            rate={RATE.read}
            template={blockOfNine}
            label={LINEUP.count}
            b={17}
          />

          {/*
            Bandcamp and Spotify have no address yet. They are shown, because
            the record is on them somewhere and a visitor should know to look,
            but they are not dressed up as links that go anywhere.
          */}
          <BandComponent
            cells={offsiteCells}
            register="row"
            tension="loose"
            rate={RATE.read}
            template={offsiteTemplate}
            label={`${offsite.map((l) => l.label).join(" and ")} — no link on this sheet.`}
            b={18}
            render={(c) =>
              c === null ? null : (
                <span className={css.pending}>
                  {c}
                  <i>no link</i>
                </span>
              )
            }
          />
        </BandStack>

        {/* ------------------------------------------------------- the mark */}
        <BandStack photo={PHOTOS.blindfold.src}>
          <BandComponent
            cells={wordCells}
            register="display"
            rate={RATE.head}
            label={BAND}
            b={19}
          />
          <BandComponent
            cells={footCells}
            register="micro"
            tension="loose"
            rate={RATE.foot}
            template={footTemplate}
            interactive
            b={20}
            render={(c, i) =>
              i === 0 ? (
                <a className={css.cellLink} href="/">
                  {WARP}
                </a>
              ) : c !== null ? (
                <span>{c}</span>
              ) : null
            }
          />
        </BandStack>
      </div>
      </ScrollProvider>
    </ClockProvider>
  );
}
