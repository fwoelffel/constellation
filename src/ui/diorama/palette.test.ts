import { expect, it } from "vitest";
import type { IsoDate } from "@/domain/goal";
import { contrast } from "@/ui/contrast.fixture";
import { LIGHTS, type Look } from "@/ui/season";
import { hillIn, interfaceIn, skyIn } from "./palette";
import { isRainy } from "./Weather";

const looks: Look[] = LIGHTS.flatMap((light) => Array.from({ length: 20 }, (_, i) => ({ time: i / 5, light })));
const days = Array.from({ length: 28 }, (_, i) => `2027-05-${String(i + 1).padStart(2, "0")}` as IsoDate);
const airsOn = (look: Look, day: IsoDate) => [...skyIn(look, day).matchAll(/#\w{6}/g)].map(([air]) => air);
const [dry, wet] = [false, true].map((rains) => days.find((day) => isRainy(day, { time: 1, light: "day" }) === rains)!) as [IsoDate, IsoDate];

it.each(looks)("keeps the interface readable by $light when the year is at $time", (look) => {
  const colors = interfaceIn(look);
  for (const paper of [colors["--tn-deep"], colors["--tn-panel"], colors["--tn-well"], hillIn(look)]) {
    for (const ink of ["--tn-quiet", "--tn-soft", "--tn-act"] as const) expect(contrast(colors[ink]!, paper!), ink).toBeGreaterThanOrEqual(4.5);
    for (const line of ["--tn-line", "--tn-dots", "--tn-rim"] as const) expect(contrast(colors[line]!, paper!), line).toBeGreaterThanOrEqual(3);
  }
  // Names and dates are written on the sky, in the colours of diorama.css. Those that are near hang low, where a shower is paler.
  const [text, low] = look.light === "day" ? ["#264039", "#7a2f14"] : ["#e9ecd9", "#ffe6bd"];
  for (const day of [dry, wet]) {
    const airs = airsOn(look, day);
    expect(airs).toHaveLength(5);
    for (const air of airs) expect(contrast(text!, air), air).toBeGreaterThanOrEqual(4.5);
    for (const air of day === wet ? airs.slice(2) : airs) expect(contrast(low!, air), air).toBeGreaterThanOrEqual(4.5);
    for (const air of airs) expect(contrast(colors["--tn-rim"]!, air), air).toBeGreaterThanOrEqual(3);
  }
});

it("rains on some days, never in winter", () => {
  const wetDays = (time: number) => days.filter((day) => isRainy(day, { time, light: "day" })).length;
  expect(wetDays(1)).toBeGreaterThan(0);
  expect(wetDays(1)).toBeLessThan(12);
  expect(wetDays(0)).toBe(0);
});
