import { describe, expect, it } from "vitest";
import type { Goal, Sky } from "./goal";
import { record, type Entry } from "./journal";

const goal = (id: string, over: Partial<Goal> = {}): Goal => ({
  id, title: `Goal ${id}`, due: null, done: false, parentIds: [], x: 200, y: 200, ...over,
});
const time = (minutes: number) => new Date(Date.UTC(2027, 4, 4, 12, minutes)).toISOString();

/** The journal after each of these skies, given with the minute it was reached. */
const after = (first: Sky, ...steps: [number, Sky][]) =>
  steps.reduce(
    ({ journal, sky }, [minute, next]) => ({ journal: record(journal, sky, next, () => time(minute)), sky: next }),
    { journal: [] as readonly Entry[], sky: first },
  ).journal;

describe("record", () => {
  it("notes a new goal with all it starts with", () => {
    const born = goal("b", { due: "2027-06-01", parentIds: ["a"], galaxyIds: ["g"] });
    expect(after([goal("a")], [0, [goal("a"), born]])).toEqual([
      { at: time(0), id: "b", field: "title", to: "Goal b" },
      { at: time(0), id: "b", field: "due", to: "2027-06-01" },
      { at: time(0), id: "b", field: "parentIds", to: "a" },
      { at: time(0), id: "b", field: "galaxyIds", to: "g" },
    ]);
  });

  it("notes what changed, with the old value and the new one", () => {
    const before = goal("a", { due: "2027-06-01", failed: true, parentIds: ["p", "q"] });
    const next = goal("a", { title: "New", done: true, synced: true, parentIds: ["q", "r"] });
    const others = [goal("p"), goal("q"), goal("r")];
    expect(after([before, ...others], [0, [next, ...others]]).map(({ field, from, to }) => [field, from, to])).toEqual([
      ["title", "Goal a", "New"],
      ["due", "2027-06-01", undefined],
      ["done", undefined, true],
      ["failed", true, undefined],
      ["synced", undefined, true],
      ["parentIds", "p", undefined],
      ["parentIds", undefined, "r"],
    ]);
  });

  it("does not note a star that moves, nor the day already told by the time", () => {
    expect(after([goal("a", { done: true })], [0, [goal("a", { done: true, x: 5, y: 6, markedOn: "2027-05-04" })]])).toEqual([]);
  });

  it("forgets a change taken back within ten minutes, and only that one", () => {
    const [todo, done] = [[goal("a")], [goal("a", { done: true })]];
    expect(after(todo, [0, done], [9, todo])).toEqual([]);
    expect(after(todo, [0, done], [10, todo])).toHaveLength(2);
    expect(after(todo, [0, done], [60, todo], [65, done])).toEqual([{ at: time(0), id: "a", field: "done", to: true }]);
    expect(after(todo, [60, done], [0, todo])).toHaveLength(2); // a clock put back
    const renamed = [goal("a", { title: "New" })];
    expect(after(todo, [0, renamed], [1, [goal("a", { title: "New", done: true })]], [2, renamed])).toEqual([
      { at: time(0), id: "a", field: "title", from: "Goal a", to: "New" },
    ]);
  });

  it("keeps a change that goes back in several steps", () => {
    const named = (title: string) => [goal("a", { title })];
    expect(after(named("A"), [0, named("B")], [1, named("C")], [2, named("A")])).toHaveLength(3);
  });

  it("tells one link from another when one is taken back", () => {
    const linked = (...parentIds: string[]) => [goal("p"), goal("q"), goal("a", { parentIds })];
    expect(after(linked(), [0, linked("p")], [1, linked("p", "q")], [2, linked("q")])).toEqual([
      { at: time(1), id: "a", field: "parentIds", to: "q" },
    ]);
  });

  it("erases the history of a deleted goal, links to it included", () => {
    const sky = [goal("p"), goal("a", { parentIds: ["p"] })];
    expect(after([], [0, sky], [60, [goal("a")]])).toEqual([{ at: time(0), id: "a", field: "title", to: "Goal a" }]);
    expect(after([], [0, sky], [60, []])).toEqual([]);
  });
});
