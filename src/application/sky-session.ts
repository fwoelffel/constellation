import * as galaxy from "@/domain/galaxy";
import type { Galaxy, GalaxyError, GalaxyId, View } from "@/domain/galaxy";
import * as goals from "@/domain/goal";
import type { GoalError, GoalId, IsoDate, Result, Sky } from "@/domain/goal";
import { record, type Journal } from "@/domain/journal";
import { hasOverlap } from "@/domain/layout";
import type { Clock, Dropped, IdGenerator, Language, SkyStore, StoredSky } from "./ports";

/** One action changed `count` goals: a check or a date turned several, or unchecked one, or galaxies were given to a constellation. */
export type Bulk = Readonly<{ id: GoalId; done?: boolean; count: number }>;
export type SkyState = Readonly<{
  sky: Sky;
  galaxies: readonly Galaxy[];
  view: View;
  journal: Journal; // never shown
  language?: Language; // the one chosen for the interface, if any
  today: IsoDate;
  storage: "ok" | "unreadable" | "unsaved" | "offline"; // offline: shown, but nothing can be changed
  notice?: Dropped; // what was just changed is gone, told until the next change
  canUndoTidy?: boolean;
  bulk?: Bulk; // can be undone, until the next change
}>;
export type SessionError = GoalError | GalaxyError | "SKY_UNREADABLE" | "SKY_OFFLINE";
export type Outcome<T> = Result<T, SessionError>;

export interface SkySession {
  getState(): SkyState; // stable reference between changes
  subscribe(listener: () => void): () => void;
  /** The view moves to where the new goal is, if it would not be shown. */
  addGoal(input: {
    title: string;
    due: IsoDate | null;
    parentId: GoalId | null;
    galaxyIds?: readonly GalaxyId[];
  }): Outcome<GoalId>;
  editGoal(id: GoalId, patch: { title?: string; due?: IsoDate | null }): Outcome<void>;
  linkGoals(parentId: GoalId, childId: GoalId): Outcome<void>;
  unlinkGoals(parentId: GoalId, childId: GoalId): Outcome<void>;
  setDone(id: GoalId, done: boolean): Outcome<void>;
  setDoneOn(id: GoalId, day: IsoDate | null): Outcome<void>; // may check or uncheck the goal
  setFailed(id: GoalId, failed: boolean): Outcome<void>;
  undoBulk(): void;
  setSynced(id: GoalId, synced: boolean): Outcome<void>;
  removeGoal(id: GoalId): Outcome<void>;
  setGalaxies(id: GoalId, galaxyIds: readonly GalaxyId[]): Outcome<void>;
  shareGalaxies(id: GoalId): Outcome<void>; // gives them to the whole constellation
  addGalaxy(name: string): Outcome<GalaxyId>;
  renameGalaxy(id: GalaxyId, name: string): Outcome<void>;
  removeGalaxy(id: GalaxyId): Outcome<void>; // its goals stay
  setView(view: View): void; // lays out what it shows
  tidy(): void; // what is shown
  prepareViews(): boolean; // a small part of the work to open any galaxy; false when it is done
  undoTidy(): void; // puts the stars back, until a goal is added or another tab writes
  startOver(): void; // a way out of "unreadable": saves an empty sky
  importSky(stored: StoredSky): void; // replaces everything, even an "unreadable" sky, but not a language already chosen
  setLanguage(language: Language): void; // not kept while nothing can be changed
  refreshDay(): void; // re-reads the clock, and checks the goals planned for this day
}

