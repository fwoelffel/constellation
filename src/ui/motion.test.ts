import { expect, it } from "vitest";
import type { Goal } from "@/domain/goal";
import { atRest, moved, STEP_MS } from "./motion";

const goal = (id: string, done: boolean, parentIds: string[] = []): Goal => ({
  id, title: id, due: null, done, parentIds, x: 0, y: 0,
});
const pair = (leaf: boolean, parent: boolean) => [goal("p", parent), goal("a", leaf, ["p"])];
const object = <T>(map: ReadonlyMap<string, T>) => Object.fromEntries(map);

it("carries the light up, one step per link, and waits for the longest way", () => {
  const sky = (done: boolean) => [
    goal("top", done), goal("middle", done, ["top"]), goal("leaf", done, ["middle", "top"]), goal("aside", false, ["top"]),
  ];
  const motion = moved(atRest(sky(false)), sky(true));
  expect(object(motion.arrivals)).toEqual({ leaf: 0, middle: STEP_MS, top: 2 * STEP_MS, aside: 0 });
  expect(object(motion.turns)).toEqual({ leaf: { time: 0 }, middle: { time: STEP_MS }, top: { time: 2 * STEP_MS } });
  expect(motion.feeds.size).toBe(0);
});

it("feeds a parent that stays dark, once per check, and starves it one step after an uncheck", () => {
  const lit = moved(atRest(pair(false, false)), pair(true, false));
  expect(object(lit.feeds)).toEqual({ p: { count: 1, time: STEP_MS } });
  const out = moved(lit, pair(false, false));
  expect(out.arrivals.get("p")).toBe(STEP_MS);
  expect(object(out.turns)).toEqual({ a: { time: 0 } });
  expect(out.feeds).toEqual(lit.feeds);
  expect(moved(out, pair(true, false)).feeds.get("p")!.count).toBe(2);
});

it("turns a star that fails without feeding its parent, and forgets it once tried again", () => {
  const failing = moved(atRest(pair(false, false)), [goal("p", false), { ...goal("a", false, ["p"]), failed: true }]);
  expect(object(failing.turns)).toEqual({ a: { time: 0 } });
  expect(failing.arrivals.get("p")).toBe(STEP_MS);
  expect(failing.feeds.size).toBe(0);
  expect(moved(failing, pair(false, false)).turns.size).toBe(0);
});

it("does not move what is already on its way when something else changes", () => {
  const lit = moved(atRest(pair(false, false)), pair(true, true));
  expect(moved(lit, pair(false, true)).turns.get("p")).toEqual({ time: STEP_MS });
});

it("moves nothing for goals that arrive already lit", () => {
  const motion = moved(atRest([]), pair(true, true));
  expect(motion.turns.size + motion.feeds.size).toBe(0);
  expect([...motion.fresh]).toEqual(["p", "a", "p a"]);
  expect(motion.feast).toBeNull();
});

it("makes a link wait for its star only when both are new", () => {
  const added = moved(atRest([goal("p", false), goal("b", false)]), [goal("p", false), goal("b", false, ["p"]), goal("a", false, ["p"])]);
  expect([...added.fresh]).toEqual(["p b", "a", "p a"]);
  expect([...added.born]).toEqual(["p a"]);
  // Taken off, then put back: its star has been there for long.
  const off = moved(added, [goal("p", false), goal("b", false, ["p"]), goal("a", false)]);
  expect(moved(off, [goal("p", false), goal("b", false, ["p"]), goal("a", false, ["p"])]).born.size).toBe(0);
});

// left <- top -> right -> far, and another constellation that is not done
const figure = (far: boolean) => [
  goal("top", true), goal("left", true, ["top"]), goal("right", true, ["top"]), goal("far", far, ["right"]),
  goal("other", false), goal("aside", true, ["other"]),
];

it("goes through a whole constellation when its last goal is done, from that goal and its parents", () => {
  const { feast } = moved(atRest(figure(false)), figure(true));
  const { reaches, step, chord, end } = feast!;
  expect([...reaches.keys()].sort()).toEqual(["far", "left", "right", "top"]);
  expect(reaches.get("right")).toBe(reaches.get("far"));
  expect(reaches.get("top")).toBe(reaches.get("right")! + step);
  expect(reaches.get("left")).toBe(reaches.get("right")! + 2 * step);
  expect(chord).toBeGreaterThan(reaches.get("left")!);
  expect(end).toBeGreaterThan(chord);
});

it("starts the feast once the light has climbed to the top, and is never long", () => {
  const chain = (done: boolean) => Array.from({ length: 40 }, (_, i) => goal(`${i}`, done || i < 39, i > 0 ? [`${i - 1}`] : []));
  expect(moved(atRest(chain(false)), chain(true)).feast!.end).toBeLessThan(3500);
  const lit = moved(atRest(pair(false, false)), pair(true, true));
  expect(lit.feast!.start).toBeGreaterThan(lit.turns.get("p")!.time);
});

it("keeps the feast through other changes, and forgets it when there is something left to do", () => {
  const lit = moved(atRest(figure(false)), figure(true));
  expect(moved(lit, [...figure(true), goal("new", false)]).feast).toBe(lit.feast);
  expect(moved(lit, [...figure(true), goal("new", false, ["left"])]).feast).toBeNull();
  expect(moved(lit, figure(false)).feast).toBeNull();
  expect(moved(atRest([goal("alone", false)]), [goal("alone", true)]).feast).toBeNull();
});

it("names a feast once and for all, whatever is renamed or linked later", () => {
  const lit = moved(atRest([...pair(false, true), goal("x", true)]), [...pair(true, true), goal("x", true)]);
  expect(lit.feast!.main.title).toBe("p");
  const under = [goal("p", true, ["x"]), goal("a", true, ["p"]), goal("x", true)];
  const renamed = under.map((g) => ({ ...g, title: "other" }));
  expect(moved(moved(lit, under), renamed).feast).toBe(lit.feast);
});

it("does not celebrate an undo", () => {
  const before = pair(true, true);
  expect(moved(moved(atRest(before), pair(false, false)), before).feast).toBeNull();
});

it("remembers a deleted goal and what it was linked to, until it comes back", () => {
  const sky = [goal("p", false), goal("a", true, ["p"]), goal("b", false, ["a"])];
  const cut = moved(atRest(sky), [goal("p", false), goal("b", false)]);
  expect(object(cut.gone)).toEqual({ a: { isDone: true, ties: ["p", "b"] } });
  expect([...moved(cut, [goal("p", false)]).gone.keys()]).toEqual(["a", "b"]);
  expect(moved(cut, sky).gone.size).toBe(0);
});
