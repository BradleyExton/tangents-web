"use client";

/**
 * FLASH — black / magnesium / cyanotype, Copperplate, a dark room lit only by
 * the camera.
 *
 * The whole page is one device. The hero throws three photographs over the
 * whole frame on counts of six, seven and eleven; everything below it is lit by
 * bulbs of its own, on counts that disagree in the same way. Nothing on the
 * page is lit until a bulb has found it, and nothing that has been lit ever
 * goes fully out again — it cools to a readable cyanotype ghost and waits.
 *
 * It is moving before the visitor scrolls and before there is any audio. The
 * play control does not start it; it swaps the timebase for the record's and
 * throws every bulb on the page at once — and then leaves the room running
 * harder than it was, which is the difference between an event and a switch.
 *
 * Two things run the length of the page rather than sitting in one section:
 * the transport, which is a strip of film down the edge of the document and is
 * where the record is played and scrubbed from; and the light plane, which
 * hangs in the viewport and fires a bulb on whatever it passes as the visitor
 * scrolls. Both live in Room.tsx and Transport.tsx.
 */

import { AUDIO_SRC } from "@/lib/content";
import { useClock } from "@/lib/useClock";
import { Room } from "@/components/flash/Room";
import { Transport } from "@/components/flash/Transport";
import { Stage } from "@/components/flash/Stage";
import { Sheet } from "@/components/flash/Sheet";
import { Dates } from "@/components/flash/Dates";
import { Booking } from "@/components/flash/Booking";

export default function FlashPage() {
  const clock = useClock(AUDIO_SRC);

  return (
    <Room clock={clock}>
      {/* The film runs down the edge of the whole document. First in the order
          because it is the first thing after the skip link a keyboard should
          reach, and because it is the left-hand edge of the page. */}
      <Transport clock={clock} />
      <Stage clock={clock} />
      <Sheet clock={clock} />
      <Dates />
      <Booking />
    </Room>
  );
}
