import { expect, test } from "vitest";
import { follow, type Light, type Source } from "./lights";

const source = (over: Partial<Source> = {}): Source => ({ x: 100, y: 50, size: 1, power: 1, wait: null, ...over });
const levels = (sources: Map<string, Source>, times: number, lights = new Map<string, Light>()) =>
  Array.from({ length: times }, () => {
    follow(lights, sources, 0.1);
    return lights.get("a")?.level ?? 0;
  });

test("a star lit by hand waits for its turn, flares, then settles", () => {
  const seen = levels(new Map([["a", source({ wait: 0.25 })]]), 60);
  expect(seen.slice(0, 2)).toEqual([0, 0]);
  expect(Math.max(...seen)).toBeGreaterThan(2);
  expect(seen.at(-1)).toBe(1);
});

test("a star already lit fades in without a flare", () => {
  expect(Math.max(...levels(new Map([["a", source()]]), 60))).toBe(1);
});

test("a star put out leaves no light, one that moves takes it along", () => {
  const lights = new Map<string, Light>([["a", { x: 0, y: 0, size: 1, level: 1, wait: 0 }], ["b", { x: 0, y: 0, size: 1, level: 1, wait: 0 }]]);
  const sources = new Map([["b", source()]]);
  expect(follow(lights, sources, 0.1)).toBe(true);
  for (let i = 0; i < 40; i++) follow(lights, sources, 0.1);
  expect([...lights]).toEqual([["b", { x: 100, y: 50, size: 1, level: 1, wait: 0 }]]);
  expect(follow(lights, sources, 0.1)).toBe(false); // nothing left to draw
});

test("during a trip a light stays on its star, whatever the distance", () => {
  const lights = new Map<string, Light>([["a", { x: 0, y: 0, size: 1, level: 1, wait: 0 }]]);
  follow(lights, new Map([["a", source({ x: 900, size: 2 })]]), 0.016, true);
  expect(lights.get("a")).toEqual({ x: 900, y: 50, size: 2, level: 1, wait: 0 });
});
