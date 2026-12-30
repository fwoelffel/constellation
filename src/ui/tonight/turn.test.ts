import { describe, expect, it } from "vitest";
import type { Goal, Sky } from "@/domain/goal";
import { planSky } from "./layout";
import { aimOf, facing as restAt, held, paceOf, poleAfter, recounted, seenAt, settle, towards, turnOf, type Wheel } from "./turn";

const SIZE = { w: 1000, h: 800 };
const star = (id: string, parentIds: string[] = []): Goal => ({ id, title: id, due: null, done: false, parentIds, x: 0, y: 0 });
const family = (id: string, count = 1) => [star(id), ...Array.from({ length: count }, (_, i) => star(`${id}${i}`, [id]))];
/** Four constellations: `b` is wider than the view, and `x` and `y`, without links, share theirs. */
const sky: Sky = [...family("a"), ...family("b", 12), star("x"), star("y"), ...family("c")];
const plan = planSky(sky, SIZE, false);
const centreOf = (id: string, of = plan) => of.stops[of.stopOf.get(id)!]!.centre;
const NEW: Wheel = { at: 0, pole: null, sides: new Map() };
const facing = (id: string) => restAt(NEW, plan, centreOf(id));
const turnsOf = (wheel: Wheel) => [0, 1, 2, 3].map((hill) => turnOf(wheel, hill)).map((n) => (Math.abs(n) >= 1 ? null : n));

