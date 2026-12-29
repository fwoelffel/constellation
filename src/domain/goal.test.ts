import { describe, expect, it } from "vitest";
import {
  addGoal, agendaOf, checkPlanned, daysUntil, DUE_SOON_DAYS, dueStatusOf, editGoal, isLeaf, linkGoals,
  plannedAhead, progressOf, removeGoal, setDone, setDoneOn, setFailed, setSynced, TITLE_MAX, unlinkGoals,
  type Goal, type Result, type Sky,
} from "./goal";

const TODAY = "2027-01-10";

function unwrap(result: Result<Sky>): Sky {
  if (!result.ok) throw new Error(`unexpected ${result.error}`);
  return result.value;
}
const add = (sky: Sky, id: string, parentId: string | null = null, due: string | null = null): Sky =>
  unwrap(addGoal(sky, { id, title: `Goal ${id}`, due, parentId }));
const find = (sky: Sky, id: string) => sky.find((g) => g.id === id)!;
const done = (sky: Sky, id: string) => unwrap(setDone(sky, id, true, TODAY));
const snapshot = (sky: Sky) => JSON.stringify(sky);

// health -> (run -> (shoes, plan), sleep); plan also belongs to work
function graph(): Sky {
  let sky = add(add([], "health"), "work");
  sky = add(add(sky, "run", "health"), "sleep", "health");
  sky = add(add(sky, "shoes", "run"), "plan", "run");
  return unwrap(linkGoals(sky, "work", "plan", TODAY));
}

describe("addGoal", () => {
  it("creates a main star with a trimmed title, not done, at a finite position", () => {
    const sky = unwrap(addGoal([], { id: "a", title: "  Learn Breton \n", due: null, parentId: null }));
    expect(sky).toHaveLength(1);
    expect(sky[0]).toMatchObject({ id: "a", title: "Learn Breton", due: null, done: false, parentIds: [] });
    expect(Number.isFinite(sky[0]!.x) && sky[0]!.x > 0).toBe(true);
    expect(Number.isFinite(sky[0]!.y) && sky[0]!.y > 0).toBe(true);
  });

  it("creates a sub-goal and keeps creation order without moving existing stars", () => {
    const first = add([], "a", null, "2027-09-30");
    const second = add(first, "b", "a");
    expect(second.map((g) => g.id)).toEqual(["a", "b"]);
    expect(find(second, "b").parentIds).toEqual(["a"]);
    expect(second[0]).toEqual(first[0]);
    expect(first).toHaveLength(1);
  });

  it.each(["", "   ", "\t\n"])("refuses the blank title %j", (title) => {
    expect(addGoal([], { id: "a", title, due: null, parentId: null })).toEqual({ ok: false, error: "TITLE_EMPTY" });
  });

  it("limits the title to 60 visible characters after trimming", () => {
    expect(TITLE_MAX).toBe(60);
    const at = (title: string) => addGoal([], { id: "a", title, due: null, parentId: null });
    expect(at(`  ${"é".repeat(60)}  `).ok).toBe(true);
    expect(at("\u{1F31F}".repeat(60)).ok).toBe(true);
    expect(at("z".repeat(61))).toEqual({ ok: false, error: "TITLE_TOO_LONG" });
    expect(at("\u{1F31F}".repeat(61))).toEqual({ ok: false, error: "TITLE_TOO_LONG" });
  });

  it.each(["2027-02-30", "2027-13-01", "2027-00-10", "31/12/2027", "2027-1-5", "soon", ""])(
    "refuses the due date %j", (due) => {
      expect(addGoal([], { id: "a", title: "T", due, parentId: null })).toEqual({ ok: false, error: "DUE_INVALID" });
    });

  it.each(["2028-02-29", "2019-06-01"])("accepts the existing day %s, even in the past", (due) => {
    expect(addGoal([], { id: "a", title: "T", due, parentId: null }).ok).toBe(true);
  });

  it("refuses an unknown parent", () => {
    expect(addGoal(add([], "a"), { id: "b", title: "T", due: null, parentId: "ghost" }))
      .toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
  });
});

