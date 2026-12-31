import { expect, it } from "vitest";
import { shadesOf } from "./facets";
import { bareGround, groundTone, hillIn, interfaceIn, lightAt, LIGHTS, skyIn, type Look } from "./palette";

it.each([
  [0, 7, "night"], // winter
  [0, 8, "day"],
  [0, 16, "day"],
  [0, 17, "night"],
  [2, 6, "day"], // summer
  [2, 20, "day"],
  [2, 21, "night"],
  [2, 0, "night"],
] as const)("when the year is at %d, at %d o'clock, it is %s", (time, hour, light) => expect(lightAt(hour, time)).toBe(light));

const luminance = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].toSorted((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};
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
  // Down to the horizon, where dates that are near hang; the colour is the one of style.css.
  const low = look.light === "day" ? "#8a3a1c" : "#ffe0b0";
  const airs = [...skyIn(look).matchAll(/#\w{6}/g)].map(([air]) => air);
  for (const air of airs) expect(contrast(low, air), air).toBeGreaterThanOrEqual(4.5);
  // Outlines are drawn on the sky.
  for (const air of airs) expect(contrast(colors["--tn-rim"], air), air).toBeGreaterThanOrEqual(3);
});

it("gives its colours to what is lit only, in both lights", () => {
  const spread = (color: string) => {
    const parts = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    return parts[1]! - parts[2]!; // how green rather than blue
  };
  for (const light of LIGHTS) {
    expect(spread(groundTone(light)("#88b96c"))).toBeGreaterThan(10);
    expect(spread(bareGround(light)("#88b96c"))).toBeLessThan(0);
  }
});
