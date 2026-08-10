# tangents-web — the shared foundation

Read this before touching anything. It describes the only three files the four
routes have in common, and the rules about what may and may not be shared.

## What is shared, and it is only this

```
lib/song.ts      the measured record, generated — never hand-edit
lib/content.ts   the band's words, one source of truth
lib/useClock.ts  the engine: one rAF loop, idle at rest, locked on play
app/layout.tsx   <html>/<body> and nothing else
app/globals.css  a reset and nothing else
app/page.tsx     the neutral chooser at /
```

**There is no shared component library, no shared section primitives and no
shared design tokens, and none may be added.** Four studios made these four
sites. The moment a `<Section>` or a `--space-4` exists, they collapse into one
template with four skins. If two routes need the same-looking thing, they write
it twice.

## Ownership

Each route owns exactly two directory trees and nothing else:

```
app/<route>/**          page.tsx, layout.tsx, its stylesheets
components/<route>/**   its components
public/                 read only — the photographs and the audio are already there
```

If you need a change to `lib/`, report it back. Do not make it.

## lib/useClock.ts

```tsx
"use client";
const clock = useClock(AUDIO_SRC);   // once per route, at the top of the page
```

`clock` is stable for the life of the page, so it is safe in dependency lists.

Subscribe from an effect. The callback runs once per animation frame and is
handed one mutable object that is rewritten in place — read what you need out of
it and write straight to the DOM or to a canvas.

```tsx
useEffect(() => clock.subscribe((s) => {
  el.current!.style.transform = `translateY(${s.heat * 4}px)`;
}), [clock]);
```

`ClockState`:

| field | meaning |
|---|---|
| `pulse` | fractional pulse, monotonic, never resets. Whole numbers are onsets. |
| `step` | `Math.floor(pulse)` |
| `stepped` | true on the one frame `step` changed |
| `strength` | 0–1 attack strength of the onset at `step` |
| `heat` | 0–1 decaying envelope, kicked by strong onsets and by the record arriving |
| `playing` | locked to the recording |
| `time` / `progress` | seconds into the record / 0–1 through it. Both 0 at rest. |
| `section` | index into `SECTIONS`. Real when locked; cycling slowly at rest. |
| `grouping` | `SECTIONS[section].g` — how many pulses this stretch counts in |
| `dt` / `now` | seconds since last frame (clamped) / `performance.now()` |
| `reduced` | prefers-reduced-motion |

Transport: `clock.play()`, `clock.pause()`, `clock.toggle()`, `clock.seek(sec)`.

`clock.reduced()` is prefers-reduced-motion, seeded during the first client
render rather than in an effect — so it is already correct when a child
component attaches, and no route needs its own `matchMedia` call.

`useTransport(clock)` gives play state as React state for a button label. It
changes twice in a session, never in a frame — but put it in a small leaf
component anyway so nothing large re-renders.

`pulse` is deliberately monotonic across the switch to the record: locking on
adds an offset instead of jumping to the record's absolute position, so nothing
snaps backwards. The arrival is an event because of what you do with `heat`, not
because the count lurches.

**Never call setState in a subscriber. Nothing may re-render per frame.**

## lib/song.ts

`SEGMENTS`, `SECTIONS`, `GROUPINGS` (`[32,16,20,16,3,16,37,11]`), `PULSE_TIMES`,
`PULSE_STRENGTH`, `PULSE_COUNT`, and helpers `pulseAt`, `pulseIndexAt`,
`segmentAt`, `sectionIndexAt`.

Every number in it is measured. **None of it is ever shown to a visitor.** No
tempo, no BPM, no bar counts, no "grouping of 3", no confidence figures, no
`sectionIndex` on screen. It is invisible infrastructure that makes something
beautiful move correctly.

## lib/content.ts

`BAND`, `ALBUM`, `CITY`, `EMAIL`, `TAGLINE`, `TRACKS`, `RECORD`, `SHOWS`,
`LINEUP`, `PHOTOS`, `PHOTO_LIST`, `AUDIO_SRC`, `LINKS`.

`PHOTOS` entries carry `w`/`h`, because cover-fitting a photograph on the first
frame needs the aspect ratio before the image has decoded. `RECORD.unlistedNote`
is the one sanctioned sentence about the four tracks that are not named — every
route needs to say something about the gap between nine and five, and they were
each saying it differently.

Only the band name, the album title and the photographs are real. Everything
else is placeholder and must stay byte-identical across the four routes, which
is why it lives here. **Never invent a member name and never invent a claim
about how the band operates** ("no agent, no manager" was tried and rejected —
plausible invented detail is the dangerous kind). `LINEUP` holds the only two
things that may be said about who is in the band; pick one, do not write a third.

## Styling

CSS Modules, one per route, inside the route's own tree. To paint the page
background in your world's colour, put a `:global(body)` rule in your module:

```css
:global(body) {
  background: #04060f;
}
```

That is safe because the chooser links are plain `<a href>`, so every route
arrives on a fresh document.

System fonts only — no CDN, no webfont URL, it will fail silently to a fallback.
The four faces are part of the four identities: LOOM monospace, PLATE Didot,
SHED Impact, FLASH Copperplate. If you self-host a face instead, it must be
committed into the repo and it must keep that character.

## Canvas, in this environment

These cost real time to learn the first time. All of them still bite in React.

1. **A canvas reports zero size when it first mounts.** Bail out of the build
   step if width is under 2, re-run it from a `ResizeObserver`, have the rAF loop
   rebuild whenever it finds itself unbuilt, and paint a correct first frame
   synchronously at the end of the build.
2. **StrictMode double-mounts in dev.** Every rAF loop, ResizeObserver and
   offscreen bake must be idempotent and torn down in the effect's cleanup, or
   two loops will fight over one canvas.
3. Drive canvas and DOM imperatively through refs. No `setState` in a frame.
4. **rAF does not fire in a backgrounded tab**, so canvas work can look broken in
   preview when it is fine. Verify by reading state, not only by screenshot.
5. Bake expensive per-image work (grayscale, contrast) once into an offscreen
   canvas at build time, then blit out of it. A frame should be `drawImage`
   calls and nothing else.
6. A grid of tiles animating scale or opacity **shows its own grid**. Put one
   continuous sheet underneath and feather every animated tile.
7. Photographs are plain `<img>` and CSS `background-image`; several get drawn
   into canvas. Don't force `next/image` where it fights that.
8. Audio cannot autoplay and needs a genuine click. Seeking needs HTTP Range,
   which the Next dev server and Vercel both support.
9. Respect `prefers-reduced-motion` — `clock.state.reduced`, or
   `useReducedMotion()`.