describe("editGoal", () => {
  it("changes the title, sets and removes the due date without touching the rest", () => {
    const sky = add(add([], "a", null, "2027-04-01"), "b");
    const renamed = unwrap(editGoal(sky, "a", { title: "  New name " }));
    expect(find(renamed, "a")).toEqual({ ...find(sky, "a"), title: "New name" });
    const moved = unwrap(editGoal(renamed, "a", { due: "2027-08-15" }));
    expect(find(moved, "a").due).toBe("2027-08-15");
    expect(find(unwrap(editGoal(moved, "a", { due: null })), "a").due).toBeNull();
    expect(find(moved, "b")).toEqual(find(sky, "b"));
    expect(find(sky, "a").title).toBe("Goal a");
  });

  it("refuses invalid values and unknown goals", () => {
    const sky = add([], "a");
    expect(editGoal(sky, "a", { title: "  " })).toEqual({ ok: false, error: "TITLE_EMPTY" });
    expect(editGoal(sky, "a", { title: "k".repeat(61) })).toEqual({ ok: false, error: "TITLE_TOO_LONG" });
    expect(editGoal(sky, "a", { due: "2027-04-31" })).toEqual({ ok: false, error: "DUE_INVALID" });
    expect(editGoal(sky, "ghost", { title: "x" })).toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
  });
});

describe("links", () => {
  it("adds a parent to a goal that already has one, without mutating the input", () => {
    const sky = add(add(add([], "a"), "b"), "c", "a");
    const before = snapshot(sky);
    const linked = unwrap(linkGoals(sky, "b", "c", TODAY));
    expect([...find(linked, "c").parentIds].sort()).toEqual(["a", "b"]);
    expect(snapshot(sky)).toBe(before);
  });

  it.each([
    ["ghost", "run", "GOAL_NOT_FOUND"],
    ["run", "ghost", "GOAL_NOT_FOUND"],
    ["ghost", "ghost", "GOAL_NOT_FOUND"],
    ["run", "run", "LINK_SELF"],
    ["health", "run", "LINK_EXISTS"],
    ["run", "health", "LINK_CYCLE"],
    ["plan", "health", "LINK_CYCLE"],
    ["shoes", "health", "LINK_CYCLE"],
    ["plan", "work", "LINK_CYCLE"],
  ])("refuses linking %s over %s with %s", (parent, child, error) => {
    expect(linkGoals(graph(), parent, child, TODAY)).toEqual({ ok: false, error });
  });

  it("removes one link only and keeps both stars", () => {
    const sky = graph();
    const cut = unwrap(unlinkGoals(sky, "run", "plan", TODAY));
    expect(cut).toHaveLength(sky.length);
    expect(find(cut, "plan").parentIds).toEqual(["work"]);
    expect(find(unwrap(unlinkGoals(cut, "work", "plan", TODAY)), "plan").parentIds).toEqual([]);
  });

  it("refuses to remove a link that does not exist", () => {
    expect(unlinkGoals(graph(), "health", "work", TODAY)).toEqual({ ok: false, error: "LINK_NOT_FOUND" });
  });
});

