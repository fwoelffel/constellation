import { describe, expect, it } from "vitest";
import { constellationOf, emptyGalaxy, GALAXY_NAME_MAX, putGalaxy, skyOf } from "./galaxy";
import { addGoal, type Goal, type Sky } from "./goal";

const goal = (id: string, parentIds: string[] = [], galaxyIds?: string[]): Goal => ({
  id, title: id, due: null, done: false, parentIds, galaxyIds,
});
// a -> b -> c -> d, and e alone; only a and e are in g
const sky: Sky = [goal("a", [], ["g"]), goal("b", ["a"]), goal("c", ["b"]), goal("d", ["c"]), goal("e", [], ["g", "h"])];

describe("galaxy names", () => {
  const galaxies = [{ id: "1", name: "Été" }];
  it("adds and renames with a trimmed name", () => {
    expect(putGalaxy(galaxies, "2", " Work ")).toEqual({ ok: true, value: [...galaxies, { id: "2", name: "Work" }] });
    expect(putGalaxy(galaxies, "1", "ÉTÉ")).toEqual({ ok: true, value: [{ id: "1", name: "ÉTÉ" }] });
  });
  it.each([[" ", "GALAXY_NAME_EMPTY"], ["x".repeat(GALAXY_NAME_MAX + 1), "GALAXY_NAME_TOO_LONG"], ["été", "GALAXY_NAME_TAKEN"]])(
    "refuses %j", (name, error) => expect(putGalaxy(galaxies, "2", name)).toEqual({ ok: false, error }));
});

describe("what a galaxy holds", () => {
  it("finds a constellation both ways", () => {
    expect([...constellationOf(sky, "c")].sort().join("")).toBe("abcd");
    expect([...constellationOf(sky, "e")]).toEqual(["e"]);
  });

  it("keeps the other galaxies when one is emptied", () => {
    expect(emptyGalaxy(sky, "g").map((g) => g.galaxyIds)).toEqual([undefined, undefined, undefined, undefined, ["h"]]);
  });

  it("is a sky with all that helps its goals, and no link that leaves it", () => {
    const shared = goal("s", ["x", "a"], ["g"]);
    const all: Sky = [goal("x", [], ["h"]), ...sky, shared];
    expect(skyOf(all, "g").map(({ id, parentIds }) => [id, parentIds])).toEqual([
      ["a", []], ["b", ["a"]], ["c", ["b"]], ["d", ["c"]], ["e", []], ["s", ["a"]],
    ]);
    expect(skyOf(all, "g")[0]).toBe(all[1]); // nothing to cut: the same goal
    expect(skyOf(all, "none")).toEqual([]);
  });

  it("gives a sub-goal the galaxies of its parent", () => {
    const add = (parentId: string) => {
      const result = addGoal(sky, { id: "n", title: "n", due: null, parentId });
      return result.ok && result.value.at(-1)!.galaxyIds;
    };
    expect(add("e")).toEqual(["g", "h"]);
    expect(add("d")).toBeUndefined();
  });
});
