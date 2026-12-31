import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { seedOf } from "./chance";
import { Fallen } from "./Light";

const grainsOf = (id: string, r: number) =>
  [...renderToStaticMarkup(<Fallen r={r} seed={seedOf(id)} />).matchAll(/class="tn-cold" cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)].map(([, ...of]) => of.map(Number));

it("scatters the dust of a failed star in its own way, always the same, around an empty heart", () => {
  const all = Array.from({ length: 100 }, (_, i) => grainsOf(`star-${i}`, 10));
  expect(grainsOf("star-7", 10)).toEqual(all[7]);
  expect(new Set(all.map(String)).size).toBeGreaterThan(95);
  for (const [x, y, r] of all.flat() as [number, number, number][]) {
    expect(Math.hypot(x, y) - r).toBeGreaterThan(3);
    expect(Math.hypot(x, y) + r).toBeLessThan(17); // the glow behind it goes to 16.5
  }
});
