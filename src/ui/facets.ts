// Flat facets, as on a small model: each surface is cut in triangles, lit from the left. One path for each shade, for a whole slope to stay light to draw.
import { chance } from "./chance";
import { mix } from "./palette";
import type { Spot } from "./layout";

export const SHADES = 6;
const n = (value: number) => value.toFixed(0);
const fine = (value: number) => value.toFixed(1);

/** From the darkest to the lightest. */
export const shadesOf = (dark: string, light: string, count = SHADES) =>
  Array.from({ length: count }, (_, i) => mix(dark, light, i / (count - 1)));
const shadeAt = (value: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(value * count)));

export type Skin = Readonly<{ paths: readonly string[]; edge: string }>;
/**
 * A surface from its edge (`t` = 0) to its foot (1). `at`: where a point of it is on screen; `cell`: how wide a facet is.
 * `edge` follows its upper corners, for what lies behind to be cut the same way.
 */
export function skin({ width, cell, rows, at, seed, fall = 0.55, relief = 0.4 }: {
  width: number;
  cell: number;
  rows: readonly number[];
  at(t: number, x: number): number;
  seed: number;
  fall?: number; // how much darker the foot is
  relief?: number; // how much two neighbours differ
}): Skin {
  const count = Math.ceil(width / cell) + 3;
  type Corner = Spot & { up: number };
  const grid: Corner[][] = rows.map((t, r) =>
    Array.from({ length: count }, (_, i) => {
      const salt = seed + r * 71 + i * 3.3;
      const x = (i - 1 + (r % 2) * 0.5 + (chance(salt) - 0.5) * 0.6) * cell;
      const gap = Math.min(t - (rows[r - 1] ?? t), (rows[r + 1] ?? t) - t);
      return { x, y: at(t + (chance(salt + 1) - 0.5) * 0.6 * gap, x), up: chance(salt + 2) };
    }),
  );
  const paths = Array.from({ length: SHADES }, () => "");
  const cut = (t: number, corners: readonly Corner[]) => {
    const [left, , right] = corners.toSorted((a, b) => a.x - b.x) as [Corner, Corner, Corner];
    // What rises to the right faces the light.
    const value = 0.5 + fall * (0.5 - t) + relief * (right.up - left.up) + (left.y - right.y) / cell;
    paths[shadeAt(value, SHADES)] += `M${corners.map(({ x, y }) => `${n(x)} ${n(y)}`).join("L")}z`;
  };
  for (let r = 0; r < rows.length - 1; r++) {
    const [above, below] = [grid[r]!, grid[r + 1]!];
    const t = (r + 0.5) / (rows.length - 1);
    for (let i = 0; i < count - 1; i++) {
      const [a, b, c, d] = [above[i]!, above[i + 1]!, below[i]!, below[i + 1]!];
      // Every other row is half a facet further.
      if (r % 2 === 0) {
        cut(t, [a, b, c]);
        cut(t, [b, d, c]);
      } else {
        cut(t, [a, d, c]);
        cut(t, [a, b, d]);
      }
    }
  }
  return { paths, edge: grid[0]!.map(({ x, y }) => `${n(x)} ${n(y)}`).join("L") };
}

const CROWN = 5; // shades
export const crownShades = ([dark, middle, light]: readonly string[]) => [dark!, mix(dark!, middle!, 0.5), middle!, mix(middle!, light!, 0.5), light!];
/** A round mass cut in facets: leaves, a sheep, a stone. */
export function crown(x: number, y: number, rx: number, ry: number, seed: number, sides = 7) {
  const paths = Array.from({ length: CROWN }, () => "");
  const ring = (far: number, turn: number, salt: number, [dx, dy]: readonly [number, number]) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = ((i + turn + (chance(seed + salt + i) - 0.5) * 0.35) / sides) * 2 * Math.PI;
      const r = far * (0.9 + 0.2 * chance(seed + salt + i * 3.1));
      return { x: x + (Math.cos(angle) * r + dx) * rx, y: y + (Math.sin(angle) * r + dy) * ry };
    });
  const [outer, inner] = [ring(1, 0, 1, [0, 0]), ring(0.52, 0.5, 40, [-0.1, -0.16])];
  const cut = (corners: readonly Spot[], salt: number) => {
    const middle = corners.reduce((sum, at) => ({ x: sum.x + at.x / corners.length, y: sum.y + at.y / corners.length }), { x: 0, y: 0 });
    // The light comes from above, on the left.
    const value = 0.5 - 0.3 * ((middle.x - x) / rx) - 0.48 * ((middle.y - y) / ry) + (chance(seed + salt) - 0.5) * 0.16;
    paths[shadeAt(value, CROWN)] += `M${corners.map((at) => `${fine(at.x)} ${fine(at.y)}`).join("L")}z`;
  };
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    cut([outer[i]!, outer[next]!, inner[i]!], 80 + i);
    cut([inner[i]!, outer[next]!, inner[next]!], 100 + i);
  }
  cut(inner, 120);
  return paths;
}
