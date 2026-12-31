// The colours of the valley and of the interface. The valley is painted once, as a small model in full daylight: the season changes its paint, the ambience its light, and a star that is not lit takes both away.
import { between, nameOf, SEASONS, type Season, type Time } from "./season";

export const LIGHTS = ["day", "night"] as const;
/** The ambience: pastel by day, dusk by night. */
export type Light = (typeof LIGHTS)[number];
/** What the valley looks like: when it is in the year, and in which light. */
export type Look = Readonly<{ time: Time; light: Light }>;

/** The hours the day begins and ends at. shortcut: for the middle latitudes, until the app knows where it is. */
const SUN: Record<Season, readonly [rise: number, set: number]> = { winter: [8, 17], spring: [7, 20], summer: [6, 21], autumn: [8, 19] };
export const lightAt = (hour: number, time: Time): Light => {
  const [rise, set] = SUN[nameOf(time)];
  return hour >= rise && hour < set ? "day" : "night";
};

type Rgb = readonly [number, number, number];
const rgb = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as unknown as Rgb;
const hex = (color: readonly number[]) =>
  `#${color
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
export const mix = (a: string, b: string, t: number) => {
  const [p, q] = [rgb(a), rgb(b)];
  return hex(p.map((v, i) => v + (q[i]! - v) * t));
};
/** From 0 for black to 1 for white, as the eye sees it. */
const lightness = (color: string) => {
  const [r, g, b] = rgb(color);
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
};
/** The side of a thing that is away from the light, and the edge that catches it. */
export const shaded = (color: string, t = 0.3) => mix(color, "#4a3a78", t);
export const bright = (color: string, t = 0.35) => mix(color, "#fff8e6", t);

/** What the season paints again; walls, roofs and wood keep their colours. */
const PAINTS = {
  winter: { grass: ["#ffffff", "#e6edf7", "#bfcde4"], hills: ["#f3f7fd", "#a9bbd8"], water: ["#d5e7f3", "#8fb2cf"], path: "#d3cfde", leaves: ["#7d8fae", "#a9b8d0", "#e6edf7"], bushes: "#a9bcd6", hill: "#eef2fa" },
  spring: { grass: ["#d3e59f", "#a0cc7e", "#74ad72"], hills: ["#c3dfb6", "#84b596"], water: ["#bfe6de", "#63abbd"], path: "#f0dcb4", leaves: ["#5fa25e", "#8fc36a", "#c9e28c"], bushes: "#7fb870", hill: "#e6efcb" },
  summer: { grass: ["#c0d88a", "#88b96c", "#5d9a66"], hills: ["#acd1ae", "#6ba28a"], water: ["#a9dcd6", "#4c9cb4"], path: "#ecd6ad", leaves: ["#4b8b5a", "#74ac61", "#adcf74"], bushes: "#5f9e62", hill: "#dfe9c3" },
  autumn: { grass: ["#efd592", "#d2ab68", "#ab8557"], hills: ["#e3c198", "#b3866f"], water: ["#bcd6cf", "#6799a6"], path: "#f0dcb4", leaves: ["#a34c33", "#d0793e", "#f0b461"], bushes: "#b8703f", hill: "#f4e3c3" },
} as const;
type Paints = { [key in keyof (typeof PAINTS)["summer"]]: (typeof PAINTS)["summer"][key] extends string ? string : readonly string[] };
export const paintsIn = (time: Time): Paints => {
  const [goes, comes, far] = between(time);
  const [a, b]: [Paints, Paints] = [PAINTS[goes], PAINTS[comes]];
  return Object.fromEntries(
    Object.entries(a).map(([key, from]) => {
      const to = b[key as keyof Paints];
      return [key, typeof from === "string" ? mix(from, to as string, far) : from.map((color, i) => mix(color, to[i]!, far))];
    }),
  ) as unknown as Paints;
};
/** The leaves of the trees in this season, from the shade to the light. */
export const leavesIn = (season: Season): readonly string[] => PAINTS[season].leaves;

/** Under this light, a colour of the model. */
export type Tone = (color: string) => string;
const lit = (light: Light, [r, g, b]: Rgb, [r0, g0, b0]: Rgb, vivid = 1): Tone =>
  light === "day"
    ? (color) => color
    : (color) => {
        const at = rgb(color);
        const dim = [at[0] * r + r0, at[1] * g + g0, at[2] * b + b0];
        const grey = 255 * lightness(hex(dim));
        return hex(dim.map((v) => grey + (v - grey) * vivid));
      };
/** Not lit yet, a thing is a model nobody has painted: only its shape shows, pale by day and dark by night. */
const bare = (dark: string, pale: string): Tone => (color) => mix(dark, pale, lightness(color));

export const groundTone = (light: Light) => lit(light, [0.52, 0.53, 0.56], [8, 10, 30], 1.45);
export const bareGround = (light: Light) => (light === "day" ? bare("#bcaed4", "#f3e9f3") : bare("#1b1d44", "#3b3d74"));
/** `depth`: from 0 on the far side of the lake to 1 at your feet; what is far fades into the air. */
export const thingTone = ({ time, light }: Look, depth: number): Tone => {
  const tone = lit(light, [0.7, 0.66, 0.68], [10, 8, 24], 1.12);
  const air = groundTone(light)(paintsIn(time).hills[0]!);
  return (color) => mix(tone(color), air, 0.26 * (1 - Math.min(1, depth)));
};
export const bareThing = (light: Light, depth: number): Tone => {
  const near = Math.min(1, depth);
  return light === "day" ? bare(mix("#a89ec6", "#978cb8", near), mix("#ddd5e8", "#d0c7e0", near)) : bare(mix("#1d1f49", "#121335", near), mix("#33356a", "#2a2c5c", near));
};

/** What is always there, whatever the stars: the mist, the shadows, the birds, and what you brought up the hill. */
const AIRS = {
  day: { mist: "#ffffff", shadow: "#5a4a8a", ink: "#4b4475", flake: "150, 165, 210" },
  night: { mist: "#a293ca", shadow: "#0b0b2a", ink: "#17173c", flake: "236, 240, 252" },
};
export const airIn = (light: Light) => AIRS[light];

/** The hill under the words, from its light facets to its dark ones: they stay close, for the words to be read. */
export const hillIn = ({ time, light }: Look) => {
  const { hill } = paintsIn(time);
  return light === "day" ? { high: bright(hill, 0.45), low: shaded(hill, 0.08) } : { high: mix("#2c2f62", hill, 0.05), low: mix("#1f2049", hill, 0.02) };
};

/** From the top of the page to the horizon. */
const SKIES: Record<Light, Record<Season, readonly string[]>> = {
  day: {
    winter: ["#c0d2ef", "#cbd9f1", "#d7dff3", "#e3e3f2", "#eee8f0", "#f8eeea"],
    spring: ["#bdd5f1", "#cad9f1", "#dbdaef", "#ecdae9", "#f8dde1", "#fde8da"],
    summer: ["#c3cdef", "#cfd0ee", "#dcd3ec", "#ebd5e6", "#f6d9dd", "#fbe5d6"],
    autumn: ["#cccae8", "#d8cee4", "#e5d2dd", "#f1d7d3", "#f8ddc9", "#fde6c4"],
  },
  night: {
    winter: ["#1e2750", "#283563", "#36457a", "#48558e", "#525c90", "#596394"],
    spring: ["#262a58", "#36376c", "#49427f", "#614c8d", "#73518e", "#7c568d"],
    summer: ["#262a58", "#333467", "#423f7c", "#54488a", "#63508e", "#72568e"],
    autumn: ["#28244f", "#3a2f60", "#50396d", "#6b4573", "#7b4c70", "#87546c"],
  },
};
const airsIn = ({ time, light }: Look) => {
  const [goes, comes, far] = between(time);
  return SKIES[light][goes].map((color, i) => mix(color, SKIES[light][comes][i]!, far));
};
export const skyIn = (look: Look) =>
  `linear-gradient(${airsIn(look)
    .map((color, i) => `${color} ${[0, 18, 34, 46, 54, 58][i]}%`)
    .join(",")},${hillIn(look).low} 62%)`;
/** The top of the sky, which a phone also gives to its own bars. */
export const zenithIn = (look: Look) => airsIn(look)[0]!;

/** The colours of the interface that are not the light of a star. */
const INTERFACE = {
  day: {
    "--tn-deep": "#fdf4f1",
    "--tn-panel": "#f8edf2",
    "--tn-well": "#fffaf7", // fields, and stars to light
    "--tn-line": "#7a70a6",
    "--tn-dots": "#6b6299",
    "--tn-rim": "#4d467c",
    "--tn-quiet": "#4f477a",
    "--tn-soft": "#483f72",
    "--tn-act": "#362f61",
  },
  night: {
    "--tn-deep": "#1f2150",
    "--tn-panel": "#2a2b5c",
    "--tn-well": "#3f3b76",
    "--tn-line": "#a79dd2",
    "--tn-dots": "#c2b8e4",
    "--tn-rim": "#dcd4f2",
    "--tn-quiet": "#c6bde4",
    "--tn-soft": "#d6cfec",
    "--tn-act": "#e9e4f6",
  },
};
const TINTS: Record<Season, string> = { winter: "#5f9fe0", spring: "#9fc060", summer: "#3f9a78", autumn: "#d0a060" };
export const interfaceIn = ({ time, light }: Look) => {
  const [goes, comes, far] = between(time);
  const tint = mix(TINTS[goes], TINTS[comes], far);
  return Object.fromEntries(Object.entries(INTERFACE[light]).map(([name, color]) => [name, mix(color, tint, light === "day" ? 0.14 : 0.09)])) as Record<keyof (typeof INTERFACE)["day"], string>;
};
/** The look of this accent, in full, or the one of the valley. */
export const accentOf = (accent: Season | null, look: Look): Look => (accent ? { ...look, time: SEASONS.indexOf(accent) } : look);
