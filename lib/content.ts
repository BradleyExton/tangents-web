/**
 * The band's words, in one place, imported by all four routes.
 *
 * Two rules, and they are not negotiable:
 *
 * 1. Only the band name, the album title and the photographs are real. The
 *    tracklist, the running order, the live dates and the contact address are
 *    placeholder — invented so the four routes can be compared like for like.
 *    They must stay identical everywhere, so they live here and nowhere else.
 * 2. Never invent a member name and never invent a claim about how the band
 *    operates. Roles only, or say nothing. `LINEUP` below is the whole of what
 *    may be said about who is in this band.
 */

export const BAND = "TANGENTS";
export const ALBUM = "MOLT";
export const CITY = "Toronto, ON";
export const EMAIL = "booking@tangents.band";

/** The one line the band can say about itself without inventing anything. */
export const TAGLINE = "Molt — out now";

export interface Track {
  /** Two-digit running number, as printed. */
  n: string;
  title: string;
  /** m:ss */
  length: string;
}

/** PLACEHOLDER — see the note at the top of this file. */
export const TRACKS: readonly Track[] = [
  { n: "01", title: "Shed", length: "4:12" },
  { n: "02", title: "Carapace", length: "6:38" },
  { n: "03", title: "Instar", length: "3:07" },
  { n: "04", title: "Dry Season", length: "8:51" },
  { n: "05", title: "Chitin", length: "2:44" },
];

/** PLACEHOLDER. The record is nine tracks; five of them are named above. */
export const RECORD = {
  title: ALBUM,
  trackCount: 9,
  /** How many of the nine appear in TRACKS. */
  namedCount: TRACKS.length,
  runtime: "47:26",
  formats: "LP / digital",
  /**
   * The sanctioned line for the four tracks that are not named. Every route
   * needs to say something about the gap between nine and five, and they were
   * each saying it differently, which is the drift this file exists to stop.
   * Like "not recorded on this sheet", it is a statement about the page rather
   * than a claim about the band, which is why it is safe to write at all.
   */
  unlistedNote: "Six to nine — not listed on this sheet.",
} as const;

export interface Show {
  /** DD.MM as printed. */
  date: string;
  day: string;
  month: string;
  city: string;
  venue: string;
  soldOut: boolean;
}

/** PLACEHOLDER. */
export const SHOWS: readonly Show[] = [
  { date: "14.09", day: "14", month: "09", city: "Toronto", venue: "Bovine", soldOut: false },
  { date: "15.09", day: "15", month: "09", city: "Hamilton", venue: "Casbah", soldOut: false },
  { date: "21.09", day: "21", month: "09", city: "Montreal", venue: "Turbo Haus", soldOut: false },
  { date: "28.09", day: "28", month: "09", city: "Ottawa", venue: "House of TARG", soldOut: true },
];

/**
 * What may be said about the lineup. Both of these are true and neither names
 * anybody. Pick one per route; do not write a third.
 */
export const LINEUP = {
  count: "Five or six of them, depending on the night.",
  notRecorded: "Individual names — not recorded on this sheet.",
} as const;

export interface Photo {
  src: string;
  alt: string;
  /** Intrinsic pixel size. Cover-fitting a photograph into a canvas or into a
   *  cut-out needs the aspect ratio on the first frame, before the image has
   *  decoded — guessing 3:2 and correcting on load shows as a visible jump. */
  w: number;
  h: number;
  /** Roughly square or landscape — useful when laying them out. */
  shape: "square" | "landscape";
}

