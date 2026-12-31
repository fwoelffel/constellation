// The Milky Way along the links, by night: a few pieces painted once, then laid on each link as one picture: far less to paint while the sky turns than gradients and dots.
import { chance } from "./chance";

/** For how long a link each piece is painted, in px: the nearest one is hardly stretched. */
const LENGTHS = [90, 170, 310, 540];
/** How many different ones for each length: two rivers that meet must not be twins. */
export const DRAWINGS = 3;
/** Pixels of a picture for one px of the sky, for its dust to be sharp on a dense screen. */
const DENSITY = 2;
/** Soft, the clouds are painted three times smaller than the sky. */
const SOFT = 3;
/** A piece is painted for this bend, close to the one of every link. */
export const BEND = 0.07;

type Rgb = readonly [number, number, number];
/** `grain`: how large the dust can be. */
type Milk = Readonly<{ edge: Rgb; heart: Rgb; dust: Rgb; light: number; grain: number }>;
/** What waits is a pale mist, what is lit a wide warm river. */
const MILKS = {
  cold: { edge: [150, 144, 214], heart: [220, 214, 244], dust: [236, 230, 250], light: 0.26, grain: 0.3 },
  warm: { edge: [255, 166, 112], heart: [255, 230, 182], dust: [255, 246, 222], light: 0.5, grain: 0.75 },
} satisfies Record<string, Milk>;
export type Hue = keyof typeof MILKS;

const smooth = (t: number) => t * t * (3 - 2 * t);
const rise = (from: number, to: number, x: number) => smooth(Math.min(1, Math.max(0, (x - from) / (to - from))));

/** Clouds, from 0 to 1. */
function cloudsOf(seed: number) {
  const at = (x: number, y: number) => chance(seed + x * 57 + y * 131);
  const layer = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [smooth(x - i), smooth(y - j)];
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
    return top * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  return (x: number, y: number) => layer(x, y) * 0.52 + layer(x * 2.1 + 9, y * 2.1) * 0.28 + layer(x * 4.3, y * 4.3 + 5) * 0.2;
}

const canvas = (width: number, height: number) => {
  const el = Object.assign(document.createElement("canvas"), { width, height });
  return [el, el.getContext("2d")!] as const;
};

/** To hide who is there, a browser can change what is read from a canvas: Brave by 1, which nobody sees, Firefox into coloured bars, worse than nothing. `blank`: what it reads where nothing is painted. */
export const isFaithful = (blank: Iterable<number>) => Math.max(...blank) < 8;
let read: boolean | undefined;
const isRead = () => (read ??= isFaithful(canvas(4, 1)[1].getImageData(0, 0, 4, 1).data));

