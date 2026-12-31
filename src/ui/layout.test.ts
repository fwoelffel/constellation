import { afterEach, describe, expect, it, vi } from "vitest";
import type { Goal, IsoDate, Sky } from "@/domain/goal";
import { crest, heightOf, outOfView, placeNames, planSky, ridge, type Named } from "./layout";

const TODAY = "2027-05-15";
const DESKTOP = { w: 1440, h: 860 };
const PHONE = { w: 390, h: 844 };
const SIZES = [DESKTOP, PHONE, { w: 1024, h: 600 }, { w: 320, h: 568 }];

const star = (id: string, patch: Partial<Goal> = {}): Goal => ({
  id,
  title: `Star ${id}`,
  due: null,
  done: false,
  parentIds: [],
  ...patch,
});
const inDays = (days: number): IsoDate => new Date(Date.parse(TODAY) + days * 86_400_000).toISOString().slice(0, 10);

/** A main star for every ten, half of the others dated, some with a second parent in another constellation. */
const skyOf = (count: number): Sky =>
  Array.from({ length: count }, (_, i) => {
    const roots = Math.ceil(count / 10);
    const parentIds = i < roots ? [] : [...new Set([`s${Math.floor(i / 3)}`, ...(i % 7 === 0 ? [`s${i % roots}`] : [])])];
    return star(`s${i}`, { parentIds, due: i % 2 ? inDays(i * 9 - 60) : null });
  });

describe("height is time", () => {
  it.each(SIZES)("brings a dated star down as its day comes, in $w x $h", (size) => {
    const goal = star("a", { due: inDays(400) });
    for (const whole of [false, true]) {
      const plan = planSky([goal], size, whole);
      const heights = [35, 100, 300, 371, 385, 399, 400, 401].map((day) => heightOf(plan, goal, day, TODAY));
      expect(heights).toEqual([...new Set(heights)].toSorted((a, b) => a - b));
    }
  });

  it.each(SIZES)("puts today on the shore, in $w x $h", (size) => {
    const goal = star("a", { due: TODAY });
    const plan = planSky([goal, star("b")], size, false);
    const shore = plan.horizon - ridge(plan.xs.get("a")!, plan.scale);
    const foot = heightOf(plan, goal, 0, TODAY) + plan.radii.get("a")!;
    expect(shore - foot).toBeCloseTo(2);
    const late = heightOf(plan, { ...goal, due: "2020-01-01" }, 0, TODAY);
    expect([late > shore - plan.radii.get("a")!, late < shore]).toEqual([true, true]); // sunk, but still seen
  });

  it.each(SIZES)("keeps a late star above the hill, in $w x $h", (size) => {
    const goal = star("a", { due: inDays(-700) });
    for (const whole of [false, true]) {
      const plan = planSky([goal], size, whole);
      const x = plan.xs.get("a")! - plan.stops[0]!.centre + size.w / 2;
      expect(heightOf(plan, goal, 0, TODAY) + plan.radii.get("a")!).toBeLessThan(crest(size, x));
    }
  });
});

describe("every star has a place", () => {
  const shared = [
    star("a"),
    star("b"),
    star("c", { parentIds: ["a", "b"] }),
    star("d", { parentIds: ["b", "a"] }),
    star("e", { parentIds: ["c", "d"] }),
  ];
  it.each<[string, Sky]>([
    ["an empty sky", []],
    ["one star", [star("a")]],
    ["parents shared in a ring", shared],
    ["60 stars", skyOf(60)],
    ["120 stars", skyOf(120)],
  ])("with %s", (_, sky) => {
    for (const size of SIZES)
      for (const whole of [false, true]) {
        const plan = planSky(sky, size, whole);
        expect(plan.stops.flatMap(({ goals }) => goals.map(({ id }) => id)).toSorted()).toEqual(
          sky.map(({ id }) => id).toSorted(),
        );
        for (const { goal, x } of [...sky.map((goal) => ({ goal, x: plan.xs.get(goal.id)! })), ...plan.guests]) {
          const y = heightOf(plan, goal, 0, TODAY);
          expect(x > 0 && x < plan.width && y > 0 && y < size.h, `${goal.id} at ${x}, ${y}`).toBe(true);
        }
      }
  });

  it("puts the stars without links after the constellations, on a phone", () => {
    const sky = [star("alone"), star("a"), star("kid", { parentIds: ["a"] })];
    const order = (size: typeof PHONE) => planSky(sky, size, false).stops.map(({ root }) => root.id);
    expect(order(PHONE).at(-1)).toBe("alone");
    expect(order(PHONE).toSorted()).toEqual(order(DESKTOP).toSorted());
  });

  it("shows a shared star again in its other constellation", () => {
    const plan = planSky(shared, DESKTOP, false);
    expect(plan.guests.map(({ goal, stop }) => [goal.id, stop])).toEqual([
      ["c", 1],
      ["d", 0],
      ["e", 1],
    ]);
  });

  it("counts the stars out of a view too narrow for them, the nearest first", () => {
    const sky = [star("a"), ...Array.from({ length: 12 }, (_, i) => star(`k${i}`, { parentIds: ["a"] }))];
    const plan = planSky(sky, PHONE, false);
    const [left, right] = outOfView(plan, plan.stops[0]!.centre);
    expect([left.map(({ id }) => id), right.map(({ id }) => id)]).toEqual([
      ["k3", "k2", "k1", "k0"],
      ["k9", "k10", "k11"],
    ]);
    expect(outOfView(planSky(sky.slice(0, 2), PHONE, false), PHONE.w / 2)).toEqual([[], []]);
  });
});

describe("names", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["words", "word ".repeat(40).trim()],
    ["one endless word", "w".repeat(200)],
  ])("cuts a title of 200 characters in %s into lines that fit", (_, title) => {
    // Every letter as wide as the others: there is no canvas to measure them here.
    const pen = { measureText: (text: string) => ({ width: text.length * 7 }) };
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen }) });
    const goal = star("a", { title });
    for (const size of [DESKTOP, PHONE]) {
      const plan = planSky([goal], size, false);
      const item: Named = {
        key: "a",
        goal,
        x: plan.xs.get("a")!,
        y: heightOf(plan, goal, 0, TODAY),
        stop: 0,
        note: "",
        isNamed: true,
      };
      const { lines, w, dx, dy } = placeNames(plan, [item], []).get("a")!;
      expect(w).toBeLessThanOrEqual(200);
      expect([dx, dy].every(Number.isFinite)).toBe(true);
      if (size === PHONE) expect(lines).toHaveLength(2);
      else expect(lines.join("").replaceAll(" ", "")).toBe(title.replaceAll(" ", ""));
    }
  });
});
