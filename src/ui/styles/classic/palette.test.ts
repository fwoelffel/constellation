import { expect, it } from "vitest";
import { contrast } from "@/ui/contrast.fixture";
import { LIGHTS, SEASONS } from "@/ui/season";
import { paperTone, pencilIn } from "./motifs";
import { greensIn, paint } from "./palette";

it("leaves the greens of summer as they are drawn, and finds a colour for black and white", () => {
  expect(paint({ time: 2, light: "night" }, "ground", "#103733")).toBe("#103733");
  expect(paint({ time: 0, light: "night" }, "ground", "#000000")).toBe("#020a12");
  expect(paint({ time: 0, light: "night" }, "ground", "#ffffff")).toBe("#ffffff");
});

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

it.each(SEASONS)("draws lines that can be seen on the paper in %s", (season) =>
  expect(contrast(pencilIn(season), paperTone(season).wall)).toBeGreaterThanOrEqual(3));