describe("done state and progress", () => {
  const states = (sky: Sky) => Object.fromEntries(sky.map((g) => [g.id, g.done]));
  const off = (sky: Sky, id: string) => unwrap(setDone(sky, id, false, TODAY));

  it("toggles a leaf", () => {
    const lit = done(add([], "a"), "a");
    expect(find(lit, "a").done).toBe(true);
    expect(find(off(lit, "a"), "a").done).toBe(false);
  });

  it("toggles a parent without touching its sub-goals", () => {
    const sky = done(graph(), "shoes");
    const lit = done(sky, "run");
    expect(states(lit)).toEqual({ ...states(sky), run: true });
    expect(states(off(lit, "run"))).toEqual(states(sky));
  });

  it("refuses to toggle an unknown goal", () => {
    expect(setDone(graph(), "ghost", true, TODAY)).toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
  });

  it("tells leaves from parents", () => {
    expect(isLeaf(graph(), "shoes")).toBe(true);
    expect(isLeaf(graph(), "run")).toBe(false);
  });

  it("checks each parent whose direct sub-goals are all done, level after level", () => {
    // plan has two parents: work is complete with it, run still misses shoes
    let sky = done(graph(), "plan");
    expect(states(sky)).toMatchObject({ plan: true, work: true, run: false, health: false });
    sky = done(sky, "shoes");
    expect(states(sky)).toMatchObject({ run: true, sleep: false, health: false });
    const before = snapshot(sky);
    expect(states(done(sky, "sleep"))).toMatchObject({ sleep: true, health: true });
    expect(snapshot(sky)).toBe(before);
  });

  it("climbs several levels at once, from a checked parent too", () => {
    const chain = add(add(add(add([], "top"), "mid", "top"), "low", "mid"), "leaf", "low");
    expect(states(done(chain, "leaf"))).toEqual({ top: true, mid: true, low: true, leaf: true });
    expect(states(done(chain, "low"))).toEqual({ top: true, mid: true, low: true, leaf: false });
  });

  it("keeps an unchecked parent unchecked until a sub-goal is unchecked then checked again", () => {
    let sky = off(done(done(graph(), "shoes"), "plan"), "run");
    expect(states(sky)).toMatchObject({ run: false, shoes: true, plan: true });
    sky = done(sky, "sleep");
    expect(states(sky)).toMatchObject({ run: false, health: false });
    sky = off(sky, "shoes");
    expect(states(sky).run).toBe(false);
    expect(states(done(sky, "shoes"))).toMatchObject({ run: true, health: true });
  });

  it("leaves the parents done when a sub-goal is unchecked", () => {
    const sky = done(done(done(graph(), "shoes"), "plan"), "sleep");
    expect(states(sky)).toMatchObject({ run: true, work: true, health: true });
    expect(states(off(sky, "plan"))).toEqual({ ...states(sky), plan: false });
  });

  it.each(["addGoal", "linkGoals"])("keeps a done goal done when it gets a sub-goal through %s", (via) => {
    const sky = done(add(add([], "a"), "b"), "a");
    const grown = via === "addGoal" ? add(sky, "c", "a") : unwrap(linkGoals(sky, "a", "b", TODAY));
    expect(find(grown, "a").done).toBe(true);
    const back = unwrap(unlinkGoals(grown, "a", via === "addGoal" ? "c" : "b", TODAY));
    expect(isLeaf(back, "a")).toBe(true);
    expect(find(back, "a").done).toBe(true);
  });

  it("never checks or unchecks anything when linking, unlinking or removing", () => {
    // p has one done and one unfinished sub-goal; "extra" is done and has no parent
    let sky = add(add(add(add([], "p"), "x", "p"), "y", "p"), "extra");
    sky = done(done(sky, "x"), "extra");
    for (const next of [
      unwrap(unlinkGoals(sky, "p", "y", TODAY)),
      unwrap(removeGoal(sky, "y", TODAY)),
      unwrap(linkGoals(add(sky, "q"), "q", "extra", TODAY)),
    ]) {
      expect(next.filter((g) => g.done).map((g) => g.id)).toEqual(["x", "extra"]);
    }
  });

  it("counts direct sub-goals only, and none for a leaf", () => {
    const sky = done(done(graph(), "plan"), "sleep");
    expect(progressOf(sky, "shoes")).toEqual({ done: 0, failed: 0, total: 0 });
    expect(progressOf(sky, "sleep")).toEqual({ done: 0, failed: 0, total: 0 });
    expect(progressOf(sky, "health")).toEqual({ done: 1, failed: 0, total: 2 });
    expect(progressOf(sky, "run")).toEqual({ done: 1, failed: 0, total: 2 });
    expect(progressOf(sky, "work")).toEqual({ done: 1, failed: 0, total: 1 });
    // a done parent keeps its real progress
    expect(progressOf(done(sky, "health"), "health")).toEqual({ done: 1, failed: 0, total: 2 });
  });
});

