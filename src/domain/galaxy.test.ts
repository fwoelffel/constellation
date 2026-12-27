import { describe, expect, it } from "vitest";
import {
  accomplishedGoals, constellationOf, emptyGalaxy, GALAXY_NAME_MAX, lineageOf, placeNewcomers, putGalaxy, scopeOf, setGalaxies, tidyView,
} from "./galaxy";
import { addGoal, type Goal, type Sky } from "./goal";
import { hasOverlap } from "./layout";

const goal = (id: string, parentIds: string[] = [], galaxyIds?: string[]): Goal => ({
  id, title: id, due: null, done: false, parentIds, galaxyIds, x: 300, y: 300,
});
// a -> b -> c -> d, and e alone; only a and e are in g
const sky: Sky = [goal("a", [], ["g"]), goal("b", ["a"]), goal("c", ["b"]), goal("d", ["c"]), goal("e", [], ["g", "h"])];
const ids = (goals: Sky) => goals.map((g) => g.id).join("");

describe("galaxy names", () => {
  const galaxies = [{ id: "1", name: "Été" }];
  it("adds and renames with a trimmed name", () => {
    expect(putGalaxy(galaxies, "2", " Work ")).toEqual({ ok: true, value: [...galaxies, { id: "2", name: "Work" }] });
    expect(putGalaxy(galaxies, "1", "ÉTÉ")).toEqual({ ok: true, value: [{ id: "1", name: "ÉTÉ" }] });
  });
  it.each([[" ", "GALAXY_NAME_EMPTY"], ["x".repeat(GALAXY_NAME_MAX + 1), "GALAXY_NAME_TOO_LONG"], ["été", "GALAXY_NAME_TAKEN"]])(
    "refuses %j", (name, error) => expect(putGalaxy(galaxies, "2", name)).toEqual({ ok: false, error }));
});

describe("scope", () => {
  it("shows the whole sky, or a galaxy and its direct neighbours only", () => {
    expect(ids(scopeOf(sky, null).shown)).toBe("abcde");
    const { shown, ghosts } = scopeOf(sky, "g");
    expect(ids(shown)).toBe("abe");
    expect([...ghosts]).toEqual(["b"]);
    expect(ids(scopeOf(setGalaxies(sky, new Set(["c"]), ["h"]), "h").shown)).toBe("bcde");
    expect(scopeOf(sky, "ghost").shown).toEqual([]);
  });

  it("finds a constellation both ways", () => {
    expect([...constellationOf(sky, "c")].sort().join("")).toBe("abcd");
    expect([...constellationOf(sky, "e")]).toEqual(["e"]);
  });

  it("finds the constellations that have nothing left to do, but not a star alone", () => {
    const done = (...which: string[]) => sky.map((g) => ({ ...g, done: which.includes(g.id) }));
    expect([...accomplishedGoals(done("a", "b", "c", "e"))]).toEqual([]);
    expect([...accomplishedGoals(done("a", "b", "c", "d", "e"))]).toEqual(["a", "b", "c", "d"]);
  });
  it("keeps the other galaxies when one is emptied", () => {
    expect(emptyGalaxy(sky, "g").map((g) => g.galaxyIds)).toEqual([undefined, undefined, undefined, undefined, ["h"]]);
  });

  it("gives a sub-goal the galaxies of its parent, unless told otherwise", () => {
    const add = (galaxyIds?: string[]) => {
      const result = addGoal(sky, { id: "n", title: "n", due: null, parentId: "e", galaxyIds });
      return result.ok && result.value.at(-1)!.galaxyIds;
    };
    expect(add()).toEqual(["g", "h"]);
    expect(add([])).toBeUndefined();
  });
});

describe("places", () => {
  it("lays out what is shown and leaves the rest", () => {
    const tidied = tidyView(sky, "g");
    expect(hasOverlap(scopeOf(tidied, "g").shown)).toBe(false);
    expect(tidied[3]).toEqual(sky[3]);
  });

  it("finds a free place for the stars a change reveals, without moving the others", () => {
    const before = tidyView(sky, "g");
    const after = placeNewcomers(before, setGalaxies(before, new Set(["b"]), ["g"]), "g");
    expect(ids(scopeOf(after, "g").shown)).toBe("abce");
    expect(hasOverlap(scopeOf(after, "g").shown)).toBe(false);
    expect(after[0]).toEqual(before[0]);
    expect([after[1]!.x, after[1]!.y]).toEqual([before[1]!.x, before[1]!.y]);
  });
});

it("finds what a goal serves and what serves it, not what is beside it", () => {
  const family = [goal("top"), goal("a", ["top"]), goal("beside", ["top"]), goal("b", ["a", "top"]), goal("c", ["b", "other"]), goal("other")];
  expect(Object.fromEntries(lineageOf(family, "a"))).toEqual({ a: 0, top: 1, b: 1, c: 2 });
  expect(Object.fromEntries(lineageOf(family, "other"))).toEqual({ other: 0, c: 1 });
});
