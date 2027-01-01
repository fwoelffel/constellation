// The season of the day that is shown, the light of day or night, and what else the menu chooses for the valley. The colours of each are in `diorama/palette.ts`.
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

export const hex = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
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