describe("removeGoal", () => {
  it("removes the star and its links only, without linking children to grandparents", () => {
    const sky = done(graph(), "shoes");
    const before = snapshot(sky);
    const rest = unwrap(removeGoal(sky, "run", TODAY));
    expect(rest.map((g) => g.id)).toEqual(["health", "work", "sleep", "shoes", "plan"]);
    expect(find(rest, "shoes").parentIds).toEqual([]);
    expect(find(rest, "shoes").done).toBe(true);
    expect(find(rest, "plan").parentIds).toEqual(["work"]);
    expect(progressOf(rest, "health")).toEqual({ done: 0, failed: 0, total: 1 });
    expect(snapshot(sky)).toBe(before);
  });

  it("refuses an unknown goal", () => {
    expect(removeGoal(graph(), "ghost", TODAY)).toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
  });
});

describe("due dates", () => {
  const today = "2027-03-10";

  it.each([
    ["2027-03-10", 0], ["2027-03-11", 1], ["2027-03-09", -1],
    ["2027-04-09", 30], ["2028-03-10", 366],
  ])("counts calendar days up to %s", (due, days) => {
    expect(daysUntil(due, today)).toBe(days);
  });

  it.each([
    ["2027-03-09", "overdue"], ["2026-01-01", "overdue"], ["2027-03-10", "soon"],
    ["2027-04-09", "soon"], ["2027-04-10", "none"], [null, "none"],
  ])("gives due %s the status %s", (due, status) => {
    expect(DUE_SOON_DAYS).toBe(30);
    expect(dueStatusOf(add([], "a", null, due), "a", today)).toBe(status);
  });

  it("never highlights an achieved goal, leaf or parent", () => {
    let sky = add(add([], "p", null, "2027-03-01"), "c", "p", "2027-03-15");
    expect(dueStatusOf(sky, "p", today)).toBe("overdue");
    sky = done(sky, "c");
    expect(dueStatusOf(sky, "p", today)).toBe("none");
    expect(dueStatusOf(sky, "c", today)).toBe("none");
  });

  it("follows the own check of a parent, not its progress", () => {
    const sky = add(add([], "p", null, "2027-03-20"), "c", "p");
    expect(dueStatusOf(done(sky, "p"), "p", today)).toBe("none");
    const unchecked = unwrap(setDone(done(sky, "c"), "p", false, TODAY));
    expect(dueStatusOf(unchecked, "p", today)).toBe("soon");
  });
});

it("does not check a goal again above a parent that is already done", () => {
  const at = (id: string, done: boolean, parentIds: string[]): Goal => ({ id, title: id, due: null, done, parentIds, x: 100, y: 100 });
  // "top" was unchecked by hand, "middle" stayed done when "leaf" was unchecked.
  const result = setDone([at("top", false, []), at("middle", true, ["top"]), at("leaf", false, ["middle"])], "leaf", true, TODAY);
  expect(result.ok && result.value.map((g) => g.done)).toEqual([false, true, true]);
});

