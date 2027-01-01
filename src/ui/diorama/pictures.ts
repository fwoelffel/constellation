// The pictures of the valley, drawn once by `tools/diorama`, and where each thing is on its sheet. A picture is downloaded for the season and the light that are shown, and for the others once the menu is open.
import { useEffect, useState } from "react";
import { isPhone } from "@/ui/layout";
import { between, SEASONS, type Light, type Look, type Season } from "@/ui/season";
import type { Kind } from "@/ui/found";
import places from "./places.json";

const FILES = import.meta.glob<string>("./images/*.avif", { query: "?url&no-inline", import: "default", eager: true });
export const urlOf = (name: string) => FILES[`./images/${name}.avif`]!;

/** Spring and summer are drawn once: only their orchards differ. */
const seasonOf = (season: Season) => (season === "autumn" || season === "winter" ? season : "green");
/** What a star brings, as it is called on the sheet of this season. */
export const nameOf = (kind: Kind, season: Season) => (kind === "orchard" && season === "spring" ? "blossom" : kind);
export const sheetOf = (season: Season, light: Light) => `things-${seasonOf(season)}-${light}`;
/** A ground at this time of the year: one picture, or two while a season goes and the next one comes, the second over the first. */
export const groundsOf = (piece: string, { time, light }: Look) => {
  const [goes, comes, far] = between(time);
  const [from, to] = [goes, comes].map((season) => urlOf(`${piece}-${seasonOf(season)}-${light}`)) as [string, string];
  return from === to || far === 0 ? [{ url: from, share: 1 }] : [{ url: from, share: 1 }, { url: to, share: far }];
};

/** Where a thing is on its sheet, in pixels: its box, its foot from the corner of the box, and how long a metre is. */
type Place = readonly [x: number, y: number, w: number, h: number, footX: number, footY: number, metre: number];
type Sheet = Readonly<{ size: readonly [w: number, h: number] } & Record<string, Place | readonly number[]>>;
export const placeOf = (sheet: string, name: string) => {
  const { size, ...all } = (places as unknown as Record<string, Sheet>)[sheet]!;
  const place = (all as Record<string, Place>)[name];
  return place && { size, box: place };
};

const here = new Set<string>();
const coming = new Map<string, Promise<unknown>>();
/** Downloads these pictures, each once. One that cannot be downloaded is not waited for. */
const load = (urls: readonly string[], fetchPriority: "high" | "auto" = "auto") =>
  Promise.all(
    urls.map((src) => {
      const known = coming.get(src);
      if (known) return known;
      const one = Object.assign(new Image(), { fetchPriority, src })
        .decode()
        .catch(() => {})
        .then(() => here.add(src));
      coming.set(src, one);
      return one;
    }),
  );
/** All that the valley and its hill show in this season and light, the ground first. */
export const picturesOf = (look: Look, phone: boolean) => {
  const pieces = ["far", "meadow", "brook", ...(phone ? [] : ["glen"])]; // a phone has no room for the glen
  const names = look.light === "night" ? pieces.flatMap((name) => [name, `${name}-dark`]) : pieces;
  const [goes, comes] = between(look.time);
  const urlsOf = (all: readonly string[]) => all.flatMap((name) => groundsOf(name, look).map(({ url }) => url));
  return {
    ground: urlsOf(names),
    rest: [...new Set([...urlsOf(["hill"]), ...[goes, comes].map((season) => urlOf(sheetOf(season, look.light))), urlOf(`waiting-${look.light}`)])],
  };
};
/** Downloads what this season and light need. It never fails. */
const ready = async (look: Look) => {
  const { ground, rest } = picturesOf(look, isPhone({ w: innerWidth, h: innerHeight }));
  await Promise.all([load(ground, "high"), load(rest)]);
};
/** Downloads the other seasons, then the other light, one after the other: the menu is open, and one of them may be chosen. */
export const prepare = async ({ time, light }: Look) => {
  for (const season of SEASONS.keys()) await ready({ time: season, light });
  await ready({ time, light: light === "day" ? "night" : "day" });
};
/** The season and the light that are on the page: those before stay until the pictures of the next ones are there. */
export function useShown(look: Look): Look {
  const [shown, show] = useState(look);
  useEffect(() => {
    let isLast = true;
    void ready(look).then(() => isLast && show(look));
    return () => void (isLast = false);
  }, [look]);
  return shown;
}
/** Whether these pictures are there, for the valley to come in two times, its ground then the rest, rather than piece by piece. */
export function useLoaded(urls: Iterable<string>) {
  const [, look] = useState(0);
  const missing = [...urls].filter((url) => !here.has(url)).join(" ");
  useEffect(() => {
    if (!missing) return;
    let isWaiting = true;
    void load(missing.split(" ")).then(() => isWaiting && look((n) => n + 1));
    return () => void (isWaiting = false);
  }, [missing]);
  return missing === "";
}

