import { expect, it } from "vitest";
import { countFor, grainsOf, isFaithful, lengthFor } from "./milk";

it("takes the piece the nearest in length", () => {
  expect([20, 100, 200, 300, 2000].map((long) => lengthFor(long, 0))).toEqual([90, 90, 170, 310, 540]);
});

it("keeps the piece already there while a star glides, and changes it when it would be stretched too far", () => {
  expect(lengthFor(240, 170)).toBe(170);
  expect(lengthFor(240, 310)).toBe(310);
  expect(lengthFor(300, 170)).toBe(310);
});

it("keeps the grains of a link while its stars glide", () => {
  expect([20, 180, 360].map((long) => countFor(long, 0))).toEqual([6, 20, 40]);
  expect(countFor(200, 20)).toBe(20);
  expect(countFor(360, 20)).toBe(40);
});

it("spreads the grains from one star to the other, but in the middle of a link to a failed one", () => {
  for (const isBroken of [false, true])
    for (let seed = 0; seed < 50; seed++) {
      const gaps = grainsOf(24, seed, isBroken).split(" ").filter((_, i) => i % 2).map(Number);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
      expect(gaps.reduce((sum, gap) => sum + gap, 0)).toBeCloseTo(1, 2);
      expect(Math.max(...gaps) > 0.44).toBe(isBroken);
    }
});

it("keeps the Milky Way in Brave, which changes a picture by a hair, but not in a Firefox that makes noise of it", () => {
  expect(isFaithful([0, 0, 0, 0])).toBe(true);
  expect(isFaithful([0, 1, 1, 0])).toBe(true);
  expect(isFaithful([134, 10, 253, 121])).toBe(false);
});
