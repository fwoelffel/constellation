import { expect, it } from "vitest";
import { skin } from "./facets";

const flat = { width: 400, cell: 40, rows: [0, 0.5, 1], at: (t: number) => 100 + 100 * t, seed: 7 };
const cornersOf = (path: string) => [...path.matchAll(/(-?\d+) (-?\d+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const);

it("covers the whole surface, without a hole", () => {
  const facets = skin(flat).paths.flatMap((path) => path.split("z").filter(Boolean)).map(cornersOf);
  /** How far this point is outside of this facet, in px; corners are rounded to one. */
  const outside = (x: number, y: number, corners: ReturnType<typeof cornersOf>) => {
    const sides = corners.map(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % 3]!;
      return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
    });
    return Math.min(Math.max(...sides), Math.max(...sides.map((side) => -side)));
  };
  for (let x = 0; x <= 400; x += 10)
    for (let y = 102; y < 200; y += 8) expect(Math.min(...facets.map((facet) => outside(x, y, facet))), `at ${x}, ${y}`).toBeLessThan(1.5);
});

it("is cut the same way each time, and keeps its edge where it was asked", () => {
  expect(skin(flat)).toEqual(skin(flat));
  expect(cornersOf(skin(flat).edge).every(([, y]) => y === 100)).toBe(true);
});