describe("the turning sky", () => {
  it("shows a constellation where the land has it, and no other", () => {
    for (const [hill, id] of ["a", "b", "x", "c"].entries()) {
      const wheel = facing(id);
      expect(turnsOf(wheel)).toEqual([0, 1, 2, 3].map((other) => (other === hill ? 0 : null)));
      const spot = { x: centreOf(id) + 30, y: 200 };
      expect(seenAt(plan, wheel, spot, hill)).toEqual({ x: SIZE.w / 2 + 30, y: 200 });
      expect(seenAt(plan, wheel, spot, (hill + 1) % 4)).toBeNull();
    }
  });

  it("crosses a wide constellation, and stars that share their view, without turning", () => {
    const wide = plan.stops[plan.stopOf.get("b")!]!;
    expect(aimOf(plan, wide.x0 + wide.w - SIZE.w / 2)).toMatchObject({ hill: 1, past: 0 });
    expect(turnsOf(towards(facing("x"), plan, centreOf("y"))(0.5))).toEqual([null, null, 0, null]);
  });

  it("takes one over your head while the next rises from the land, one step away however far it is", () => {
    const way = towards(facing("a"), plan, centreOf("c"));
    expect(turnsOf(way(0.5))).toEqual([-0.5, null, null, 0.5]);
    expect(turnsOf(way(1))).toEqual([null, null, null, 0]);
    expect(turnsOf(towards(facing("c"), plan, centreOf("a"))(0.5))).toEqual([-0.5, null, null, 0.5]); // the way back
    const heightAt = (id: string, hill: number, n: number) => seenAt(plan, way(n), { x: centreOf(id), y: 200 }, hill)?.y;
    expect(heightAt("a", 0, 0.1)).toBeLessThan(200);
    expect(heightAt("a", 0, 0.4)).toBeLessThan(0);
    expect(heightAt("c", 3, 0.6)).toBeGreaterThan(plan.horizon);
    expect(heightAt("c", 3, 1)).toBe(200);
  });

  it("turns around another pole each time, and keeps it until it rests", () => {
    for (const last of [1.05, 1.45, 1.8, 2.4])
      for (const luck of [0, 1]) expect(Math.abs(poleAfter(last, luck) - last)).toBeGreaterThan(0.2);
    const midway = towards(facing("a"), plan, centreOf("b"), 0.2)(0.4);
    expect(towards(midway, plan, centreOf("c"), 0.9)(0.5).pole).toBe(midway.pole);
  });

  it("goes on from where it is when another view is asked for on the way", () => {
    const midway = towards(facing("a"), plan, centreOf("b"))(0.4);
    expect(turnsOf(towards(midway, plan, centreOf("c"))(0))).toEqual(turnsOf(midway));
    expect(turnsOf(towards(midway, plan, centreOf("c"))(1))).toEqual([null, null, null, 0]);
    expect(turnsOf(towards(midway, plan, centreOf("a"))(1))).toEqual([0, null, null, null]);
  });

  it("keeps what is under the hand under it, wherever the sky was taken", () => {
    const from = centreOf("a");
    for (const x of [-300, 0, 300])
      for (const by of [-250, -40, 40, 250]) {
        const wheel = held(facing("a"), plan, { from, land: from, x }, from - by);
        const seen = seenAt(plan, wheel, { x: from + x, y: plan.horizon }, 0)!;
        expect(seen.x).toBeCloseTo(SIZE.w / 2 + x + by);
      }
  });

  it("crosses a wide constellation under the hand before it turns", () => {
    const wide = plan.stops[plan.stopOf.get("b")!]!;
    const [low, high] = [wide.x0 + SIZE.w / 2, wide.x0 + wide.w - SIZE.w / 2];
    const taken = restAt(NEW, plan, low);
    const pull = (cam: number) => held(taken, plan, { from: low, land: low, x: 0 }, cam);
    expect(turnsOf(pull(high))).toEqual([null, 0, null, null]);
    expect(pull(high).sides.get(1)!.cam).toBe(high);
    expect(turnOf(pull(high + 100), 1)).toBeLessThan(0);
    expect(turnOf(pull(high + 100), 2)).toBeCloseTo(1 + turnOf(pull(high + 100), 1));
    expect(turnOf(pull(low - 100), 0)).toBeCloseTo(turnOf(pull(low - 100), 1) - 1);
  });

  it("is taken on its way without a jump", () => {
    const midway = towards(facing("a"), plan, centreOf("b"), 0.2)(0.4);
    const from = aimOf(plan, centreOf("b")).cam;
    const taken = held(midway, plan, { from, land: from, x: 80 }, from);
    expect(turnsOf(taken)).toEqual(turnsOf(midway));
    expect(taken.pole).toBe(midway.pole);
    expect(taken.sides.get(1)!.cam).toBeCloseTo(midway.sides.get(1)!.cam);
  });

  it("shows one constellation at a time, whichever was left before", () => {
    const pull = (wheel: Wheel, id: string, by: number) => held(wheel, plan, { from: centreOf(id), land: 0, x: 0 }, centreOf(id) + by);
    const back = towards(facing("c"), plan, centreOf("a"));
    expect(turnsOf(towards(pull(back(1), "a", 100), plan, aimOf(plan, centreOf("b")).cam)(1))).toEqual([null, 0, null, null]);
    const [left, , before] = turnsOf(pull(towards(facing("a"), plan, centreOf("c"))(0.6), "c", -100));
    expect(left).not.toBeNull();
    expect(before).toBeNull(); // its place is taken by the one that has not left yet
  });

  it("rests on one of two constellations", () => {
    const { x0, w } = plan.stops[0]!;
    const between = (part: number) => x0 + w - SIZE.w / 2 + part * SIZE.w;
    expect(settle(plan, between(0.25))).toBeCloseTo(between(0));
    expect(settle(plan, between(0.75))).toBeCloseTo(between(1));
    expect(settle(plan, between(0.25), 1)).toBeCloseTo(between(1));
    expect(settle(plan, between(0.75), -1)).toBeCloseTo(between(0));
  });

  it("goes on at the speed of the hand, unless it had stopped or goes back", () => {
    const moments = [{ time: 0, land: 0, at: 0 }, { time: 50, land: 100, at: 0.1 }];
    expect(paceOf(moments, "land", 1100, 1000, 60)).toBe(2);
    expect(paceOf(moments, "at", 1.1, 1000, 60)).toBeCloseTo(2);
    expect(paceOf(moments, "land", 0, 1000, 60)).toBe(0);
    expect(paceOf(moments, "land", 100, 1000, 60)).toBe(0);
    expect(paceOf(moments, "land", 1100, 1000, 200)).toBe(0);
    expect(paceOf([], "land", 1100, 1000, 60)).toBe(0);
  });

  it("does not turn when a constellation is added before the one in front of you", () => {
    const next = planSky([...family("new"), ...sky], SIZE, false);
    const wheel = recounted(facing("c"), plan, next);
    expect(turnOf(towards(wheel, next, centreOf("c", next))(0.5), 4)).toBe(0);
  });

  it("never turns the whole sky, not even for its first star", () => {
    const [none, one] = [planSky([], SIZE, true), planSky([star("a")], SIZE, true)];
    const wheel = recounted(restAt(NEW, none, SIZE.w / 2), none, one);
    expect(turnOf(towards(wheel, one, SIZE.w / 2)(0.5), 0)).toBe(0);
  });

  it("holds without any star", () => {
    const empty = planSky([], SIZE, false);
    expect(settle(empty, 500)).toBe(500);
    expect(restAt(NEW, empty, 500).at).toBe(0);
    expect(held(NEW, empty, { from: 500, land: 500, x: 0 }, 600).at).toBe(0);
  });
});
