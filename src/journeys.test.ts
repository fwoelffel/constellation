import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLocalStorageSkyStore } from "@/adapters/local-storage-sky-store";
import { createMemorySkyStore } from "@/adapters/memory-sky-store";
import type { SkyStore } from "@/application/ports";
import { createSkySession, type Outcome, type SkySession } from "@/application/sky-session";
import { daysUntil, dueStatusOf, progressOf } from "@/domain/goal";
import { skySize, STAR_BOX } from "@/domain/layout";

const zone = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Europe/Paris";
});
afterAll(() => {
  process.env.TZ = zone;
});

function disk() {
  const data = new Map<string, string>();
  const state = { full: false };
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (state.full) throw new DOMException("full", "QuotaExceededError");
      data.set(k, v);
    },
  } as unknown as Storage;
  const events = new EventTarget() as unknown as Window;
  return { data, state, store: () => createLocalStorageSkyStore(() => storage, events) };
}

function open(store: SkyStore, today = "2027-10-20") {
  let n = 0;
  return createSkySession({ store, clock: { today: () => today, now: () => `${today}T12:00:00.000Z` }, ids: { next: () => `x${(n += 7)}` } });
}

function value<T>(outcome: Outcome<T>): T {
  if (!outcome.ok) throw new Error(`unexpected ${outcome.error}`);
  return outcome.value;
}

const make = (s: SkySession, title: string, parentId: string | null = null, due: string | null = null) =>
  value(s.addGoal({ title, due, parentId }));

