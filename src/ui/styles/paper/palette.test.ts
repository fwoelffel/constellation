import { expect, it } from "vitest";
import { contrast } from "@/ui/contrast.fixture";
import { LIGHTS, type Look } from "@/ui/season";
import { shadesOf } from "./facets";
import { bareGround, groundTone, hillIn, interfaceIn, PAPER, PENCIL, skyIn } from "./palette";

const looks: Look[] = LIGHTS.flatMap((light) => Array.from({ length: 20 }, (_, i) => ({ time: i / 5, light })));

it.each(looks)("keeps the interface readable by $light when the year is at $time", (look) => {
  const colors = interfaceIn(look);
  for (const paper of [colors["--tn-deep"], colors["--tn-panel"], colors["--tn-well"]]) {
    for (const ink of ["--tn-quiet", "--tn-soft", "--tn-act"] as const) expect(contrast(colors[ink], paper), ink).toBeGreaterThanOrEqual(4.5);
    for (const line of ["--tn-line", "--tn-dots", "--tn-rim"] as const) expect(contrast(colors[line], paper), line).toBeGreaterThanOrEqual(3);
  }
  // The words of the voice are written on the hill itself, whichever its facet.
  const { low: dark, high } = hillIn(look);
  for (const facet of shadesOf(dark, high)) expect(contrast(colors["--tn-quiet"], facet), facet).toBeGreaterThanOrEqual(4.5);
  // Down to the horizon, where dates that are near hang; the colour is the one of paper.css.
  const low = look.light === "day" ? "#8a3a1c" : "#ffe0b0";
  const airs = [...skyIn(look).matchAll(/#\w{6}/g)].map(([air]) => air);
  for (const air of airs) expect(contrast(low, air), air).toBeGreaterThanOrEqual(4.5);
  // Outlines are drawn on the sky.
  for (const air of airs) expect(contrast(colors["--tn-rim"], air), air).toBeGreaterThanOrEqual(3);
});

it("keeps its colours in both lights, but for what waits in the dark", () => {
  const spread = (color: string) => {
    const parts = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    return parts[1]! - parts[2]!; // how green rather than blue
  };
  for (const light of LIGHTS) expect(spread(groundTone(light)("#88b96c"))).toBeGreaterThan(10);
  expect(spread(bareGround("#88b96c"))).toBeLessThan(0);
});

it("draws lines that can be seen on the paper", () => expect(contrast(PENCIL, PAPER)).toBeGreaterThanOrEqual(3));
