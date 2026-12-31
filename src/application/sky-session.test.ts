import { describe, expect, it, vi } from "vitest";
import { createMemorySkyStore } from "@/adapters/memory-sky-store";
import type { Goal, Sky } from "@/domain/goal";
import type { Dropped, LoadResult, SkyStore, StoredSky } from "./ports";
import { createSkySession, type Outcome, type SkySession } from "./sky-session";

const goal = (id: string, over: Partial<Goal> = {}): Goal => ({
  id, title: `Goal ${id}`, due: null, done: false, parentIds: [], ...over,
});

function fakeStore(initial: LoadResult = { kind: "loaded", sky: [] }) {
  const state = { current: initial, fail: false, saved: [] as Sky[], notify: (() => {}) as (dropped?: Dropped) => void };
  const save = ({ sky }: StoredSky) => {
    if (state.fail) return false;
    state.saved.push(sky);
    state.current = { kind: "loaded", sky };
    return true;
  };
  const store: SkyStore = {
    load: () => state.current,
    save,
    saveDerived: save,
    onExternalChange: (listener) => {
      state.notify = listener;
      return () => {};
    },
  };
  return { store, state };
}

function open(store: SkyStore, day = "2027-05-04") {
  const clock = { day, time: "12:00", today: () => clock.day, now: () => `${clock.day}T${clock.time}:00.000Z` };
  let n = 0;
  const session = createSkySession({ store, clock, ids: { next: () => `id-${++n}` } });
  return { session, clock };
}

function value<T>(outcome: Outcome<T>): T {
  if (!outcome.ok) throw new Error(`unexpected ${outcome.error}`);
  return outcome.value;
}