describe("synced goals", () => {
  const sync = (sky: Sky, id: string, synced = true) => unwrap(setSynced(sky, id, synced, TODAY));
  const undone = (sky: Sky, id: string) => unwrap(setDone(sky, id, false, TODAY));
  const lit = (sky: Sky) => sky.filter((g) => g.done).map((g) => g.id).join(" ");

  it("checks and unchecks everything below, through synced goals", () => {
    const sky = sync(sync(graph(), "health"), "run");
    const all = done(sky, "health");
    expect(lit(all)).toBe("health work run sleep shoes plan"); // work: plan was its only sub-goal
    expect(lit(undone(all, "health"))).toBe("work");
  });

  it("stops at a free sub-goal, which changes alone", () => {
    const all = done(sync(graph(), "health"), "health");
    expect(lit(all)).toBe("health run sleep");
    expect(lit(undone(done(all, "shoes"), "health"))).toBe("shoes");
  });

  it("goes out with its first unchecked sub-goal, and so do the synced goals above", () => {
    const sky = done(sync(sync(sync(graph(), "health"), "run"), "work"), "health");
    expect(lit(undone(sky, "plan"))).toBe("sleep shoes");
    expect(lit(undone(sync(sky, "health", false), "plan"))).toBe("health sleep shoes");
  });

  it("reaches the bottom when a sub-goal is also a direct one", () => {
    // health -> (run -> (shoes, plan), sleep, plan)
    const sky = sync(sync(unwrap(linkGoals(graph(), "health", "plan", TODAY)), "health"), "run");
    expect(lit(undone(done(sky, "health"), "health"))).toBe("work");
  });

  it("follows its sub-goals when they are added, linked, unlinked or removed", () => {
    const sky = done(add(sync(add([], "p"), "p"), "a", "p"), "a");
    expect(lit(sky)).toBe("p a");
    const more = add(sky, "b", "p");
    expect(lit(more)).toBe("a");
    expect(lit(unwrap(unlinkGoals(more, "p", "b", TODAY)))).toBe("p a");
    expect(lit(unwrap(removeGoal(more, "b", TODAY)))).toBe("p a");
    expect(lit(unwrap(linkGoals(add(sky, "c"), "p", "c", TODAY)))).toBe("a");
  });

  it("is an ordinary goal without sub-goals", () => {
    const sky = sync(add([], "p"), "p");
    expect(lit(undone(done(sky, "p"), "p"))).toBe("");
    const last = done(add(sky, "a", "p"), "a");
    expect(lit(unwrap(removeGoal(last, "a", TODAY)))).toBe("p");
  });

  it("matches its sub-goals when it becomes synced, and keeps its state when it becomes free", () => {
    const sky = done(graph(), "run");
    expect(lit(sync(sky, "run"))).toBe("");
    const full = undone(done(done(graph(), "shoes"), "plan"), "run");
    expect(lit(sync(full, "run"))).toBe("work run shoes plan");
    expect(lit(sync(done(sync(graph(), "run"), "run"), "run", false))).toBe("work run shoes plan");
  });

  it("refuses an unknown goal", () => {
    expect(setSynced([], "x", true, TODAY)).toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
  });
});

