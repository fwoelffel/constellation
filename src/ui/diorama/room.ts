// Where each thing finds room on the ground: on the land or at the edge of the lake, off the water, the trees and the fences that are painted there, off the other things, above the hill and not behind the bench.
import { isByWater, type Kind } from "@/ui/found";
import type { Thing } from "@/ui/valley";
import { SIZES, streamAt } from "./pictures";

/** On the page: a tree, a fence or a boat of the pictures. */
export type Painted = Readonly<{ x: number; y: number; half: number; high: number }>;
/** On the page: where the start of the stage would be for this stream. */
export type Stream = Readonly<{ ground: "brook" | "glen"; left: number }>;

/** What is said of the page. */
export type Page = Readonly<{
  /** The scale of the stage. */
  s: number;
  /** From the page to the stage, and back. */
  up: (y: number) => number;
  down: (y: number) => number;
  shore: (x: number) => number;
  sizeAt: (y: number) => number;
  /** The lowest that can be seen there, for a thing of this constellation. */
  low: (x: number, stop: number) => number;
  /** From where to where a thing of this constellation can go. */
  sides: (stop: number) => readonly [from: number, to: number];
  painted: readonly Painted[];
  /** The boats of the lake. */
  afloat: readonly Painted[];
}>;

/** More than any distance: a thing is only in the way of something when there is no room at all. */
const WRONG = 10_000;

/** Whether it stands at the edge of the lake itself: a willow only stands near it. */
const isOnShore = ({ kind }: Thing) => isByWater(kind) && kind !== "willow";
/** The ground a thing takes, and how high it is. */
export const feetOf = ({ kind, x, y, k }: Thing) => {
  const [left, right, up, down, high] = SIZES[kind];
  return { left: x - left * k, right: x + right * k, top: y - up * k, bottom: y + down * k, high: y - high * k };
};
type Feet = ReturnType<typeof feetOf>;
const across = (a: Feet, b: Feet) => Math.min(a.right, b.right) - Math.max(a.left, b.left);
/** Whether two things go through each other. */
export const areMixed = (a: Feet, b: Feet) => across(a, b) > 0 && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
/** Whether it is drawn over something of the pictures that stands before it: a crown is round, its corners are not there. */
export const isBefore = ({ x, y, half, high }: Painted, { left, right, top, bottom }: Feet) => right > x - 0.8 * half && left < x + 0.8 * half && top < y - 0.05 * high && bottom > y - 0.85 * high;
/** How much of the further one cannot be seen behind the other. */
const hidden = (a: Feet, b: Feet) => {
  const [far, near] = a.bottom < b.bottom ? [a, b] : [b, a];
  return (Math.max(0, across(far, near)) / (far.right - far.left)) * Math.max(0, Math.min(1, (far.bottom - near.high) / (far.bottom - far.high)));
};