describe("journeys", () => {
  it("keeps a whole shared graph through a reload, with its checks and rings", () => {
    const d = disk();
    const s = open(d.store());
    const house = make(s, "Renovate the house", null, "2027-12-01");
    const money = make(s, "Save €8,000");
    const roof = make(s, "Roof", house);
    const windows = make(s, "Windows", house);
    const quote = make(s, "Three quotes", roof);
    value(s.linkGoals(windows, quote));
    value(s.linkGoals(money, roof));
    const paint = make(s, "Painting", windows);
    value(s.setDone(quote, true));

    expect(progressOf(s.getState().sky, house)).toEqual({ done: 1, failed: 0, total: 2 });
    expect(progressOf(s.getState().sky, money)).toEqual({ done: 1, failed: 0, total: 1 });
    // quote completes roof, and roof completes money; windows still misses paint
    expect(s.getState().sky.filter((g) => g.done).map((g) => g.id)).toEqual([money, roof, quote]);
    expect(s.linkGoals(quote, money)).toEqual({ ok: false, error: "LINK_CYCLE" });
    expect(s.linkGoals(paint, house)).toEqual({ ok: false, error: "LINK_CYCLE" });

    const reloaded = open(d.store());
    expect(reloaded.getState().sky).toEqual(s.getState().sky);
    expect(JSON.parse(d.data.get("constellation:sky")!).version).toBe(1);

    value(reloaded.removeGoal(windows));
    const sky = reloaded.getState().sky;
    expect(sky.find((g) => g.id === paint)!.parentIds).toEqual([]);
    expect(sky.find((g) => g.id === quote)!.parentIds).toEqual([roof]);
    expect(progressOf(sky, house)).toEqual({ done: 1, failed: 0, total: 1 });
    // removing the unfinished branch completes the ring but checks nothing
    expect(sky.find((g) => g.id === house)!.done).toBe(false);
    expect(dueStatusOf(sky, house, "2027-11-30")).toBe("soon");
  });

  it("cascades over two parents, respects an unchecked one and never checks on a link change", () => {
    const d = disk();
    const s = open(d.store());
    const album = make(s, "Photo album", null, "2027-10-25");
    const gift = make(s, "Christmas present");
    const sort = make(s, "Sort", album);
    const print = make(s, "Print", album);
    value(s.linkGoals(gift, print));
    const flags = () => Object.fromEntries(s.getState().sky.map((g) => [g.title, g.done]));
    const check = (id: string, done = true) => value(s.setDone(id, done));

    check(print);
    expect(flags()).toEqual({ "Photo album": false, "Christmas present": true, Sort: false, Print: true });
    check(sort);
    expect(flags()["Photo album"]).toBe(true);
    check(album, false);
    check(gift, false);
    check(gift);
    expect(flags()).toEqual({ "Photo album": false, "Christmas present": true, Sort: true, Print: true });
    value(s.unlinkGoals(album, sort));
    expect(flags()["Photo album"]).toBe(false);
    value(s.linkGoals(album, sort));
    check(sort, false);
    check(sort);
    expect(flags()["Photo album"]).toBe(true);

    const late = make(s, "Caption", album);
    check(print, false);
    expect(flags()).toMatchObject({ "Photo album": true, "Christmas present": true, Print: false });
    value(s.removeGoal(sort));
    value(s.removeGoal(late));
    value(s.removeGoal(print));
    expect(flags()).toEqual({ "Photo album": true, "Christmas present": true });
    expect(progressOf(s.getState().sky, album)).toEqual({ done: 0, failed: 0, total: 0 });
    expect(dueStatusOf(s.getState().sky, album, "2027-11-30")).toBe("none");
    expect(open(d.store()).getState().sky).toEqual(s.getState().sky);
  });

  it("counts days across both daylight saving changes", () => {
    expect(daysUntil("2027-03-29", "2027-03-27")).toBe(2);
    expect(daysUntil("2027-11-01", "2027-10-30")).toBe(2);
    expect(daysUntil("2027-04-26", "2027-03-27")).toBe(30);
    expect(daysUntil("2027-03-27", "2027-04-26")).toBe(-30);
  });

  it("refuses bad titles and dates on creation and edition without touching the data", () => {
    const d = disk();
    const s = open(d.store());
    const id = make(s, `  ${"ç".repeat(60)}\t`);
    const before = d.data.get("constellation:sky");
    expect(s.editGoal(id, { title: "ç".repeat(61) })).toEqual({ ok: false, error: "TITLE_TOO_LONG" });
    expect(s.editGoal(id, { due: "2027-06-31" })).toEqual({ ok: false, error: "DUE_INVALID" });
    expect(s.addGoal({ title: "\u00a0 ", due: null, parentId: null })).toEqual({ ok: false, error: "TITLE_EMPTY" });
    expect(s.addGoal({ title: "ok", due: "2100-02-29", parentId: id })).toEqual({ ok: false, error: "DUE_INVALID" });
    expect(d.data.get("constellation:sky")).toBe(before);
  });

  it.each([
    "[]",
    '"constellation"',
    '{"version":1}',
    '{"version":1,"goals":[{"id":"a","title":"t","due":null,"done":false,"parentIds":["a"],"x":1,"y":1}]}',
    '{"version":1,"goals":[{"id":"a","title":"t","due":20270101,"done":false,"parentIds":[],"x":1,"y":1}]}',
    '{"version":1,"goals":[{"id":"a","title":"t","due":null,"done":false,"parentIds":[null],"x":1,"y":1}]}',
    '{"version":1,"goals":[{"id":"a","title":"t","due":null,"done":false,"parentIds":[],"x":1,"y":-40}]}',
  ])("never overwrites corrupted data %s", (raw) => {
    const d = disk();
    d.data.set("constellation:sky", raw);
    const s = open(d.store());
    expect(s.getState().storage).toBe("unreadable");
    expect(s.addGoal({ title: "T", due: null, parentId: null })).toEqual({ ok: false, error: "SKY_UNREADABLE" });
    s.tidy();
    expect(d.data.get("constellation:sky")).toBe(raw);
  });

  it("warns while the storage is full and writes everything once there is room", () => {
    const d = disk();
    const s = open(d.store());
    make(s, "Before");
    d.state.full = true;
    make(s, "During");
    expect(s.getState().storage).toBe("unsaved");
    expect(open(d.store()).getState().sky).toHaveLength(1);
    d.state.full = false;
    make(s, "After");
    expect(s.getState().storage).toBe("ok");
    expect(open(d.store()).getState().sky.map((g) => g.title)).toEqual(["Before", "During", "After"]);
  });

  it("never overlaps stars with 60-character titles, before and after tidying", { timeout: 60_000 }, () => {
    const s = open(createMemorySkyStore());
    const ids: string[] = [];
    for (let i = 0; i < 34; i++) {
      const parent = i < 3 ? null : ids[Math.floor((i - 3) / 3)]!;
      ids.push(make(s, `${i}`.padEnd(60, " long titre"), parent));
    }
    for (const i of [20, 24, 28, 31, 33]) value(s.linkGoals(ids[i % 3 === 0 ? 1 : 0]!, ids[i]!));
    const check = () => {
      const sky = s.getState().sky;
      const size = skySize(sky);
      sky.forEach((a, i) => {
        expect(a.x + STAR_BOX.width / 2).toBeLessThanOrEqual(size.width);
        expect(a.y + STAR_BOX.below).toBeLessThanOrEqual(size.height);
        for (const b of sky.slice(i + 1)) {
          expect(Math.abs(a.x - b.x) >= 150 || Math.abs(a.y - b.y) >= 80, `${a.id}/${b.id}`).toBe(true);
        }
      });
    };
    check();
    const before = s.getState().sky;
    make(s, "One more", ids[4]!);
    expect(s.getState().sky.slice(0, before.length).map((g) => [g.x, g.y]))
      .toEqual(before.map((g) => [g.x, g.y]));
    s.tidy();
    check();
  });
});