describe("done date", () => {
  const on = (sky: Sky, id: string, day: string | null, today = TODAY) => unwrap(setDoneOn(sky, id, day, today));
  const synced = (sky: Sky, id: string) => unwrap(setSynced(sky, id, true, TODAY));
  /** "id" for a done goal, "(id)" otherwise, then its day, or "~" and the day it will check itself. */
  const read = (sky: Sky) => sky
    .map((g) => `${g.done ? g.id : `(${g.id})`}${g.doneOn ? ` ${g.doneOn}` : ""}${g.checkOn ? ` ~${g.checkOn}` : ""}`)
    .join(", ");
  // p -> (a, b)
  const family = () => add(add(add([], "p"), "a", "p"), "b", "p");

  it("is never set by a check, direct or automatic", () => {
    expect(read(done(done(family(), "a"), "b"))).toBe("p, a, b");
  });

  it("can be set, changed and removed on a done goal", () => {
    const sky = on(done(add([], "a"), "a"), "a", "2027-01-03");
    expect(read(sky)).toBe("a 2027-01-03");
    expect(read(on(sky, "a", TODAY))).toBe("a 2027-01-10");
    expect(read(on(sky, "a", null))).toBe("a");
  });

  it("does not check a goal when it is past, stays when it is checked, and goes when it is unchecked", () => {
    const sky = on(add([], "a"), "a", "2027-01-09");
    expect(read(sky)).toBe("(a) 2027-01-09");
    expect(read(done(sky, "a"))).toBe("a 2027-01-09");
    expect(read(unwrap(setDone(done(sky, "a"), "a", false, TODAY)))).toBe("(a)");
  });

  it("checks a goal when it is today, with its parents and its synced sub-goals", () => {
    expect(read(on(synced(family(), "p"), "p", TODAY))).toBe("p 2027-01-10, a, b");
    expect(read(on(done(family(), "a"), "b", TODAY))).toBe("p, a, b 2027-01-10");
  });

  it("plans the check when it is in the future, until another date replaces it", () => {
    const sky = on(on(add([], "a"), "a", "2027-01-03"), "a", "2027-01-11");
    expect(read(sky)).toBe("(a) ~2027-01-11");
    expect(read(on(sky, "a", "2027-01-03"))).toBe("(a) 2027-01-03");
    expect(read(on(sky, "a", null))).toBe("(a)");
  });

  it("unchecks a done goal when it is in the future, with its synced parents and sub-goals", () => {
    const all = done(synced(family(), "p"), "p");
    expect(read(on(on(all, "a", "2027-01-03"), "a", "2027-03-14"))).toBe("(p), (a) ~2027-03-14, b");
    expect(read(on(all, "p", "2027-03-14"))).toBe("(p) ~2027-03-14, (a), (b)");
  });

  it("leaves the sub-goals of a synced goal not done alone when it is planned", () => {
    expect(read(on(done(synced(family(), "p"), "a"), "p", "2027-03-14"))).toBe("(p) ~2027-03-14, a, (b)");
  });

  it("refuses an impossible day and an unknown goal", () => {
    const sky = add([], "a");
    expect(setDoneOn(sky, "a", "2027-02-30", TODAY)).toEqual({ ok: false, error: "DONE_ON_INVALID" });
    expect(setDoneOn(sky, "x", "2027-02-30", TODAY)).toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
  });

  it("refuses a check ahead of a planned day, for the goal or a sub-goal it takes along", () => {
    const refused = { ok: false, error: "CHECK_PLANNED" };
    const sky = on(synced(family(), "p"), "b", "2027-03-14");
    expect(setDone(sky, "b", true, TODAY)).toEqual(refused);
    expect(setDone(sky, "p", true, TODAY)).toEqual(refused);
    expect(setDoneOn(sky, "p", TODAY, TODAY)).toEqual(refused);
    expect(plannedAhead(sky, "p")?.id).toBe("b");
    expect(plannedAhead(sky, "a")).toBeUndefined();
    expect(plannedAhead(sky, "x")).toBeUndefined();
    expect(setDone(sky, "b", false, TODAY).ok).toBe(true);
    // A free goal takes nobody along.
    expect(setDone(on(family(), "b", "2027-03-14"), "p", true, TODAY).ok).toBe(true);
  });

  it("makes a free parent wait for its day, while a synced one follows its sub-goals", () => {
    const planned = on(done(family(), "a"), "p", "2027-03-14");
    expect(read(done(planned, "b"))).toBe("(p) ~2027-03-14, a, b");
    expect(read(done(synced(planned, "p"), "b"))).toBe("p, a, b");
  });

  it("checks what was planned once the day has come, with the planned day", () => {
    const sky = on(done(family(), "a"), "b", "2027-01-12");
    expect(checkPlanned(sky, "2027-01-11")).toBe(sky);
    for (const day of ["2027-01-12", "2027-02-20"]) expect(read(checkPlanned(sky, day))).toBe("p, a, b 2027-01-12");
  });

  it("gives each planned goal its own day, whatever checks it first", () => {
    const sky = on(on(synced(family(), "p"), "p", "2027-01-12"), "a", "2027-01-14");
    expect(read(checkPlanned(sky, "2027-01-20"))).toBe("p 2027-01-12, a 2027-01-14, b");
  });
});