export const PHOTOS = {
  keyTeal: {
    src: "/photos/key-teal.jpg",
    alt: "Five figures in suits, teal-tinted, the band's wordmark across the frame",
    w: 1600,
    h: 1222,
    shape: "landscape",
  },
  groupSuits: {
    src: "/photos/group-suits.jpg",
    alt: "Five figures in thrift-store suits, deep shadow, one of them smoking",
    w: 1600,
    h: 1066,
    shape: "landscape",
  },
  groupBasement: {
    src: "/photos/group-basement.jpg",
    alt: "Six figures in vests and patches in a cinderblock basement",
    w: 1600,
    h: 1066,
    shape: "landscape",
  },
  dumpster: {
    src: "/photos/dumpster.jpg",
    alt: "The band standing in a dumpster, mirrored in a puddle below it",
    w: 1600,
    h: 1600,
    shape: "square",
  },
  masksGuns: {
    src: "/photos/masks-guns.jpg",
    alt: "Mesh masks and white toy pistols pointed at the camera",
    w: 1600,
    h: 1066,
    shape: "landscape",
  },
  blindfold: {
    src: "/photos/blindfold.jpg",
    alt: "A bearded man blindfolded by a paper strip held by two tattooed hands",
    w: 1600,
    h: 1066,
    shape: "landscape",
  },
  wallpaperSolo: {
    src: "/photos/wallpaper-solo.jpg",
    alt: "A lone suited figure, head bowed, against floral wallpaper, a guitar case beside him",
    w: 1600,
    h: 1066,
    shape: "landscape",
  },
  groupProps: {
    src: "/photos/group-props.jpg",
    alt: "Hats, mesh masks, a mannequin and a toy tommy gun",
    w: 1600,
    h: 1066,
    shape: "landscape",
  },
} as const satisfies Record<string, Photo>;

export const PHOTO_LIST: readonly Photo[] = Object.values(PHOTOS);

export const AUDIO_SRC = "/song.m4a";

export interface Link {
  label: string;
  href: string;
  /**
   * `anchor` goes somewhere on this page and always works.
   * `offsite` is a real destination the band has supplied.
   * `pending` is a placeholder — the band has not given us the address yet, so
   * a route must not render it as a working link. Say so in that route's own
   * voice; do not invent a reason, and do not claim the band has no presence
   * there.
   */
  kind: "anchor" | "offsite" | "pending";
}

/**
 * Every route needs to tell a real destination from a placeholder, and each was
 * inferring it from `href === "#"` and inventing its own wording. The
 * distinction belongs here.
 */
export const LINKS: readonly Link[] = [
  { label: "Bandcamp", href: "#", kind: "pending" },
  { label: "Spotify", href: "#", kind: "pending" },
  { label: "Live", href: "#live", kind: "anchor" },
  { label: "Contact", href: "#contact", kind: "anchor" },
];

/** True when this link has nowhere to go yet. */
export const isPending = (l: Link) => l.kind === "pending";

/** Links that actually resolve, in order. */
export const RESOLVED_LINKS: readonly Link[] = LINKS.filter((l) => !isPending(l));

/** Links the band has not supplied an address for yet, in order. */
export const PENDING_LINKS: readonly Link[] = LINKS.filter(isPending);

/** The four worlds, for the chooser at /. */
export const ROUTES: readonly { slug: string; name: string; note: string }[] = [
  { slug: "loom", name: "Loom", note: "counting bands woven over a photograph" },
  { slug: "plate", name: "Plate", note: "two inks, printed out of register" },
  { slug: "shed", name: "Shed", note: "windows cut in a plaster wall" },
  { slug: "flash", name: "Flash", note: "a dark room lit only by the camera" },
];

/**
 * Alternate colourways of a world, not worlds of their own. `/loom-bone` is
 * the same page as `/loom` off the same component tree, with the palette swapped
 * to the original Polymeter's — it exists to be compared, not to be a fifth
 * option. Kept out of ROUTES so the four stay four.
 */
export const VARIANTS: readonly {
  slug: string;
  of: string;
  name: string;
  note: string;
}[] = [
  {
    slug: "loom-bone",
    of: "loom",
    name: "Loom / bone",
    note: "the same loom in Polymeter's bone and oxblood",
  },
];
