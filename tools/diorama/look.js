// The colours of one look, a season by day or by night, and what every other file here draws with: chance, mixing, the camera.
import * as T from "three";

const query = new URLSearchParams(location.search);
/** green: spring and summer, which only differ by the orchards; autumn; winter. */
export const SEASON = query.get("season") ?? "green";
export const NIGHT = query.get("light") === "night";
export const [AUTUMN, WINTER] = [SEASON === "autumn", SEASON === "winter"];

/** The stage: a camera 27 m above the lake, for a page of 1440 × 860 whose horizon is at 482. */
export const [W, H, FOV, HOR, EYE] = [1440, 860, 52, 482, 27];
export const F = H / 2 / Math.tan((FOV * Math.PI) / 360);

let seed = 7;
/** Each piece starts again from its own number: changing one leaves the others as they are. */
export const reseed = (n) => {
  seed = 7 + n * 7919;
};
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const rr = (a, b) => a + rnd() * (b - a);
export const pick = (list) => list[(rnd() * list.length) | 0];
export const C = (h) => new T.Color(h);
export const mix = (a, b, t) => C(a).lerp(C(b), t);
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const V = (x, y, z) => new T.Vector3(x, y, z);
/** Six tones, from the shade to the light. */
export const tones = (dark, mid, light) => [0, 0.5, 1, 1.4, 1.75, 2].map((t) => (t < 1 ? mix(dark, mid, t) : mix(mid, light, t - 1)));

export const P = NIGHT
  ? { sun: "#a9d6e8", sunI: 1.5, sky: "#4f98a0", skyI: 1.15, waterN: "#0f6068", waterF: "#2f8c8c", fog: "#2f6468" }
  : { sun: "#ffdca0", sunI: 3.3, sky: "#c6dcf2", skyI: 1.9, waterN: "#1fa3ab", waterF: "#7fd6cf", fog: "#d4e4dc" };
if (WINTER)
  Object.assign(P, NIGHT ? { waterN: "#4f8496", waterF: "#7fa9b4", skyI: 1.2 } : { sunI: 2.7, waterN: "#9cc9d8", waterF: "#d6e8ee", fog: "#e2ebef" });
if (AUTUMN && !NIGHT) Object.assign(P, { sun: "#ffcf8a", fog: "#e6dcc8" });

/** The meadow. */
export const G = WINTER ? { g1: "#f5f7f9", g2: "#dce7ef" } : AUTUMN ? { g1: "#c9b552", g2: "#a39a40" } : { g1: "#94ba4c", g2: "#649c42" };
export const FROST = tones("#7d99a6", "#c3d5de", "#ffffff");
export const GREENS = WINTER
  ? [FROST, tones("#6f8d9a", "#b3c9d4", "#f6fafc")]
  : AUTUMN
    ? [tones("#7a3a20", "#cf7a2c", "#f0bf4a"), tones("#7a2c20", "#bd4f2c", "#e88f42")]
    : [
        tones("#1f5c34", "#57993a", "#a6cd4a"),
        tones("#1d5539", "#458a44", "#8cbd4e"),
        tones("#33702f", "#7bb03c", "#c4dc55"),
        tones("#1b4f38", "#3c7d46", "#79ae50"),
      ];
export const PINKS = tones("#a8566c", "#e594a4", "#ffd9d6");
export const ORCHARD = WINTER ? FROST : AUTUMN ? tones("#7a2420", "#c2452e", "#ee8f4a") : tones("#2b6a34", "#6aa83c", "#bcd957");
export const PALE = WINTER ? FROST : AUTUMN ? tones("#a8762a", "#e6b23c", "#fbe07a") : tones("#4f8038", "#9cbf48", "#dbe570");
export const FERN = AUTUMN ? tones("#6a4424", "#b8742e", "#e6b04a") : tones("#1d5638", "#3f8d48", "#93c355");
export const HOSTA = AUTUMN ? tones("#5a5a2c", "#a3943c", "#e2c65a") : tones("#24664a", "#58a262", "#bcd97a");
export const MOSS = tones("#3b7435", "#80ad42", "#cfdc66");