describe("sky session", () => {
  it("starts from the stored sky and the current day, with a stable state", () => {
    const sky = [goal("a")];
    const { session } = open(createMemorySkyStore({ kind: "loaded", sky }), "2027-11-02");
    expect(session.getState()).toEqual({ sky, galaxies: [], journal: [], today: "2027-11-02", storage: "ok" });
    expect(session.getState()).toBe(session.getState());
  });

  it("saves every successful change at once and notifies subscribers", () => {
    const { store, state } = fakeStore();
    const { session } = open(store);
    const listener = vi.fn();
    const unsubscribe = session.subscribe(listener);

    const parent = value(session.addGoal({ title: "  Garden ", due: null, parentId: null }));
    const child = value(session.addGoal({ title: "Tomatoes", due: "2027-06-01", parentId: parent }));
    const other = value(session.addGoal({ title: "Food", due: null, parentId: null }));
    value(session.linkGoals(other, child));
    value(session.unlinkGoals(parent, child));
    value(session.setDone(child, true));
    value(session.editGoal(parent, { title: "Balcony" }));
    value(session.removeGoal(other));

    expect(state.saved).toHaveLength(8);
    expect(listener).toHaveBeenCalledTimes(8);
    expect(state.saved.at(-1)).toEqual(session.getState().sky);
    expect(session.getState().sky.map((g) => [g.id, g.title, g.done, g.parentIds])).toEqual([
      [parent, "Balcony", false, []],
      [child, "Tomatoes", true, []],
    ]);
    unsubscribe();
    session.removeGoal(parent);
    expect(listener).toHaveBeenCalledTimes(8);
  });

  it("saves a check and the parents it checks in one write, and lets a parent be unchecked", () => {
    const sky = [goal("top"), goal("mid", { parentIds: ["top"] }), goal("low", { parentIds: ["mid"] })];
    const { store, state } = fakeStore({ kind: "loaded", sky });
    const { session } = open(store);
    value(session.setDone("low", true));
    expect(state.saved).toHaveLength(1);
    expect(state.saved[0]!.map((g) => g.done)).toEqual([true, true, true]);
    value(session.setDone("mid", false));
    expect(state.saved.at(-1)!.map((g) => g.done)).toEqual([true, false, true]);
  });

  it("puts a goal in a galaxy, and removes the galaxy without its goals", () => {
    const { session } = open(createMemorySkyStore());
    const home = value(session.addGalaxy("Home"));
    const paint = value(session.addGoal({ title: "Paint", due: null, parentId: null }));
    value(session.setGalaxies(paint, [home, "gone"]));
    expect(session.getState().sky[0]!.galaxyIds).toEqual([home]);
    expect(session.addGalaxy("home")).toEqual({ ok: false, error: "GALAXY_NAME_TAKEN" });
    value(session.renameGalaxy(home, "House"));
    expect(session.getState().galaxies).toEqual([{ id: home, name: "House" }]);
    value(session.removeGalaxy(home));
    expect(session.getState()).toMatchObject({ galaxies: [] });
    expect(session.getState().sky.map((g) => [g.title, g.galaxyIds])).toEqual([["Paint", undefined]]);
    expect(session.renameGalaxy(home, "Back")).toEqual({ ok: false, error: "GALAXY_NOT_FOUND" });
  });

  it("returns domain errors without changing or saving anything", () => {
    const { store, state } = fakeStore({ kind: "loaded", sky: [goal("a")] });
    const { session } = open(store);
    const before = session.getState();
    expect(session.addGoal({ title: " ", due: null, parentId: null })).toEqual({ ok: false, error: "TITLE_EMPTY" });
    expect(session.linkGoals("a", "a")).toEqual({ ok: false, error: "LINK_SELF" });
    expect(session.removeGoal("ghost")).toEqual({ ok: false, error: "GOAL_NOT_FOUND" });
    expect(session.getState()).toBe(before);
    expect(state.saved).toHaveLength(0);
  });

  it("keeps changes on screen when saving fails, and recovers on the next success", () => {
    const { store, state } = fakeStore();
    const { session } = open(store);
    state.fail = true;
    expect(session.addGoal({ title: "Kept on screen", due: null, parentId: null }).ok).toBe(true);
    expect(session.getState().storage).toBe("unsaved");
    expect(session.getState().sky).toHaveLength(1);
    state.fail = false;
    session.addGoal({ title: "Saved", due: null, parentId: null });
    expect(session.getState().storage).toBe("ok");
    expect(state.saved.at(-1)).toHaveLength(2);
  });

  it("reports failed saves of the in-memory store", () => {
    const { session } = open(createMemorySkyStore(undefined, { failSaves: true }));
    session.addGoal({ title: "Lost", due: null, parentId: null });
    expect(session.getState().storage).toBe("unsaved");
  });

  it("starts empty and unsaved when storage is blocked", () => {
    const { session } = open(createMemorySkyStore({ kind: "unavailable" }));
    expect(session.getState()).toMatchObject({ sky: [], storage: "unsaved" });
  });

  it("writes nothing while the data is unreadable", () => {
    const { store, state } = fakeStore({ kind: "unreadable" });
    const { session } = open(store);
    const refused = { ok: false, error: "SKY_UNREADABLE" };
    expect(session.getState()).toMatchObject({ sky: [], storage: "unreadable" });
    expect(session.addGoal({ title: "T", due: null, parentId: null })).toEqual(refused);
    expect(session.editGoal("a", { title: "T" })).toEqual(refused);
    expect(session.linkGoals("a", "b")).toEqual(refused);
    expect(session.unlinkGoals("a", "b")).toEqual(refused);
    expect(session.setDone("a", true)).toEqual(refused);
    expect(session.removeGoal("a")).toEqual(refused);
    session.refreshDay();
    expect(state.saved).toHaveLength(0);
    expect(session.getState().storage).toBe("unreadable");
  });

  it("starts over with a saved empty sky, only on request", () => {
    const { store, state } = fakeStore({ kind: "unreadable" });
    const { session } = open(store);
    session.startOver();
    expect(state.saved).toEqual([[]]);
    expect(session.getState()).toMatchObject({ sky: [], storage: "ok" });
    expect(session.addGoal({ title: "Fresh", due: null, parentId: null }).ok).toBe(true);
  });

  it.each([{ kind: "unreadable" }, { kind: "loaded", sky: [goal("old")] }] as const)("replaces everything by an imported sky", (initial) => {
    const { store, state } = fakeStore(initial);
    const { session } = open(store);
    const imported = { sky: [goal("new", { galaxyIds: ["g"] })], galaxies: [{ id: "g", name: "Home" }], journal: [] };
    session.importSky(imported);
    expect(state.saved.at(-1)).toEqual(imported.sky);
    expect(session.getState()).toMatchObject({ ...imported, storage: "ok" });
  });

  it("keeps the chosen language with the sky, whatever changes next", () => {
    const store = createMemorySkyStore({ kind: "loaded", sky: [goal("a")], galaxies: [{ id: "g", name: "Home" }] });
    const { session } = open(store);
    expect(session.getState().language).toBeUndefined();
    session.setLanguage("fr");
    expect(store.load()).toMatchObject({ sky: [goal("a")], language: "fr" });
    value(session.addGoal({ title: "T", due: null, parentId: null }));
    expect(store.load()).toMatchObject({ language: "fr" });
    expect(open(store).session.getState().language).toBe("fr");
  });

  it("takes the language of an imported sky only if none was chosen", () => {
    const { session } = open(createMemorySkyStore());
    const imported = { sky: [], galaxies: [], journal: [] };
    session.importSky({ ...imported, language: "fr" });
    expect(session.getState().language).toBe("fr");
    session.importSky({ ...imported, language: "en" });
    session.importSky(imported);
    expect(session.getState().language).toBe("fr");
  });

  it("reloads when another tab writes, so a stale tab does not overwrite it", () => {
    const { store, state } = fakeStore();
    const { session } = open(store);
    const listener = vi.fn();
    session.subscribe(listener);
    state.current = { kind: "loaded", sky: [goal("remote")] };
    state.notify();
    expect(listener).toHaveBeenCalled();
    session.addGoal({ title: "Local", due: null, parentId: null });
    expect(state.saved.at(-1)!.map((g) => g.title)).toEqual(["Goal remote", "Local"]);
  });

  it("stops writing when another tab leaves unreadable data", () => {
    const { store, state } = fakeStore();
    const { session } = open(store);
    state.current = { kind: "unreadable" };
    state.notify();
    expect(session.getState().storage).toBe("unreadable");
    expect(session.addGoal({ title: "T", due: null, parentId: null })).toEqual({ ok: false, error: "SKY_UNREADABLE" });
    expect(state.saved).toHaveLength(0);
  });

  describe("a sky kept elsewhere", () => {
    const galaxies = [{ id: "g", name: "Home" }, { id: "h", name: "Work" }];
    const sky = [goal("a", { galaxyIds: ["g"] }), goal("b", { galaxyIds: ["h"] })];
    const stored = { sky, galaxies, journal: [] };

    it("shows the sky and lets nothing change while it is offline", () => {
      const { store, state } = fakeStore({ kind: "offline", stored });
      const { session } = open(store);
      const refused = { ok: false, error: "SKY_OFFLINE" };
      expect(session.getState()).toMatchObject({ ...stored, storage: "offline" });
      expect(session.addGoal({ title: "T", due: null, parentId: null })).toEqual(refused);
      expect(session.editGoal("a", { title: "T" })).toEqual(refused);
      expect(session.linkGoals("a", "b")).toEqual(refused);
      expect(session.setDone("a", true)).toEqual(refused);
      expect(session.setDoneOn("a", "2027-01-01")).toEqual(refused);
      expect(session.removeGoal("a")).toEqual(refused);
      expect(session.addGalaxy("New")).toEqual(refused);
      expect(session.renameGalaxy("g", "New")).toEqual(refused);
      expect(session.removeGalaxy("g")).toEqual(refused);
      session.startOver();
      session.importSky({ sky: [], galaxies: [], journal: [] });
      session.setLanguage("fr");
      expect(state.saved).toHaveLength(0);
      expect(session.getState()).toMatchObject({ ...stored, storage: "offline" });
    });

    it("tells about a dropped change until the next one", () => {
      const { store, state } = fakeStore({ kind: "loaded", ...stored });
      const { session } = open(store);
      state.current = { kind: "offline", stored };
      state.notify("failed");
      expect(session.getState()).toMatchObject({ storage: "offline", notice: "failed" });
      state.current = { kind: "loaded", ...stored };
      state.notify();
      session.refreshDay();
      expect(session.getState()).toMatchObject({ storage: "ok", notice: "failed" });
      session.setDone("a", true);
      expect(session.getState().notice).toBeUndefined();
      state.notify("outdated");
      expect(session.getState().notice).toBe("outdated");
    });

    it("tells apart what the user did from what can be worked out again", () => {
      const { store } = fakeStore({ kind: "loaded", sky: [...sky, goal("c", { checkOn: "2027-05-05" })], galaxies });
      const save = vi.spyOn(store, "save");
      const saveDerived = vi.spyOn(store, "saveDerived");
      const { session, clock } = open(store);
      clock.day = "2027-05-05";
      session.refreshDay();
      expect([save.mock.calls.length, saveDerived.mock.calls.length]).toEqual([0, 1]);
      expect(session.getState().sky.find(({ id }) => id === "c")!.done).toBe(true);
      value(session.setDone("a", true));
      expect(save).toHaveBeenCalledTimes(1);
    });
  });

  describe("done dates", () => {
    const synced = (p: Partial<Goal> = {}, a: Partial<Goal> = {}, b: Partial<Goal> = {}) => [
      goal("p", { synced: true, ...p }), goal("a", { parentIds: ["p"], ...a }), goal("b", { parentIds: ["p"], ...b }),
    ];
    const start = (sky: Sky, day = "2027-01-10") => {
      const { store, state } = fakeStore({ kind: "loaded", sky });
      return { ...open(store, day), state };
    };
    const planned = [goal("a", { checkOn: "2027-01-12" })];
    const achieved = [goal("a", { done: true, doneOn: "2027-01-12", markedOn: "2027-01-12" })];

    it("notes the day of a check or a failure without setting a date, and leaves the goals already done alone", () => {
      const old = goal("old", { done: true });
      const { session } = start([goal("a"), old]);
      value(session.setDone("a", true));
      expect(session.getState().sky).toEqual([goal("a", { done: true, markedOn: "2027-01-10" }), old]);
      value(session.setFailed("a", true));
      expect(session.getState().sky).toEqual([goal("a", { failed: true, markedOn: "2027-01-10" }), old]);
    });

    it("reads the clock at the time of the change, even on a page left open since the day before", () => {
      const done = { done: true, markedOn: "2027-01-11" };
      const half = synced({}, done);
      const changes: [Sky, (session: SkySession) => Outcome<void>, Sky][] = [
        [[goal("a")], (session) => session.setDone("a", true), [goal("a", done)]],
        [[goal("a")], (session) => session.setDoneOn("a", "2027-01-11"), [goal("a", { ...done, doneOn: "2027-01-11" })]],
        [[goal("a")], (session) => session.setFailed("a", true), [goal("a", { failed: true, markedOn: "2027-01-11" })]],
        [half, (session) => session.removeGoal("b"), synced(done, done).slice(0, 2)],
        [half, (session) => session.unlinkGoals("p", "b"), synced(done, done, { parentIds: [] })],
      ];
      for (const [sky, change, expected] of changes) {
        const { session, clock, state } = start(sky);
        clock.day = "2027-01-11";
        value(change(session));
        expect(state.saved.at(-1)).toEqual(expected);
      }
    });

    it("checks and saves what was planned when it opens, and saves nothing otherwise", () => {
      const late = start(planned, "2027-01-20");
      expect(late.session.getState().sky).toEqual(achieved);
      expect(late.state.saved).toEqual([achieved]);
      expect(start(planned, "2027-01-11").state.saved).toEqual([]);
    });

    it("checks what an imported sky had planned", () => {
      const { session } = start([], "2027-01-20");
      session.importSky({ sky: planned, galaxies: [], journal: [] });
      expect(session.getState().sky).toEqual(achieved);
    });

    it("checks what was planned when the page comes back, and when another tab writes", () => {
      const back = start(planned);
      back.clock.day = "2027-01-12";
      back.session.refreshDay();
      expect(back.state.saved).toEqual([achieved]);

      const other = start([], "2027-01-12");
      other.state.current = { kind: "loaded", sky: planned };
      other.state.notify();
      expect(other.state.saved).toEqual([achieved]);
    });

    it("lets a goal be checked on its planned day, on a page open since the day before", () => {
      const { session, clock } = start(planned);
      clock.day = "2027-01-12";
      value(session.setDone("a", true));
      expect(session.getState().sky).toEqual(achieved);
    });

    it("writes nothing on an unreadable sky", () => {
      const { store, state } = fakeStore({ kind: "unreadable" });
      const { session } = open(store);
      session.refreshDay();
      expect(session.setDoneOn("a", "2027-01-03")).toEqual({ ok: false, error: "SKY_UNREADABLE" });
      expect(state.saved).toEqual([]);
    });
  });

  it("re-reads the clock on refreshDay", () => {
    const { session, clock } = open(createMemorySkyStore(), "2027-12-31");
    const listener = vi.fn();
    session.subscribe(listener);
    clock.day = "2028-01-01";
    session.refreshDay();
    expect(session.getState().today).toBe("2028-01-01");
    expect(listener).toHaveBeenCalled();
  });

  it("keeps unsaved work on screen, with its warning, when another tab writes", () => {
    const { store, state } = fakeStore({ kind: "loaded", sky: [goal("base")] });
    const { session } = open(store);
    state.fail = true;
    value(session.addGoal({ title: "Only here", due: null, parentId: null }));
    state.current = { kind: "loaded", sky: [goal("base"), goal("elsewhere")] };
    state.notify();
    expect(session.getState().sky.map((g) => g.title)).toEqual(["Goal base", "Only here"]);
    expect(session.getState().storage).toBe("unsaved");
  });
});

