import { expect, it } from "vitest";
import { kindOf } from "@/ui/found";
import { LIGHTS, SEASONS } from "@/ui/season";
import { isSlow } from "./pace";
import { GROUNDS, groundsOf, nameOf, placeOf, sheetOf, shoreAt, urlOf } from "./pictures";

/** Every kind of thing a star can bring: the first star that draws it. */
const KINDS = [...new Set(["", "root"].flatMap((parent) => Array.from({ length: 400 }, (_, i) => kindOf({ id: `star-${i}`, title: "", due: null, done: true, parentIds: parent ? [parent] : [] }))))];

it("has a picture for all that a star can bring, in every season and light, and for what waits", () => {
  expect(KINDS).toHaveLength(21);
  for (const light of LIGHTS)
    for (const [sheet, names] of [[`waiting-${light}`, KINDS] as const, ...SEASONS.map((season) => [sheetOf(season, light), KINDS.map((kind) => nameOf(kind, season))] as const)]) {
      expect(urlOf(sheet), sheet).toBeTruthy();
      for (const name of names) {
        const place = placeOf(sheet, name);
        expect(place, `${name} on ${sheet}`).toBeDefined();
        const [x, y, w, h] = place!.box;
        expect(x + w <= place!.size[0] && y + h <= place!.size[1], `${name} on ${sheet}`).toBe(true);
      }
    }
});

it("has every ground, in every season and light", () => {
  for (const light of LIGHTS)
    for (let time = 0; time < 4; time += 0.25)
      for (const name of [...Object.keys(GROUNDS), ...(light === "night" ? Object.keys(GROUNDS).map((one) => `${one}-dark`) : [])]) {
        const all = groundsOf(name, { time, light });
        expect(all.every(({ url, share }) => !!url && share > 0 && share <= 1), `${name} at ${time}`).toBe(true);
        expect(all[0]!.share).toBe(1); // no hole while a season goes
      }
});

it("joins the end of the meadow and its start", () => {
  const { w } = GROUNDS.meadow;
  for (const u of [0, 7, 333, 1799]) expect(shoreAt(u + w)).toBeCloseTo(shoreAt(u));
  expect(shoreAt(-20)).toBeCloseTo(shoreAt(w - 20));
  for (let u = 0; u < w; u += 5) expect(Math.abs(shoreAt(u + 5) - shoreAt(u))).toBeLessThan(5);
});

it("spares a device that does not keep up, not one that is late once", () => {
  const frames = (ms: number) => Array.from({ length: 40 }, () => ms);
  expect(isSlow(frames(17))).toBe(false);
  expect(isSlow([...frames(17), 400, 300, 200])).toBe(false);
  expect(isSlow(frames(50))).toBe(true);
  expect(isSlow([400, 400])).toBe(false); // too few to tell
});