export function createSkySession({ store, clock, ids }: { store: SkyStore; clock: Clock; ids: IdGenerator }): SkySession {
  const listeners = new Set<() => void>();

  type Loaded = Pick<SkyState, "sky" | "galaxies" | "view" | "journal" | "language" | "storage">;

  function load(state?: SkyState): Loaded {
    const result = store.load();
    if (result.kind === "loaded") {
      const { sky, galaxies = [], view = null, journal = [], language } = result;
      // This tab stays on its galaxy.
      const wanted = result.opened !== undefined ? result.opened : state ? state.view : view;
      return arrange({ sky, galaxies, view, journal, language, storage: "ok" }, wanted);
    }
    if (result.kind === "offline") {
      const stored = result.stored ?? { sky: [], galaxies: [], view: null, journal: [] };
      return arrange({ ...stored, storage: "offline" }, state?.view ?? stored.view);
    }
    if (result.kind === "unreadable") return { sky: [], galaxies: [], view: null, journal: [], storage: "unreadable" };
    // The sky already on screen is kept.
    const { sky, galaxies, view, journal } = state ?? { sky: [], galaxies: [], view: null, journal: [] };
    return { sky, galaxies, view, journal, storage: "unsaved" };
  }

  // Another tab or device may have laid out a different view: not saved, or they would answer each other.
  function arrange(loaded: Loaded, wanted: View): Loaded {
    const view = loaded.galaxies.some(({ id }) => id === wanted) ? wanted : null;
    const isMessy = view !== loaded.view && hasOverlap(galaxy.scopeOf(loaded.sky, view).shown);
    return { ...loaded, view, sky: isMessy ? galaxy.tidyView(loaded.sky, view) : loaded.sky };
  }

  let beforeTidy: Sky | null = null;
  let beforeBulk: Sky = [];
  let state: SkyState = { ...load(), today: clock.today() };

  function publish(patch: Partial<SkyState>) {
    state = { ...state, ...patch, canUndoTidy: beforeTidy !== null || undefined };
    for (const listener of listeners) listener();
  }

  type Change = Partial<Pick<SkyState, "sky" | "galaxies" | "view" | "journal" | "language" | "bulk">>;

  /** Everything to save after this change, which goes into the journal unless it brings its own. */
  function merge(change: Change) {
    const next = { ...state, ...change };
    const now = clock.now();
    return { ...next, journal: change.journal ?? record(state.journal, state.sky, next.sky, () => now) };
  }

  function commit(change: Change) {
    const { sky, galaxies, view, journal, language } = merge(change);
    const isSaved = store.save(sky, galaxies, view, journal, language);
    publish({ bulk: undefined, notice: undefined, ...change, journal, storage: isSaved ? "ok" : "unsaved" });
  }

  function commitDerived(change: Change) {
    const { sky, galaxies, view, journal, language, storage } = merge(change);
    const isSaved = store.saveDerived(sky, galaxies, view, journal, language);
    publish({ bulk: undefined, ...change, journal, storage: storage === "offline" ? storage : isSaved ? "ok" : "unsaved" });
  }

  /** Why nothing can be changed now, if so. */
  function blocked(): { ok: false; error: SessionError } | null {
    if (state.storage === "unreadable") return { ok: false, error: "SKY_UNREADABLE" };
    return state.storage === "offline" ? { ok: false, error: "SKY_OFFLINE" } : null;
  }

  function show(view: View, sky = state.sky): Partial<SkyState> {
    beforeTidy = null; // places of another view
    return { view, sky: galaxy.tidyView(sky, view) };
  }

  // One may have gone in another tab, and an unknown one would make the saved sky unreadable.
  const known = (ids: readonly GalaxyId[]) => ids.filter((id) => state.galaxies.some((g) => g.id === id));

  function putGalaxy(id: GalaxyId, name: string): Outcome<void> {
    const refusal = blocked();
    if (refusal) return refusal;
    const result = galaxy.putGalaxy(state.galaxies, id, name);
    if (!result.ok) return result;
    commit({ galaxies: result.value });
    return { ok: true, value: undefined };
  }

  function apply(change: (sky: Sky, today: IsoDate) => Result<Sky>, bulkOf?: (sky: Sky) => Bulk | undefined): Outcome<void> {
    const refusal = blocked();
    if (refusal) return refusal;
    const result = change(state.sky, clock.today());
    if (!result.ok) return result;
    const sky = galaxy.placeNewcomers(state.sky, result.value, state.view);
    const bulk = bulkOf?.(sky);
    if (bulk) beforeBulk = state.sky;
    commit({ sky, bulk });
    return { ok: true, value: undefined };
  }

  function refreshDay() {
    const today = clock.today();
    if (today !== state.today) publish({ today });
    const sky = goals.checkPlanned(state.sky, today);
    if (sky === state.sky) return;
    // Worked out again at each visit until it is saved: dated from the planned day, not from the visit.
    const now = clock.now();
    const at = ({ markedOn }: goals.Goal) => (markedOn ? new Date(`${markedOn}T00:00`).toISOString() : now);
    commitDerived({ sky, journal: record(state.journal, state.sky, sky, at) });
  }

  function turned(id: GoalId, before: Sky, after: Sky): Bulk {
    const count = after.filter((g, i) => g.done !== before[i]!.done).length;
    return { id, done: after.find((g) => g.id === id)!.done, count };
  }

  // Unsaved work exists on this screen only: another tab must not replace it.
  store.onExternalChange((dropped) => {
    if (state.storage === "unsaved") return;
    beforeTidy = null;
    publish({ ...load(state), bulk: undefined, notice: dropped ?? state.notice });
    refreshDay();
  });
  refreshDay();

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    addGoal(input) {
      const refusal = blocked();
      if (refusal) return refusal;
      const id = ids.next();
      const galaxyIds = input.galaxyIds && known(input.galaxyIds);
      const result = goals.addGoal(state.sky, { ...input, galaxyIds, id });
      if (!result.ok) return result;
      const sky = result.value;
      // The new star may stand where another one was.
      beforeTidy = null;
      const isShown = galaxy.scopeOf(sky, state.view).shown.some((goal) => goal.id === id);
      const added = sky.find((goal) => goal.id === id);
      commit(isShown ? { sky: galaxy.placeNewcomers(state.sky, sky, state.view) } : show(added?.galaxyIds?.[0] ?? null, sky));
      return { ok: true, value: id };
    },
    editGoal: (id, patch) => apply((sky) => goals.editGoal(sky, id, patch)),
    linkGoals: (parentId, childId) => apply((sky, today) => goals.linkGoals(sky, parentId, childId, today)),
    unlinkGoals: (parentId, childId) => apply((sky, today) => goals.unlinkGoals(sky, parentId, childId, today)),
    setDone(id, done) {
      refreshDay(); // the page may have been open since the day before
      const before = state.sky;
      return apply(
        (sky, today) => goals.setDone(sky, id, done, today),
        (sky) => (goals.isSynced(before, id) ? { ...turned(id, before, sky), done } : undefined),
      );
    },
    setDoneOn(id, day) {
      refreshDay();
      const before = state.sky;
      return apply(
        (sky, today) => goals.setDoneOn(sky, id, day, today),
        (sky) => {
          const bulk = turned(id, before, sky);
          return bulk.count > 0 && (!bulk.done || goals.isSynced(before, id)) ? bulk : undefined;
        },
      );
    },
    setFailed: (id, failed) => apply((sky, today) => goals.setFailed(sky, id, failed, today)),
    undoBulk() {
      if (state.bulk) apply(() => ({ ok: true, value: beforeBulk }));
    },
    setSynced: (id, synced) => apply((sky, today) => goals.setSynced(sky, id, synced, today)),
    removeGoal: (id) => apply((sky, today) => goals.removeGoal(sky, id, today)),
    setGalaxies: (id, galaxyIds) =>
      apply((sky) => ({ ok: true, value: galaxy.setGalaxies(sky, new Set([id]), known(galaxyIds)) })),
    shareGalaxies(id) {
      const constellation = galaxy.constellationOf(state.sky, id);
      const galaxyIds = state.sky.find((goal) => goal.id === id)?.galaxyIds ?? [];
      return apply(
        (sky) => ({ ok: true, value: galaxy.setGalaxies(sky, constellation, galaxyIds) }),
        () => ({ id, count: constellation.size }),
      );
    },
    addGalaxy(name) {
      const id = ids.next();
      const outcome = putGalaxy(id, name);
      return outcome.ok ? { ok: true, value: id } : outcome;
    },
    renameGalaxy: (id, name) =>
      state.galaxies.some((g) => g.id === id) ? putGalaxy(id, name) : { ok: false, error: "GALAXY_NOT_FOUND" },
    removeGalaxy(id) {
      const refusal = blocked();
      if (refusal) return refusal;
      if (!state.galaxies.some((g) => g.id === id)) return { ok: false, error: "GALAXY_NOT_FOUND" };
      const sky = galaxy.emptyGalaxy(state.sky, id);
      commit({ sky, galaxies: state.galaxies.filter((g) => g.id !== id), ...(state.view === id && show(null, sky)) });
      return { ok: true, value: undefined };
    },
    setView(view) {
      if (state.storage !== "unreadable" && view !== state.view) commitDerived(show(view));
    },
    prepareViews: () => galaxy.prepareViews(state.sky, [null, ...state.galaxies.map(({ id }) => id)]),
    tidy() {
      apply((sky) => {
        beforeTidy = sky;
        return { ok: true, value: galaxy.tidyView(sky, state.view) };
      });
    },
    undoTidy() {
      const places = new Map(beforeTidy?.map(({ id, x, y }) => [id, { x, y }]));
      beforeTidy = null;
      apply((sky) => ({ ok: true, value: sky.map((g) => ({ ...g, ...places.get(g.id) })) }));
    },
    startOver() {
      if (state.storage === "unreadable") commit({ sky: [] });
    },
    importSky({ sky, galaxies, view, journal, language }) {
      if (state.storage === "offline") return;
      beforeTidy = null;
      commit({ sky, galaxies, view, journal, language: state.language ?? language });
      refreshDay(); // the file may be older than a planned day
    },
    setLanguage(language) {
      if (!blocked() && language !== state.language) commit({ language, bulk: state.bulk });
    },
    refreshDay,
  };
}
