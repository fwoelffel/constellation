// The sky, the hill and the words of this style. The valley has its colours in its pictures.
import type { IsoDate } from "@/domain/goal";
import { between, hex, mix, type Light, type Look, type Season } from "@/ui/season";
import { urlOf } from "./pictures";
import { isRainy } from "./Weather";

const NIGHT = ["#0d1924", "#122832", "#183844", "#2c5258", "#3f6d6e"];
/** From the top of the page to the horizon. */
const SKIES: Record<Light, Record<Season, readonly string[]>> = {
  day: {
    winter: ["#9cc1da", "#aecbdf", "#c6dae3", "#dde2e3", "#ece6df"],
    spring: ["#8fc2da", "#a3ccdd", "#bbdbe1", "#d5e2e0", "#eae6d7"],
    summer: ["#8fc2da", "#a3ccdd", "#bbdbe1", "#d5e2e0", "#eae6d7"],
    autumn: ["#8fc2da", "#a7cbdb", "#c4dadd", "#dce0d4", "#ece1c2"],
  },
  night: { winter: NIGHT, spring: NIGHT, summer: NIGHT, autumn: NIGHT },
};
/** Under a shower. A little paler than its mockup, for the words to be read. */
const GREY = ["#99aeba", "#a3b6c0", "#b0c1c8", "#bfccd0", "#d1d9d7"];
const airsIn = (look: Look, today: IsoDate) => {
  const { time, light } = look;
  if (light === "day" && isRainy(today, look)) return GREY;
  const [goes, comes, far] = between(time);
  return SKIES[light][goes].map((color, i) => mix(color, SKIES[light][comes][i]!, far));
};
/** Long clouds over the horizon, and the sky behind them. */
export const skyIn = (look: Look, today: IsoDate) => {
  const horizon = "var(--tn-horizon, 56vh)";
  const stops = airsIn(look, today).map((color, i) => `${color} calc(${horizon} * ${[0, 0.25, 0.5, 0.73, 0.98][i]})`);
  const grey = isRainy(today, look) && look.light === "day" ? `linear-gradient(rgb(163 180 190 / .6), rgb(205 213 214 / .6)) 0 0 / 100% ${horizon} no-repeat, ` : ""; // over the clouds, which are those of the evening
  return `${grey}url("${urlOf(`clouds-${look.light}`)}") 50% 0 / max(100%, 900px) ${horizon} repeat-x, linear-gradient(${stops.join(", ")})`;
};
export const zenithIn = (look: Look, today: IsoDate) => airsIn(look, today)[0]!;

/** The grass under the words. */
const HILLS: Record<Light, Record<Season, string>> = {
  day: { winter: "#e9eff2", spring: "#c6d99e", summer: "#c6d99e", autumn: "#dccf98" },
  night: { winter: "#17323c", spring: "#0c2822", summer: "#0c2822", autumn: "#1f271b" },
};
export const hillIn = ({ time, light }: Look) => {
  const [goes, comes, far] = between(time);
  return mix(HILLS[light][goes], HILLS[light][comes], far);
};

/** What the grass fades to under the words, and how much of it. */
const WASHES: Record<Light, Record<Season, string>> = {
  day: { winter: "#ecf2f6", spring: "#dce6ba", summer: "#dce6ba", autumn: "#e6e1b7" },
  night: { winter: "#152b28", spring: "#152b28", summer: "#152b28", autumn: "#152b28" },
};
export const washIn = ({ time, light }: Look) => {
  const [goes, comes, far] = between(time);
  return { color: hex(mix(WASHES[light][goes], WASHES[light][comes], far)), share: light === "day" ? 0.72 : 0.8 };
};

/** The colours of the interface that are not the light of a star. */
const INTERFACE = {
  day: {
    "--tn-deep": "#eef4ea",
    "--tn-panel": "#e6efe0",
    "--tn-well": "#f6f9f0", // fields
    "--tn-line": "#5b7a68",
    "--tn-dots": "#4f6e5d",
    "--tn-rim": "#38564a",
    "--tn-quiet": "#3a574b",
    "--tn-soft": "#334f44",
    "--tn-act": "#1f3d33",
  },
  night: {
    "--tn-deep": "#0b2024",
    "--tn-panel": "#10292c",
    "--tn-well": "#163a3b",
    "--tn-line": "#7fa79c",
    "--tn-dots": "#a5c3b9",
    "--tn-rim": "#c3d8ce",
    "--tn-quiet": "#a9bfb5",
    "--tn-soft": "#c3d2c8",
    "--tn-act": "#dbe4d8",
  },
};
export const interfaceIn = ({ light }: Look): Readonly<Record<`--tn-${string}`, string>> => INTERFACE[light];