/** The stage the pictures were drawn on: a page of 1440 × 860 whose horizon is at 482, and whose lake starts at 521, under the firs of the far shore. */
export const STAGE = { width: 1440, horizon: 482, lake: 521, deep: 378 };
/** Each ground: from where to where it goes on the stage. The first two go round. */
export const GROUNDS = { far: { x: 0, y: 376, w: 1700, h: 224 }, meadow: { x: 0, y: 516, w: 1800, h: 224 }, glen: { x: 900, y: 516, w: 740, h: 354 }, brook: { x: 640, y: 546, w: 160, h: 186 } } as const;
export type GroundName = keyof typeof GROUNDS;

const { shoreline } = places.ground;
/** The edge of the lake along the meadow, on the stage. */
export const shoreAt = (u: number) => {
  const at = ((u / 20) % shoreline.length) + shoreline.length;
  const i = Math.floor(at);
  const [a, b] = [shoreline[i % shoreline.length]!, shoreline[(i + 1) % shoreline.length]!];
  return a + (b - a) * (at - i);
};
/** Whether a tree hides the lake there, on the meadow or in the glen. */
const isWithin = (parts: readonly (readonly number[])[], u: number) => parts.some(([from, to]) => u > from! && u < to!);
export const isWooded = (ground: "meadow" | "glen", u: number) => isWithin(places.ground.trees[ground], ground === "glen" ? u : u - Math.floor(u / GROUNDS.meadow.w) * GROUNDS.meadow.w);
/** Where a home or a bridge can stand in the glen: its place on the stage, and how long a metre is there. */
export type Slot = readonly [u: number, y: number, metre: number];
export const CLEARING = places.ground.clearing as unknown as Slot;
export const SLOTS = places.ground.slots as unknown as Readonly<Record<"far" | "mid" | "home" | "near" | "ford", Slot>>;
/** A tree, a fence or a boat of the pictures, on the stage: the middle of its foot, half its width and its height. */
type Stand = readonly [u: number, y: number, half: number, high: number];
export const STANDS = places.ground.stands as unknown as Readonly<Record<"meadow" | "glen", readonly Stand[]>>;
/** The boats on the lake of the meadow, but in winter. */
export const AFLOAT = places.ground.afloat as unknown as readonly Stand[];
/** How far each thing goes from its foot, at ten units a metre: to the left, to the right, up and down on the ground, and how high it is. */
export const SIZES = places.ground.sizes as unknown as Readonly<Record<Kind, readonly [left: number, right: number, up: number, down: number, high: number]>>;
/** The water that crosses a ground, at this height of the stage: its middle and half its width, banks included. Null above and under it. */
export const streamAt = (ground: "brook" | "glen", y: number) => {
  const line = places.ground.streams[ground] as unknown as readonly (readonly [y: number, at: number, half: number])[];
  const i = Math.floor((y - line[0]![0]) / 10);
  const [a, b] = [line[i], line[i + 1]];
  if (!a || !b) return null;
  const t = (y - a[0]) / 10;
  return { at: a[1] + (b[1] - a[1]) * t, half: a[2] + (b[2] - a[2]) * t };
};