describe("marked day", () => {
  const LATER = "2027-01-20";
  const later = (sky: Sky, id: string) => unwrap(setDone(sky, id, true, LATER));
  const on = (sky: Sky, id: string, day: string | null, today = TODAY) => unwrap(setDoneOn(sky, id, day, today));
  const synced = (sky: Sky, id: string) => unwrap(setSynced(sky, id, true, TODAY));
  const failed = (sky: Sky, id: string, day = TODAY) => unwrap(setFailed(sky, id, true, day));
  /** The day each goal was marked, "-" without one. */
  const marks = (sky: Sky) => sky.map((g) => `${g.id} ${g.markedOn ?? "-"}`).join(", ");
  // p -> (a, b)
  const family = () => add(add(add([], "p"), "a", "p"), "b", "p");

  it("is the day of the check, for the goal and for every goal checked along with it", () => {
    const expected = "p 2027-01-20, a 2027-01-10, b 2027-01-20";
    expect(marks(later(done(family(), "a"), "b"))).toBe(expected);
    expect(marks(later(done(synced(family(), "p"), "a"), "p"))).toBe(expected);
    expect(marks(on(done(family(), "a"), "b", LATER, LATER))).toBe(expected);
  });

  it("does not depend on the done date, whether it is typed before, changed or removed", () => {
    const sky = done(on(add([], "a"), "a", "2027-01-03"), "a");
    for (const next of [sky, on(sky, "a", "2027-01-04", LATER), on(sky, "a", null, LATER)]) expect(marks(next)).toBe("a 2027-01-10");
  });

  it("stays as it is on a goal already done, even when it is unknown", () => {
    const old = family().map((g) => (g.id === "a" ? { ...g, done: true } : g));
    expect(marks(later(old, "a"))).toBe("p -, a -, b -");
    expect(marks(later(old, "b"))).toBe("p 2027-01-20, a -, b 2027-01-20");
  });

  it("goes when the goal is unchecked, with its synced parents", () => {
    const all = done(synced(family(), "p"), "p");
    expect(marks(unwrap(setDone(all, "a", false, LATER)))).toBe("p -, a -, b 2027-01-10");
    expect(marks(on(all, "a", "2027-03-14"))).toBe("p -, a -, b 2027-01-10");
  });

  it("is today when a synced goal becomes done because its sub-goals are no longer the same", () => {
    const lit = "p 2027-01-20, a 2027-01-10";
    const half = done(synced(family(), "p"), "a");
    expect(marks(half)).toBe("p -, a 2027-01-10, b -");
    expect(marks(unwrap(unlinkGoals(half, "p", "b", LATER)))).toBe(`${lit}, b -`);
    expect(marks(unwrap(removeGoal(half, "b", LATER)))).toBe(lit);
    const alone = done(add(synced(add([], "p"), "p"), "a"), "a");
    expect(marks(unwrap(linkGoals(alone, "p", "a", LATER)))).toBe(lit);
    const free = done(add(add([], "p"), "a", "p"), "a");
    const undone = unwrap(setDone(free, "p", false, TODAY));
    expect(marks(unwrap(setSynced(undone, "p", true, LATER)))).toBe(lit);
    const retried = unwrap(setFailed(synced(failed(undone, "p"), "p"), "p", false, LATER));
    expect(marks(retried)).toBe(lit);
  });

  it("is the planned day, not the day the app is opened, for the goals above too", () => {
    const sky = on(done(family(), "a"), "b", "2027-01-12");
    for (const day of ["2027-01-12", "2027-02-20"]) {
      expect(marks(checkPlanned(sky, day))).toBe("p 2027-01-12, a 2027-01-10, b 2027-01-12");
    }
  });

  it("is also the day the goal was marked as failed, until it is checked or tried again", () => {
    const sky = failed(done(family(), "a"), "a", LATER);
    expect(marks(sky)).toBe("p -, a 2027-01-20, b -");
    expect(find(sky, "a").doneOn).toBeUndefined();
    expect(failed(sky, "a", "2027-02-01")).toBe(sky);
    expect(marks(on(sky, "a", "2027-01-03", LATER))).toBe(marks(sky));
    expect(marks(unwrap(setFailed(sky, "a", false, LATER)))).toBe("p -, a -, b -");
    expect(marks(unwrap(setDone(sky, "a", true, "2027-02-01")))).toBe("p -, a 2027-02-01, b -");
  });
});