function paint(length: number, drawing: number, { edge, heart, dust, light, grain }: Milk) {
  const seed = length + drawing * 7;
  const wide = 1 + 0.07 * length;
  const [w, h] = [length * 1.2, wide * 3.6 + BEND * length];
  const clouds = cloudsOf(seed);
  /** How far from the line of the link, which is drawn from its middle. */
  const offAt = (x: number, y: number) => y - 2 * BEND * length * (0.25 - (x / length) ** 2);
  /** How much milk there is. */
  const milkAt = (x: number, y: number) => {
    const along = x / length + 0.5;
    const off = offAt(x, y) - (clouds(x / 60, 40) - 0.5) * wide * 0.5;
    const ends = rise(-0.1, 0.4, along) * rise(-0.1, 0.4, 1 - along);
    const body = 1.08 * Math.exp(-((off / (wide * (0.6 + 0.44 * ends))) ** 2)) - 0.08;
    if (body <= 0) return 0;
    const billow = rise(0.22, 0.78, clouds(x / 30, y / 21));
    // Its brightest part is elsewhere in each drawing.
    const glow = 0.75 + 0.45 * Math.exp(-(((along - 0.28 - 0.18 * drawing) / 0.2) ** 2));
    // The rift: dark dust in front of the heart, which wanders and breaks.
    const drift = offAt(x, y) - (clouds(x / 44 + 7, 80) - 0.5) * wide * 0.45;
    const rift = Math.exp(-((drift / (wide * 0.2)) ** 2)) * rise(0.25, 0.55, clouds(x / 26 + 3, y / 14 + 30)) * rise(0.06, 0.3, along) * rise(0.06, 0.3, 1 - along);
    return body * ends * glow * (0.3 + 0.95 * billow) * (1 - 0.78 * rift);
  };

  const [mist, mistInk] = canvas(Math.ceil(w / SOFT), Math.ceil(h / SOFT));
  const pixels = mistInk.createImageData(mist.width, mist.height);
  let [left, top, right, bottom] = [mist.width, mist.height, 0, 0];
  for (let i = 0; i < mist.width * mist.height; i++) {
    const [x, y] = [i % mist.width, Math.floor(i / mist.width)];
    const milk = Math.min(1, milkAt(x * SOFT - w / 2, y * SOFT - h / 2));
    if (milk < 0.01) continue;
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
    for (const c of [0, 1, 2]) pixels.data[i * 4 + c] = edge[c]! + (heart[c]! - edge[c]!) * milk ** 1.5;
    pixels.data[i * 4 + 3] = 255 * light * milk + chance(i); // a grain, or so faint a light would show its steps
  }
  mistInk.putImageData(pixels, 0, 0);

  // Only where there is milk: what is empty would be painted at each frame too.
  const box = { x: left * SOFT - w / 2, y: top * SOFT - h / 2, width: (right - left) * SOFT, height: (bottom - top) * SOFT };
  const [piece, ink] = canvas(box.width * DENSITY, box.height * DENSITY);
  ink.scale(DENSITY, DENSITY);
  ink.translate(-box.x, -box.y);
  ink.imageSmoothingQuality = "high";
  ink.drawImage(mist, -w / 2, -h / 2, mist.width * SOFT, mist.height * SOFT);
  ink.fillStyle = `rgb(${dust.join()})`;
  for (let i = 0; i < length * 7; i++) {
    const [x, y] = [(chance(seed + i * 3) - 0.5) * w, (chance(seed + i * 3 + 1) - 0.5) * h];
    // Hardly any near the line, whose own grains would be lost.
    if (chance(i * 7) > milkAt(x, y) ** 1.4 * rise(1, 7, Math.abs(offAt(x, y)))) continue;
    const size = chance(i * 5 + 2) ** 7; // very few are large
    ink.globalAlpha = 0.2 + 0.4 * chance(i * 11) * (1 - size) + 0.8 * grain * size;
    ink.beginPath();
    ink.arc(x, y, 0.32 + grain * size, 0, 7);
    ink.fill();
  }
  return { ...box, href: isRead() ? piece.toDataURL() : "" };
}

const painted = new Map<string, ReturnType<typeof paint>>();
function pieceOf(hue: Hue, length: number, drawing: number) {
  const key = `${hue} ${length} ${drawing}`;
  if (!painted.has(key)) painted.set(key, paint(length, drawing, MILKS[hue]));
  return { key, length, picture: painted.get(key)! };
}
/** How many grains of light a link has. As many as before while it can: they spread when its stars glide, instead of coming and going. */
export function countFor(long: number, before: number) {
  const count = Math.max(6, Math.round(long / 9));
  return before && Math.abs(Math.log(count / before)) < Math.log(1.33) ? before : count;
}
/** These grains, as dashes for a length of 1: close together near the stars, far apart between them. Those of a failed star never meet. */
export function grainsOf(count: number, seed: number, isBroken: boolean) {
  const grains = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.7 * chance(seed + i)) / count;
    return t - 0.095 * Math.sin(2 * Math.PI * t);
  }).filter((at) => !isBroken || Math.abs(at - 0.5) > 0.22);
  return [0, ...grains].map((at, i) => `0 ${((grains[i] ?? 1) - at).toFixed(4)}`).join(" ");
}

/** The length of the piece for a link. One already there stays while it can: a star that glides must not make it change. */
export function lengthFor(long: number, before: number) {
  const far = (length: number) => Math.abs(Math.log(long / length));
  if (before && far(before) < Math.log(1.5)) return before;
  return LENGTHS.reduce((best, one) => (far(one) < far(best) ? one : best));
}
export const pieceFor = (hue: Hue, long: number, before: number, drawing: number) => pieceOf(hue, lengthFor(long, before), drawing);
/** Paints them all, one at a time between two frames: a turn of the sky must not wait for one. */
export function paintAhead() {
  const left = (["cold", "warm"] as const).flatMap((hue) =>
    LENGTHS.flatMap((length) => Array.from({ length: DRAWINGS }, (_, drawing) => [hue, length, drawing] as const)),
  );
  let wait = 0;
  const next = (after: number) => {
    wait = window.setTimeout(() => {
      const one = left.pop();
      if (!one) return;
      pieceOf(...one);
      next(30);
    }, after);
  };
  next(1500); // once the sky is there
  return () => clearTimeout(wait);
}
