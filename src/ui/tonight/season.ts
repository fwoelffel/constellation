// The season of the day that is shown: it only paints the valley, and changes nothing to the stars.
import type { IsoDate } from "@/domain/goal";
import { chance, seedOf } from "../chance";

export const SEASONS = ["winter", "spring", "summer", "autumn"] as const;
export type Season = (typeof SEASONS)[number];
/** Where the year is: 0 in winter, 1 in spring, 2 in summer, 3 in autumn, and in fifths from one to the next. */
export type Time = number;

/** Seasons are whole months, as the weather goes. Around the first day of each, twenty days lead from one to the next, five by five. shortcut: the north of the world only, until someone looks up from the south. */
export const timeOf = (day: IsoDate): Time => {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const season = Math.floor((month % 12) / 3);
  const [isFirst, isLast] = [month % 3 === 0, month % 3 === 2];
  const since = isLast ? date - 1 - new Date(Date.UTC(year, month, 0)).getUTCDate() : date - 1; // days from the change
  if ((!isFirst && !isLast) || since < -10 || since >= 10) return season;
  return (isFirst ? (season + 3) % 4 : season) + (Math.floor((since + 10) / 5) + 1) / 5;
};
/** The season chosen, in full, or the one of the day. */
export const timeIn = (chosen: Season | null, day: IsoDate): Time => (chosen ? SEASONS.indexOf(chosen) : timeOf(day));
/** The season it looks most like. */
export const wholeOf = (time: Time): number => Math.round(time) % 4;
export const nameOf = (time: Time): Season => SEASONS[wholeOf(time)]!;
/** The season that goes, the one that comes, and how far it has come. */
export const between = (time: Time) =>
  [SEASONS[Math.floor(time)]!, SEASONS[Math.ceil(time) % 4]!, time - Math.floor(time)] as const;
/** How much of this season there is, from 0 to 1. */
export const shareOf = (time: Time, season: Season) => {
  const [goes, comes, far] = between(time);
  return (goes === season ? 1 - far : 0) + (comes === season ? far : 0);
};
/** Each thing has its own day to change: a tree is bare while the next one still has its leaves. */
export const ownSeason = (time: Time, seed: number): Season => {
  const [goes, comes, far] = between(time);
  return far > 0.1 + 0.8 * chance(seed + 77) ? comes : goes;
};

/** What comes on some evenings only: the same all day, and at each reload. */
export const comesOn = (day: IsoDate, what: string, odds: number) => chance(seedOf(day + what)) < odds;

const hex = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const [p, q] = [hex(a), hex(b)];
  return `#${p
    .map((v, i) =>
      Math.round(v + (q[i]! - v) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

/** The valley is drawn in the greens of summer. For another season, each green gives way to the colour as light as it on these ramps, from dark to light. */
type Part = "ground" | "things" | "leaves" | "water";
const RAMPS: Record<Exclude<Season, "summer">, Record<Part, readonly string[]>> = {
  winter: {
    ground: ["#020a12", "#1b3a50", "#6b93ab", "#bdd3df", "#e6eff3", "#ffffff"],
    things: ["#04101a", "#1d3647", "#4b6778", "#8ea5b0", "#dbe7ed", "#ffffff"],
    leaves: ["#04101a", "#1d3647", "#5d7c8d", "#a9c0cb", "#e6eff3", "#ffffff"],
    water: ["#020a12", "#143247", "#4a7690", "#8fb4c6", "#d5e5ec", "#ffffff"],
  },
  spring: {
    ground: ["#020d0c", "#10433a", "#3f8a58", "#92c777", "#d6e6a4", "#fdfbe6"],
    things: ["#030f10", "#1a4440", "#4b7a68", "#a3b596", "#ebe6c6", "#fffdf0"],
    leaves: ["#0a1f18", "#2c6b45", "#6cab5c", "#b0d880", "#e2f1b6", "#ffffff"],
    water: ["#020d12", "#123f48", "#40818a", "#8cc4bd", "#d6ecd8", "#ffffff"],
  },
  autumn: {
    ground: ["#090a09", "#2a2e23", "#6b643b", "#b09453", "#dfc78c", "#f8ead0"],
    things: ["#0a0c0b", "#30362d", "#696850", "#aba27c", "#e4d8b0", "#fff6dc"],
    leaves: ["#1a0f0a", "#6e3621", "#b55d2e", "#dc9446", "#f0c680", "#fff0d0"],
    water: ["#080c0d", "#26322f", "#5f6a5a", "#a39a75", "#e2d2a4", "#fff6dc"],
  },
};
/** A colour of summer, in another season. */
export const paintIn = (season: Season, part: Part, color: string) => {
  if (season === "summer") return color;
  const [r, g, b] = hex(color);
  const at = (0.3 * r! + 0.59 * g! + 0.11 * b!) / 51; // five steps from black to white
  const [ramp, step] = [RAMPS[season][part], Math.min(4, Math.floor(at))];
  return mix(ramp[step]!, ramp[step + 1]!, at - step);
};
/** The same at any time of the year. */
export const paint = (time: Time, part: Part, color: string) => {
  const [goes, comes, far] = between(time);
  return mix(paintIn(goes, part, color), paintIn(comes, part, color), far);
};

/** The greens of the interface, as they are in summer: what is not the light of a star follows the season, like the valley. */
const GREENS = {
  "--tn-deep": "#031a1c",
  "--tn-panel": "#06292a",
  "--tn-well": "#0b3532", // fields, and stars to light
  "--tn-line": "#7ba491",
  "--tn-dots": "#a5c3b3",
  "--tn-rim": "#c3d8c8",
  "--tn-quiet": "#a9bfae",
  "--tn-soft": "#c3d2be",
  "--tn-act": "#dbe4d0",
};
export const greensIn = (time: Time) =>
  Object.fromEntries(Object.entries(GREENS).map(([name, green]) => [name, paint(time, "things", green)])) as typeof GREENS;
