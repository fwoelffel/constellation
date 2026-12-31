import { expect, it } from "vitest";
import { comesOn, greensIn, LIGHTS, nameOf, ownSeason, paint, shareOf, timeOf } from "./season";

it.each([
  ["2027-01-15", 0],
  ["2027-02-18", 0],
  ["2027-02-19", 0.2], // ten days before March, eleven in a leap year
  ["2028-02-19", 0],
  ["2028-02-29", 0.4],
  ["2027-03-01", 0.6],
  ["2027-03-10", 0.8],
  ["2027-03-11", 1],
  ["2027-07-31", 2],
  ["2027-11-20", 3],
  ["2027-11-21", 3.2],
  ["2027-12-01", 3.6],
  ["2027-12-10", 3.8],
  ["2027-12-11", 0],
])("on %s, the year is at %d", (day, time) => expect(timeOf(day)).toBeCloseTo(time));

it("goes from one season to the next at the first day of a month", () => {
  expect(nameOf(timeOf("2027-11-30"))).toBe("autumn");
  expect(nameOf(timeOf("2027-12-01"))).toBe("winter");
  expect(shareOf(3.8, "winter")).toBeCloseTo(0.8);
  expect(shareOf(3.8, "spring")).toBe(0);
});

it("changes things one after the other, never back, and all of them in the end", () => {
  const bare = (time: number) => Array.from({ length: 50 }, (_, i) => i).filter((i) => ownSeason(time, i) === "winter");
  expect(bare(3)).toHaveLength(0);
  expect(bare(3.4).length).toBeGreaterThan(bare(3.2).length);
  expect(bare(3.6)).toEqual(expect.arrayContaining(bare(3.4)));
  expect(bare(0)).toHaveLength(50);
});

it("leaves the greens of summer as they are drawn, and finds a colour for black and white", () => {
  expect(paint({ time: 2, light: "night" }, "ground", "#103733")).toBe("#103733");
  expect(paint({ time: 0, light: "night" }, "ground", "#000000")).toBe("#020a12");
  expect(paint({ time: 0, light: "night" }, "ground", "#ffffff")).toBe("#ffffff");
});

const light = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (ink: string, paper: string) => {
  const [low, high] = [light(ink), light(paper)].toSorted((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

const LOOKS = LIGHTS.flatMap((light) => Array.from({ length: 20 }, (_, i) => ({ light, time: i / 5 })));
it.each(LOOKS)("keeps the interface readable by $light when the year is at $time", (look) => {
  const greens = greensIn(look);
  const hill = paint(look, "hill", "#041715");
  for (const paper of [greens["--tn-deep"], greens["--tn-panel"], greens["--tn-well"], hill]) {
    for (const ink of ["--tn-quiet", "--tn-soft", "--tn-act"] as const)
      expect(contrast(greens[ink], paper), ink).toBeGreaterThanOrEqual(4.5);
    for (const line of ["--tn-line", "--tn-dots", "--tn-rim"] as const)
      expect(contrast(greens[line], paper), line).toBeGreaterThanOrEqual(3);
  }
});

it("lets something come on some evenings only, always the same ones", () => {
  const evenings = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
  const snowy = evenings.filter((day) => comesOn(day, "snowfall", 0.6));
  expect(snowy.length / evenings.length).toBeCloseTo(0.6, 1);
  expect(evenings.filter((day) => comesOn(day, "snowfall", 0.6))).toEqual(snowy);
  expect(evenings.filter((day) => comesOn(day, "another", 0.6))).not.toEqual(snowy);
});
