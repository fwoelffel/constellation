import { expect, test } from "vitest";
import type { Goal } from "@/domain/goal";
import { titleZooms } from "./labels";

const goal = (id: string, x: number, y: number, parentIds: string[] = []): Goal => ({
  id, title: "x".repeat(20), due: null, done: false, parentIds, x, y,
});

test("a main goal keeps its title at any zoom, a close sub-goal waits for room", () => {
  const zooms = titleZooms([goal("c", 200, 300, ["p"]), goal("p", 200, 200)]);
  expect(zooms.get("p")).toBe(0);
  expect(zooms.get("c")).toBeCloseTo(40 / 98.2); // 26 + 14 px of star and title in 100 px, less what one sub-goal adds to the parent
});

test("a title far from the others is shown from further away", () => {
  const zooms = titleZooms([goal("p", 200, 200), goal("near", 350, 200, ["p"]), goal("far", 2000, 200, ["p"])]);
  expect(zooms.get("far")!).toBeLessThan(zooms.get("near")!);
});

test("every title is shown at the normal size, even one star on another", () => {
  expect([...titleZooms([goal("a", 100, 100), goal("b", 100, 100)]).values()]).toEqual([0, 1]);
});