describe("failed goals", () => {
  // p -> a, b, unless told otherwise
  const family = (synced = false) => unwrap(setSynced(add(add(add([], "p"), "a", "p"), "b", "p"), "p", synced, TODAY));
  const failed = (sky: Sky, id: string) => unwrap(setFailed(sky, id, true, TODAY));
  const retried = (sky: Sky, id: string) => unwrap(setFailed(sky, id, false, TODAY));
  const read = (sky: Sky) => sky.map((g) => `${g.id}${g.done ? "*" : ""}${g.failed ? "!" : ""}`).join(" ");

  it("fails alone, keeps its place and its links, and can be tried again", () => {
    const sky = family();
    expect(read(failed(sky, "a"))).toBe("p a! b");
    expect(read(failed(sky, "p"))).toBe("p! a b");
    expect(retried(failed(sky, "a"), "a")).toEqual(sky);
    expect(setFailed(sky, "ghost", true, TODAY)).toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
  });

  it("succeeds after all when it is checked", () => {
    expect(read(done(failed(family(), "a"), "a"))).toBe("p a* b");
  });

  it("is no longer done, nor are the synced goals above it", () => {
    expect(read(failed(done(family(true), "p"), "a"))).toBe("p a! b*");
  });

  it("still counts, so that a failure never lights a parent", () => {
    const sky = failed(done(family(), "b"), "a");
    expect(read(sky)).toBe("p a! b*");
    expect(progressOf(sky, "p")).toEqual({ done: 1, failed: 1, total: 2 });
    expect(read(done(sky, "p"))).toBe("p* a! b*");
  });

  it("is not lit by its sub-goals, free or synced, until it is tried again", () => {
    for (const synced of [false, true]) {
      const sky = done(done(failed(family(synced), "p"), "a"), "b");
      expect(read(sky)).toBe("p! a* b*");
      expect(read(retried(sky, "p"))).toBe(synced ? "p* a* b*" : "p a* b*");
    }
  });

  it("refuses a synced check that would light a failed sub-goal", () => {
    const sky = failed(family(true), "a");
    expect(setDone(sky, "p", true, TODAY)).toEqual({ ok: false, error: "CHECK_FAILED" });
    expect(setDoneOn(sky, "p", "2027-01-10", "2027-01-10")).toEqual({ ok: false, error: "CHECK_FAILED" });
  });

  it("forgets its planned day, and that of a synced parent once it has come", () => {
    const today = "2027-01-10";
    const planned = unwrap(setDoneOn(family(true), "a", "2027-03-14", today));
    const sky = failed(planned, "a");
    expect(find(sky, "a").checkOn).toBeUndefined();
    const parent = checkPlanned(unwrap(setDoneOn(sky, "p", "2027-02-01", today)), "2027-02-01");
    expect(read(parent)).toBe("p a! b");
    expect(find(parent, "p").checkOn).toBeUndefined();
  });

  it("has the day it failed, today at the latest, which goes with the failure", () => {
    const today = "2027-01-10";
    const on = (sky: Sky, day: string | null) => unwrap(setDoneOn(sky, "a", day, today));
    const sky = on(failed(family(), "a"), today);
    expect(read(sky)).toBe("p a! b");
    expect(find(sky, "a").doneOn).toBe(today);
    expect(find(on(sky, null), "a").doneOn).toBeUndefined();
    expect(setDoneOn(sky, "a", "2027-01-11", today)).toEqual({ ok: false, error: "FAILED_AHEAD" });
    for (const next of [retried(sky, "a"), done(sky, "a")]) expect(find(next, "a").doneOn).toBeUndefined();
    // Set before the goal fails, it is kept; the day it was achieved is not the day it failed.
    expect(find(failed(on(family(), "2027-01-03"), "a"), "a").doneOn).toBe("2027-01-03");
    expect(find(failed(on(done(family(), "a"), "2027-01-03"), "a"), "a").doneOn).toBeUndefined();
  });

  it("is never due, and leaves the notebook, where its free parent is now to decide on", () => {
    const today = "2027-01-10";
    const agenda = (sky: Sky) => Object.values(agendaOf(sky, today, new Set(["a"]))).flat().map((g) => g.id);
    const sky = failed(done(add(add(add([], "p"), "a", "p", "2027-01-01"), "b", "p"), "b"), "a");
    expect(dueStatusOf(sky, "a", today)).toBe("none");
    expect(agenda(sky)).toEqual(["p"]);
    expect(agenda(unwrap(setSynced(sky, "p", true, TODAY)))).toEqual([]);
  });
});
