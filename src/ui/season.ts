// The season of the day that is shown, and the light of day or night: they only paint the valley and the interface, and change nothing to the stars.
import type { IsoDate } from "@/domain/goal";
import { chance, seedOf } from "./chance";

export const SEASONS = ["winter", "spring", "summer", "autumn"] as const;
export type Season = (typeof SEASONS)[number];
/** Where the year is: 0 in winter, 1 in spring, 2 in summer, 3 in autumn, and in fifths from one to the next. */
export type Time = number;
export const LIGHTS = ["day", "night"] as const;
export type Light = (typeof LIGHTS)[number];
/** How much of the valley is there before its stars are lit, beyond what they show: its colours, or its life too. */
export const REVEALS = ["colours", "life"] as const;
export type Reveal = (typeof REVEALS)[number];
/** Whether the goals can be read; without a choice, they are. */
export const SECRETS = ["hidden"] as const;
export type Secret = (typeof SECRETS)[number];
/** What the valley looks like: when it is in the year, and in which light. */
export type Look = Readonly<{ time: Time; light: Light }>;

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

/** The valley is drawn in the greens of a summer night. For another season, each green gives way to the colour as light as it on these ramps, from dark to light. */
type Part = "ground" | "things" | "leaves" | "water";
const NIGHT: Record<Exclude<Season, "summer">, Record<Part, readonly string[]>> = {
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
/** The same by day, summer too. What is nearly black at night needs ramps of its own: the hill under the words, and the words, dark on pale. */
type DayPart = Part | "hill" | "words";
const DAY: Record<Season, Record<DayPart, readonly string[]>> = {
  winter: {
    ground: ["#8ba3c4", "#b4c6de", "#d0dced", "#e8eff8", "#ffffff", "#ffffff"],
    things: ["#3f5f78", "#5f829c", "#8fabbf", "#c2d3df", "#eef4f8", "#ffffff"],
    leaves: ["#5d6f90", "#7d8fae", "#a9b8d0", "#c9d5e6", "#e6edf7", "#ffffff"],
    water: ["#4a7ea2", "#6b9dc0", "#9bbfd8", "#c3dbea", "#e6f1f7", "#ffffff"],
    hill: ["#ffffff", "#bccbe0", "#9db1cc", "#ffffff", "#ffffff", "#ffffff"],
    words: ["#ffffff", "#eef3f9", "#b5c2d2", "#64778f", "#334863", "#182b44"],
  },
  spring: {
    ground: ["#4a8a5c", "#74ad72", "#a0cc7e", "#cbe295", "#f6f3c6", "#fffdf0"],
    things: ["#2f6450", "#4b8c66", "#7db47c", "#b4d592", "#f6f2cf", "#ffffff"],
    leaves: ["#3f7a4c", "#5fa25e", "#8fc36a", "#b3d67c", "#dcefa6", "#ffffff"],
    water: ["#3a8799", "#63abbd", "#8fcbd0", "#bfe6de", "#e4f5ea", "#ffffff"],
    hill: ["#f4f7df", "#b5d28c", "#8fb96b", "#fffde8", "#ffffff", "#ffffff"],
    words: ["#fffffa", "#f3f7ea", "#b5c6b5", "#62806e", "#34544a", "#152f2a"],
  },
  summer: {
    ground: ["#3f7550", "#6aa76a", "#8cbf70", "#b5d684", "#efeebc", "#fffdf0"],
    things: ["#2b5a48", "#3f7d5c", "#6fa573", "#a5c887", "#f0ecc4", "#ffffff"],
    leaves: ["#2f6248", "#45805a", "#74ac61", "#93c06a", "#bfdc86", "#ffffff"],
    water: ["#2c6f88", "#4c9cb4", "#7cc0cb", "#a9dcd6", "#dcf2ea", "#ffffff"],
    hill: ["#f1f4da", "#a9c983", "#82ab64", "#fffbe4", "#ffffff", "#ffffff"],
    words: ["#fffffa", "#f0f5ec", "#afc4b9", "#5a7b6d", "#2f5149", "#132e29"],
  },
  autumn: {
    ground: ["#7d5f42", "#ab8557", "#cfa666", "#ecd08c", "#faecc2", "#fff8e6"],
    things: ["#4a5a3c", "#6d7c4c", "#a3a060", "#d3c07e", "#f6e8bf", "#ffffff"],
    leaves: ["#7a3324", "#a34c33", "#d0793e", "#e59a4e", "#f6c67c", "#ffffff"],
    water: ["#41707e", "#6799a6", "#92b8bb", "#bcd6cf", "#ece9d2", "#ffffff"],
    hill: ["#fbf1dc", "#dcb981", "#c0935a", "#fff6e0", "#ffffff", "#ffffff"],
    words: ["#fffefa", "#f9f2e6", "#cdbfae", "#836f57", "#55432f", "#33261a"],
  },
};
const AT_NIGHT: Record<DayPart, Part> = { ground: "ground", things: "things", leaves: "leaves", water: "water", hill: "ground", words: "things" };
const onRamp = (ramp: readonly string[], color: string) => {
  const [r, g, b] = hex(color);
  const at = (0.3 * r! + 0.59 * g! + 0.11 * b!) / 51; // five steps from black to white
  const step = Math.min(4, Math.floor(at));
  return mix(ramp[step]!, ramp[step + 1]!, at - step);
};
/** A colour of a summer night, in another season or by day. */
export const paintIn = (season: Season, light: Light, part: DayPart, color: string) => {
  if (light === "day") return onRamp(DAY[season][part], color);
  return season === "summer" ? color : onRamp(NIGHT[season][AT_NIGHT[part]], color);
};
/** The same at any time of the year. */
export const paint = ({ time, light }: Look, part: DayPart, color: string) => {
  const [goes, comes, far] = between(time);
  return mix(paintIn(goes, light, part, color), paintIn(comes, light, part, color), far);
};

/** The greens of the interface, as they are on a summer night: what is not the light of a star follows the season, like the valley. */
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
export const greensIn = (look: Look) =>
  Object.fromEntries(Object.entries(GREENS).map(([name, green]) => [name, paint(look, "words", green)])) as typeof GREENS;
