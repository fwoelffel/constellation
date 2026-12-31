// Flat facets, as on a small model: each surface is cut in triangles, lit from the left. One path for each shade, for a whole slope to stay light to draw.
import { chance } from "@/ui/chance";
import { mix } from "@/ui/season";
import type { Spot } from "@/ui/layout";

export const SHADES = 10;
/** How many facets are cut along each side of a cell. */
const DETAIL = 3;
const fine = (value: number) => value.toFixed(1);

/** From the darkest to the lightest. */
export const shadesOf = (dark: string, light: string, count = SHADES) =>
  Array.from({ length: count }, (_, i) => mix(dark, light, i / (count - 1)));
const mid = (a: number, b: number, t: number) => a + (b - a) * t;
const shadeAt = (value: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(value * count)));

export type Skin = Readonly<{ paths: readonly string[]; edge: string }>;
/**
 * A surface from its edge (`t` = 0) to its foot (1). `at`: where a point of it is on screen; `cell`: how wide a fold of the ground is, `rows`: where they start. Each is cut again in small facets.
 * `edge` follows its upper corners, for what lies behind to be cut the same way.
 */
export function skin({ width, cell, rows, at, seed, fall = 0.55, relief = 0.52 }: {
  width: number;
  cell: number;
  rows: readonly number[];
  at(t: number, x: number): number;
  seed: number;
  fall?: number; // how much darker the foot is
  relief?: number; // how much two neighbours differ
}): Skin {
  const small = cell / DETAIL;
  const lines = rows.flatMap((t, r) => (r === 0 ? [t] : Array.from({ length: DETAIL }, (_, i) => mid(rows[r - 1]!, t, (i + 1) / DETAIL))));
  const count = Math.ceil(width / small) + 3;
  /** The height of the folds, smooth from one to the next: small facets follow them, or they would look like noise. */
  const heights = Array.from({ length: rows.length + 1 }, (_, r) => Array.from({ length: Math.ceil(width / cell) + 6 }, (_, i) => chance(seed + r * 71 + i * 3.3 + 2)));
  const fold = (x: number, row: number) => {
    const [i, r] = [Math.floor(x), Math.floor(row)];
    const [above, below] = [heights[r]!, heights[r + 1]!];
    return mid(mid(above[i + 2]!, above[i + 3]!, x - i), mid(below[i + 2]!, below[i + 3]!, x - i), row - r);
  };
  type Corner = Spot & { up: number };
  const grid: Corner[][] = lines.map((t, r) =>
    Array.from({ length: count }, (_, i) => {
      const salt = seed + r * 71 + i * 3.3;
      const x = (i - 1 + (r % 2) * 0.5 + (chance(salt) - 0.5) * 0.6) * small;
      const gap = Math.min(t - (lines[r - 1] ?? t), (lines[r + 1] ?? t) - t);
      return { x: Math.round(x), y: Math.round(at(t + (chance(salt + 1) - 0.5) * 0.6 * gap, x)), up: DETAIL * fold(x / cell, r / DETAIL) + 0.3 * chance(salt + 2) };
    }),
  );
  const paths = Array.from({ length: SHADES }, () => "");
  const cut = (r: number, corners: readonly Corner[]) => {
    const t = (r + 0.5) / (lines.length - 1);
    const left = corners.reduce((a, b) => (b.x < a.x ? b : a));
    const right = corners.reduce((a, b) => (b.x > a.x ? b : a));
    // What rises to the right faces the light.
    const value = 0.5 + fall * (0.5 - t) + relief * (right.up - left.up) + (at(lines[r]!, left.x) - at(lines[r]!, right.x)) / small + 0.3 * (chance(left.up + right.up) - 0.5);
    paths[shadeAt(value, SHADES)] += `M${corners.map(({ x, y }) => `${x} ${y}`).join("L")}z`;
  };
  for (let r = 0; r < lines.length - 1; r++) {
    const [above, below] = [grid[r]!, grid[r + 1]!];
    for (let i = 0; i < count - 1; i++) {
      const [a, b, c, d] = [above[i]!, above[i + 1]!, below[i]!, below[i + 1]!];
      // Every other row is half a facet further.
      if (r % 2 === 0) {
        cut(r, [a, b, c]);
        cut(r, [b, d, c]);
      } else {
        cut(r, [a, d, c]);
        cut(r, [a, b, d]);
      }
    }
  }
  return { paths, edge: grid[0]!.map(({ x, y }) => `${x} ${y}`).join("L") };
}

const CROWN = 5; // shades
export const crownShades = ([dark, middle, light]: readonly string[]) => [dark!, mix(dark!, middle!, 0.5), middle!, mix(middle!, light!, 0.5), light!];
/** A round mass cut in facets: leaves, a sheep, a stone. */
export function crown(x: number, y: number, rx: number, ry: number, seed: number, sides = 10) {
  const paths = Array.from({ length: CROWN }, () => "");
  const ring = (far: number, turn: number, salt: number, [dx, dy]: readonly [number, number]) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = ((i + turn + (chance(seed + salt + i) - 0.5) * 0.35) / sides) * 2 * Math.PI;
      const r = far * (0.9 + 0.2 * chance(seed + salt + i * 3.1));
      return { x: x + (Math.cos(angle) * r + dx) * rx, y: y + (Math.sin(angle) * r + dy) * ry };
    });
  const rings = [ring(1, 0, 1, [0, 0]), ring(0.7, 0.5, 40, [-0.06, -0.1]), ring(0.36, 1, 60, [-0.12, -0.18])];
  const cut = (corners: readonly Spot[], salt: number) => {
    const middle = corners.reduce((sum, at) => ({ x: sum.x + at.x / corners.length, y: sum.y + at.y / corners.length }), { x: 0, y: 0 });
    // The light comes from above, on the left.
    const value = 0.5 - 0.3 * ((middle.x - x) / rx) - 0.48 * ((middle.y - y) / ry) + (chance(seed + salt) - 0.5) * 0.16;
    paths[shadeAt(value, CROWN)] += `M${corners.map((at) => `${fine(at.x)} ${fine(at.y)}`).join("L")}z`;
  };
  for (const [r, inner] of rings.slice(1).entries()) {
    const outer = rings[r]!;
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      cut([outer[i]!, outer[next]!, inner[i]!], 80 + 60 * r + i);
      cut([inner[i]!, outer[next]!, inner[next]!], 100 + 60 * r + i);
    }
  }
  cut(rings.at(-1)!, 220);
  return paths;
}