describe("the journal of the session", () => {
  const facts = (session: SkySession) => session.getState().journal.map(({ at, id, field, from, to }) => [at.slice(0, 16), id, field, from, to]);
  const pair = [goal("p"), goal("a", { parentIds: ["p"] })];

  it("is saved with the sky, and notes in one go all that an action changes", () => {
    const store = createMemorySkyStore({ kind: "loaded", sky: pair });
    const { session } = open(store);
    expect(session.getState().journal).toEqual([]);
    value(session.setDone("a", true));
    const noted = [["2027-05-04T12:00", "p", "done", undefined, true], ["2027-05-04T12:00", "a", "done", undefined, true]];
    expect(facts(session)).toEqual(noted);
    value(session.addGalaxy("Home"));
    expect(facts(open(store, "2027-06-01").session)).toEqual(noted);
  });

  it("remembers a failure that was tried again, but not a slip", () => {
    const { session, clock } = open(createMemorySkyStore({ kind: "loaded", sky: pair }));
    value(session.setFailed("a", true));
    clock.day = "2027-05-20";
    value(session.setFailed("a", false));
    clock.time = "12:05";
    value(session.setDone("a", true));
    value(session.setDone("a", false));
    value(session.setDone("p", false));
    expect(facts(session)).toEqual([
      ["2027-05-04T12:00", "a", "failed", undefined, true],
      ["2027-05-20T12:00", "a", "failed", true, undefined],
    ]);
  });

  it("dates a planned check from its day, even if it is only saved later", () => {
    const store: SkyStore = {
      ...createMemorySkyStore({ kind: "loaded", sky: [goal("p"), goal("a", { parentIds: ["p"], checkOn: "2027-05-02" })] }),
      saveDerived: () => true, // like the server: nothing is sent
    };
    const planned = new Date("2027-05-02T00:00").toISOString().slice(0, 16);
    const noted = [
      [planned, "p", "done", undefined, true],
      [planned, "a", "done", undefined, true],
      [planned, "a", "doneOn", undefined, "2027-05-02"],
      [planned, "a", "checkOn", "2027-05-02", undefined],
    ];
    expect(facts(open(store).session)).toEqual(noted);
    const { session } = open(store, "2027-06-20");
    expect(facts(session)).toEqual(noted);
    value(session.setDone("p", false));
    expect(facts(session)).toEqual([...noted, ["2027-06-20T12:00", "p", "done", true, undefined]]);
  });

  it("follows the sky when it is imported or written by another tab, and forgets a deleted goal", () => {
    const { store, state } = fakeStore({ kind: "loaded", sky: pair });
    const { session } = open(store);
    value(session.setDone("a", true));
    const journal = [
      { at: "2026-01-01T08:00:00.000Z", id: "p", field: "title", to: "Goal p" },
      { at: "2026-01-02T08:00:00.000Z", id: "a", field: "title", to: "Goal a" },
    ] as const;
    session.importSky({ sky: pair, galaxies: [], journal });
    expect(session.getState().journal).toEqual(journal);
    value(session.removeGoal("a"));
    expect(session.getState().journal).toEqual([journal[0]]);
    state.current = { kind: "loaded", sky: pair, journal };
    state.notify();
    expect(session.getState().journal).toEqual(journal);
  });
});