export function roomOn({ s, up, down, shore, sizeAt, low, sides, painted, afloat }: Page, rivers: readonly Stream[]) {
  const streams = [...rivers];
  const placed: Readonly<{ kind: Kind; feet: Feet }>[] = [];
  const put = (thing: Thing) => void placed.push({ kind: thing.kind, feet: feetOf(thing) });
  /** The water of a stream at this height of the page. */
  const waterOf = ({ ground, left }: Stream, y: number) => {
    const water = streamAt(ground, up(y));
    return water && { x: left + water.at * s, half: water.half * s };
  };
  const isWet = ({ left, right, top, bottom }: Feet) =>
    streams.some((stream) =>
      [top, (top + bottom) / 2, bottom].some((y) => {
        const water = waterOf(stream, y);
        return !!water && right > water.x - water.half && left < water.x + water.half;
      }),
    );
  const moved = (thing: Thing, x: number, y: number): Thing => ({ ...thing, x, y, k: (thing.k * sizeAt(y)) / sizeAt(thing.y) });
  /** What it costs to stand there rather than where it was wanted: never less than the way between them, along the lake. */
  const costOf = (wanted: Thing, thing: Thing) => {
    const feet = feetOf(thing);
    const ends = [feet.left, (feet.left + feet.right) / 2, feet.right];
    const [from, to] = sides(thing.stop);
    let wrong = painted.filter((one) => isBefore(one, feet)).length;
    let cost = Math.abs(thing.x - wanted.x) + 0.7 * Math.abs(thing.y - wanted.y);
    if (feet.left < from || feet.right > to) wrong++;
    if (ends.some((x) => feet.bottom > low(x, thing.stop))) wrong += 2;
    if (thing.kind !== "bridge" && isWet(feet)) wrong += 2;
    if (isOnShore(thing)) {
      const way = { left: thing.x - 78 * thing.k, top: thing.y - 60 * thing.k }; // of somebody who jumps from a jetty
      if (thing.kind === "jetty" && (way.left < from + 16 * s || feet.right > to - 16 * s || afloat.some(({ x, y, half }) => x + half > way.left && x - half < feet.right && y > way.top))) cost += 150 * s;
      cost += 3 * Math.abs(shore(feet.left) - shore(feet.right)) + 2.5 * Math.max(0, down(592) - shore(thing.x)); // rather where the lake comes in
      wrong += afloat.filter(({ x, y, half, high }) => feet.right > x - half && feet.left < x + half && Math.min(feet.top, feet.high) < y && feet.bottom > y - high).length;
    } else if (ends.some((x) => feet.top < shore(x) + 2 * s)) wrong += 2;
    for (const other of placed) {
      if (across(feet, other.feet) <= 0) continue;
      if (areMixed(feet, other.feet)) wrong++;
      const part = hidden(feet, other.feet);
      const areBridges = thing.kind === "bridge" && other.kind === "bridge"; // one behind the other, they look like one
      cost += 120 * s * part + (part > 0.6 || (areBridges && part > 0) ? 400 * s : 0);
    }
    return cost + wrong * WRONG;
  };
  /** The places along the lake, the nearest first. */
  const columns = ({ x: wanted, stop }: Thing) => {
    const [from, to] = sides(stop);
    const step = Math.max(4, (to - from) / 160);
    return [wanted, ...Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + (i + 0.5) * step)].toSorted((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  };
  const place = (wanted: Thing, lowest: number) => {
    let [found, least] = [wanted, Infinity];
    const back = wanted.y - shore(wanted.x);
    for (const x of columns(wanted)) {
      if (Math.abs(x - wanted.x) >= least) break;
      const top = shore(x);
      const room = low(x, wanted.stop) - top;
      const heights = isOnShore(wanted)
        ? [top + back]
        : isByWater(wanted.kind)
          ? [1, 1.5, 2, 3].map((far) => top + far * back)
          : [wanted.y, ...Array.from({ length: 20 }, (_, i) => top + (room * (i + 1)) / 20)];
      for (const y of heights) {
        if (y > lowest) continue;
        const one = moved(wanted, x, y);
        const cost = costOf(wanted, one);
        if (cost < least) [found, least] = [one, cost];
      }
    }
    return found;
  };
  /** How wrong a brook is there, all along: before a tree, or through a thing or another stream. */
  const wrongOf = (stream: Stream, stop: number) => {
    let wrong = 0;
    for (let v = 546; v < 736; v += 10) {
      const y = down(v);
      const { x, half } = waterOf(stream, y)!;
      if (y < shore(x)) continue;
      // Even where the hill hides the brook: it does not hide all of them.
      wrong += placed.filter(({ feet }) => feet.right > x - half && feet.left < x + half && y > feet.top - 5 * s && y < feet.bottom + 5 * s).length;
      if (y > low(x, stop)) continue;
      const grass = 2.1 * half;
      wrong += painted.filter((one) => one.high > 20 * s && Math.abs(one.x - x) < one.half + grass && y > one.y - one.high && y < one.y + 10 * s).length;
      wrong += streams.filter((other) => {
        const water = waterOf(other, y);
        return water && Math.abs(water.x - x) < water.half + 2.5 * half;
      }).length;
    }
    return wrong;
  };
  /** A bridge goes over the water, from one bank to the other: rather over a stream that is there, or over its own brook. */
  const bridge = (wanted: Thing) => {
    let [found, least, own] = [wanted, Infinity, null as Stream | null];
    const heights = Array.from({ length: 30 }, (_, i) => down(566 + i * 8));
    const look = (stream: Stream, y: number, isNew: boolean) => {
      const water = waterOf(stream, y);
      if (!water) return;
      const one = moved(wanted, water.x, y);
      const over = { ...one, k: Math.max(one.k, (1.25 * water.half) / SIZES.bridge[0]) };
      let cost = costOf(wanted, over) + (isNew ? 200 * s : 0);
      if (isNew && cost < least) cost += wrongOf(stream, wanted.stop) * WRONG;
      if (cost < least) [found, least, own] = [over, cost, isNew ? stream : null];
    };
    for (const stream of streams) for (const y of heights) look(stream, y, false);
    for (const x of columns(wanted)) {
      if (Math.abs(x - wanted.x) + 200 * s >= least) break;
      for (const y of heights) {
        const water = streamAt("brook", up(y));
        if (water && y < low(x, wanted.stop)) look({ ground: "brook", left: x - water.at * s }, y, true);
      }
    }
    if (own) streams.push(own);
    return found;
  };
  return {
    streams,
    /** Keeps this one where the ground was drawn for it, if the hill does not hide it there and nothing else stands in it. */
    keep: (thing: Thing) => {
      const feet = feetOf(thing);
      const isGood = thing.y < low(thing.x, thing.stop) && !painted.some((one) => isBefore(one, feet)) && !placed.some((other) => areMixed(feet, other.feet));
      if (isGood) put(thing);
      return isGood;
    },
    /** `lowest`: what is in front of this height is kept free. */
    place: (thing: Thing, lowest = Infinity) => {
      const found = thing.kind === "bridge" ? bridge(thing) : place(thing, lowest);
      put(found);
      return found;
    },
    /** Whether somebody there would be in the water, or in a tree or a fence of the pictures. */
    isTaken: ({ x, y }: { x: number; y: number }, half = 8 * s) => {
      const feet = { left: x - half, right: x + half, top: y - 2 * s, bottom: y + s, high: y };
      return isWet(feet) || painted.some((one) => isBefore(one, feet));
    },
  };
}
