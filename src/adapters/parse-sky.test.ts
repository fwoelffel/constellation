import { describe, expect, it } from "vitest";
import { formatSky, parseSky } from "./parse-sky";

const parent = { id: "p", title: "Cook", due: "2027-07-14", done: false, parentIds: [], x: 320, y: 100.5 };
const leaf = { id: "c", title: "Bake bread", due: null, done: true, parentIds: ["p"], x: 320, y: 230 };
const file = (goals: unknown, version: unknown = 1) => JSON.stringify({ version, goals });
const read = (raw: string) => parseSky(raw)?.sky ?? null;
const without = (key: string) => Object.fromEntries(Object.entries(leaf).filter(([k]) => k !== key));

describe("parseSky", () => {
  it("reads a valid sky, empty or not", () => {
    expect(read(file([parent, leaf]))).toEqual([parent, leaf]);
    expect(read(file([]))).toEqual([]);
  });

  it.each([
    ["broken JSON", '{"version":1,"goals":['],
    ["empty string", ""],
    ["null", "null"],
    ["a bare array", JSON.stringify([parent])],
    ["a missing version", JSON.stringify({ goals: [] })],
    ["an unknown version", file([], 2)],
    ["a textual version", file([], "1")],
    ["goals that are not a list", file({ p: parent })],
    ["a goal that is not an object", file([null])],
  ])("rejects %s", (_, raw) => {
    expect(read(raw)).toBeNull();
  });

  it.each(["id", "title", "due", "done", "parentIds", "x", "y"])("rejects a goal without %s", (key) => {
    expect(read(file([parent, without(key)]))).toBeNull();
  });

  it.each([
    ["numeric id", { id: 12 }],
    ["position absurdly far away", { x: 1e12 }],
    ["numeric title", { title: 3 }],
    ["blank title", { title: "   " }],
    ["title over 60 characters", { title: "n".repeat(61) }],
    ["impossible due date", { due: "2027-02-30" }],
    ["badly formatted due date", { due: "14/07/2027" }],
    ["textual done", { done: "true" }],
    ["impossible done date", { doneOn: "2027-02-30" }],
    ["numeric done date", { doneOn: 20270103 }],
    ["impossible marked day", { markedOn: "2027-02-30" }],
    ["impossible planned date", { checkOn: "2027-02-30" }],
    ["textual failed", { failed: "true" }],
    ["textual synced", { synced: "true" }],
    ["textual parentIds", { parentIds: "p" }],
    ["unknown parent", { parentIds: ["ghost"] }],
    ["duplicate parent", { parentIds: ["p", "p"] }],
    ["itself as parent", { parentIds: ["c"] }],
    ["duplicate identifier", { id: "p", parentIds: [] }],
    ["textual position", { x: "320" }],
    ["null position", { y: null }],
    ["negative position", { x: -5 }],
  ])("rejects a goal with a %s", (_, patch) => {
    expect(read(file([parent, { ...leaf, ...patch }]))).toBeNull();
  });

  it("keeps the done and planned dates, but no planned date on a done goal", () => {
    for (const goals of [
      [{ ...parent, doneOn: "2027-01-03" }, { ...leaf, doneOn: "2027-01-03" }],
      [{ ...parent, checkOn: "2027-03-14" }, leaf],
    ]) expect(read(file(goals))).toEqual(goals);
    expect(read(file([parent, { ...leaf, checkOn: "2027-03-14" }]))).toEqual([parent, leaf]);
  });

  it("keeps a failed goal, which is neither done nor planned", () => {
    const goals = [{ ...parent, failed: true, doneOn: "2027-01-03" }, leaf];
    expect(read(file(goals))).toEqual(goals);
    expect(read(file([{ ...goals[0], checkOn: "2027-03-14" }, { ...leaf, failed: true }]))).toEqual(goals);
  });

  it("keeps the day a goal was checked or failed, and not on a goal to do", () => {
    const marked = { markedOn: "2027-01-03" };
    const goals = [{ ...parent, failed: true, ...marked }, { ...leaf, ...marked }];
    expect(read(file(goals))).toEqual(goals);
    expect(read(file([{ ...parent, ...marked }, leaf]))).toEqual([parent, leaf]);
  });

  it("keeps the type of a synced goal", () => {
    const goals = [{ ...parent, synced: true }, leaf];
    expect(read(file(goals))).toEqual(goals);
  });

  it("reads the galaxies, and falls back on the whole sky", () => {
    const galaxies = [{ id: "g", name: "Home" }];
    const goals = [{ ...parent, galaxyIds: ["g"] }];
    const raw = (over: object) => JSON.stringify({ version: 1, goals, galaxies, view: "g", ...over });
    expect(parseSky(raw({}))).toEqual({ sky: goals, galaxies, view: "g", journal: [] });
    expect(parseSky(raw({ view: "gone" }))).toEqual({ sky: goals, galaxies, view: null, journal: [] });
    for (const wrong of [
      { galaxies: [] },
      { galaxies: {} },
      { galaxies: [null] },
      { galaxies: [...galaxies, { id: "g", name: "Work" }] },
      { galaxies: [...galaxies, { id: "h", name: "HOME" }] },
      { goals: [{ ...parent, galaxyIds: "g" }] },
    ]) expect(parseSky(raw(wrong))).toBeNull();
  });

  it("reads the journal back, and opens a sky without it or with a damaged one", () => {
    const at = "2027-05-04T12:00:00.000Z";
    const journal = [
      { at, id: "p", field: "title", from: "Bake", to: "Cook" },
      { at, id: "c", field: "done", to: true },
      { at, id: "c", field: "parentIds", from: "p" },
    ];
    const raw = (value?: unknown) => JSON.stringify({ version: 1, goals: [parent, leaf], journal: value });
    expect(parseSky(formatSky(parseSky(raw(journal))!))).toEqual({ sky: [parent, leaf], galaxies: [], view: null, journal });
    for (const wrong of [undefined, null, "lost", {}]) expect(parseSky(raw(wrong))).toMatchObject({ sky: [parent, leaf], journal: [] });
    const damaged = [
      null, 3, {}, { ...journal[0], at: "yesterday" }, { ...journal[0], id: 1 }, { ...journal[0], field: "x" },
      { ...journal[0], to: 5 }, { ...journal[0], to: "" }, { at, id: "p", field: "due" },
    ];
    expect(parseSky(raw([...damaged, ...journal]))?.journal).toEqual(journal);
  });

  it("keeps the language chosen for the interface, and opens a sky without it or with an unknown one", () => {
    const raw = (language?: unknown) => JSON.stringify({ version: 1, goals: [parent], language });
    expect(parseSky(formatSky(parseSky(raw("fr"))!))).toEqual({ sky: [parent], galaxies: [], view: null, journal: [], language: "fr" });
    for (const other of [undefined, null, "xx", 3]) {
      expect(parseSky(raw(other))).toEqual({ sky: [parent], galaxies: [], view: null, journal: [] });
    }
  });

  it("rejects an infinite position", () => {
    expect(read(file([parent]).replace('"x":320', '"x":1e999'))).toBeNull();
  });

  it("rejects a cycle", () => {
    const a = { ...leaf, id: "a", done: false, parentIds: ["c"] };
    const b = { ...leaf, id: "b", done: false, parentIds: ["a"] };
    const c = { ...leaf, id: "c", done: false, parentIds: ["b"] };
    expect(read(file([a, b, c]))).toBeNull();
  });

  it.each([true, false])("accepts a done parent, its sub-goal done being %s", (done) => {
    const goals = [{ ...parent, done: true }, { ...leaf, done }];
    expect(read(file(goals))).toEqual(goals);
  });
});
