import * as galaxy from "@/domain/galaxy";
import type { Galaxy, GalaxyError, GalaxyId } from "@/domain/galaxy";
import * as goals from "@/domain/goal";
import type { GoalError, GoalId, IsoDate, Result, Sky } from "@/domain/goal";
import { record, type Journal } from "@/domain/journal";
import type { Clock, Dropped, IdGenerator, Language, SkyStore, StoredSky } from "./ports";

export type SkyState = Readonly<{
  sky: Sky;
  galaxies: readonly Galaxy[];
  journal: Journal; // never shown
  language?: Language; // the one chosen for the interface, if any
  today: IsoDate;
  storage: "ok" | "unreadable" | "unsaved" | "offline"; // offline: shown, but nothing can be changed
  notice?: Dropped; // what was just changed is gone, told until the next change
}>;
export type SessionError = GoalError | GalaxyError | "SKY_UNREADABLE" | "SKY_OFFLINE";
export type Outcome<T> = Result<T, SessionError>;

export interface SkySession {
  getState(): SkyState; // stable reference between changes
  subscribe(listener: () => void): () => void;
  addGoal(input: { title: string; due: IsoDate | null; parentId: GoalId | null }): Outcome<GoalId>;
  editGoal(id: GoalId, patch: { title?: string; due?: IsoDate | null }): Outcome<void>;
  linkGoals(parentId: GoalId, childId: GoalId): Outcome<void>;
  unlinkGoals(parentId: GoalId, childId: GoalId): Outcome<void>;
  setDone(id: GoalId, done: boolean): Outcome<void>;
  setDoneOn(id: GoalId, day: IsoDate | null): Outcome<void>; // may check or uncheck the goal
  setFailed(id: GoalId, failed: boolean): Outcome<void>;
  setSynced(id: GoalId, synced: boolean): Outcome<void>;
  removeGoal(id: GoalId): Outcome<void>;
  setGalaxies(id: GoalId, galaxyIds: readonly GalaxyId[]): Outcome<void>;
  addGalaxy(name: string): Outcome<GalaxyId>;
  renameGalaxy(id: GalaxyId, name: string): Outcome<void>;
  removeGalaxy(id: GalaxyId): Outcome<void>; // its goals stay
  startOver(): void; // a way out of "unreadable": saves an empty sky
  importSky(stored: StoredSky): void; // replaces everything, even an "unreadable" sky, but not a language already chosen
  setLanguage(language: Language): void; // not kept while nothing can be changed
  refreshDay(): void; // re-reads the clock, and checks the goals planned for this day
}

export function createSkySession({ store, clock, ids }: { store: SkyStore; clock: Clock; ids: IdGenerator }): SkySession {
  const listeners = new Set<() => void>();

  type Loaded = Pick<SkyState, "sky" | "galaxies" | "journal" | "language" | "storage">;

  function load(state?: SkyState): Loaded {
    const result = store.load();
    const none = { sky: [], galaxies: [], journal: [] };
    if (result.kind === "loaded") {
      const { sky, galaxies = [], journal = [], language } = result;
      return { sky, galaxies, journal, language, storage: "ok" };
    }
    if (result.kind === "offline") return { ...(result.stored ?? none), storage: "offline" };
    if (result.kind === "unreadable") return { ...none, storage: "unreadable" };
    // The sky already on screen is kept.
    const { sky, galaxies, journal } = state ?? none;
    return { sky, galaxies, journal, storage: "unsaved" };
  }

  let state: SkyState = { ...load(), today: clock.today() };

  function publish(patch: Partial<SkyState>) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }

  /** Everything to save after this change, which goes into the journal unless it brings its own. */
  function merge(change: Partial<StoredSky>): StoredSky {
    const { sky, galaxies, language } = { ...state, ...change };
    const now = clock.now();
    return { sky, galaxies, language, journal: change.journal ?? record(state.journal, state.sky, sky, () => now) };
  }

  function commit(change: Partial<StoredSky>) {
    const stored = merge(change);
    publish({ notice: undefined, ...stored, storage: store.save(stored) ? "ok" : "unsaved" });
  }

  function commitDerived(change: Partial<StoredSky>) {
    const stored = merge(change);
    const isSaved = store.saveDerived(stored);
    publish({ ...stored, storage: state.storage === "offline" ? "offline" : isSaved ? "ok" : "unsaved" });
  }

  /** Why nothing can be changed now, if so. */
  function blocked(): { ok: false; error: SessionError } | null {
    if (state.storage === "unreadable") return { ok: false, error: "SKY_UNREADABLE" };
    return state.storage === "offline" ? { ok: false, error: "SKY_OFFLINE" } : null;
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

  function apply(change: (sky: Sky, today: IsoDate) => Result<Sky>): Outcome<void> {
    const refusal = blocked();
    if (refusal) return refusal;
    const result = change(state.sky, clock.today());
    if (!result.ok) return result;
    commit({ sky: result.value });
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

  // Unsaved work exists on this screen only: another tab must not replace it.
  store.onExternalChange((dropped) => {
    if (state.storage === "unsaved") return;
    publish({ ...load(state), notice: dropped ?? state.notice });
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
      const id = ids.next();
      const outcome = apply((sky) => goals.addGoal(sky, { ...input, id }));
      return outcome.ok ? { ok: true, value: id } : outcome;
    },
    editGoal: (id, patch) => apply((sky) => goals.editGoal(sky, id, patch)),
    linkGoals: (parentId, childId) => apply((sky, today) => goals.linkGoals(sky, parentId, childId, today)),
    unlinkGoals: (parentId, childId) => apply((sky, today) => goals.unlinkGoals(sky, parentId, childId, today)),
    setDone(id, done) {
      refreshDay(); // the page may have been open since the day before
      return apply((sky, today) => goals.setDone(sky, id, done, today));
    },
    setDoneOn(id, day) {
      refreshDay();
      return apply((sky, today) => goals.setDoneOn(sky, id, day, today));
    },
    setFailed: (id, failed) => apply((sky, today) => goals.setFailed(sky, id, failed, today)),
    setSynced: (id, synced) => apply((sky, today) => goals.setSynced(sky, id, synced, today)),
    removeGoal: (id) => apply((sky, today) => goals.removeGoal(sky, id, today)),
    setGalaxies: (id, galaxyIds) =>
      apply((sky) => ({ ok: true, value: galaxy.setGalaxies(sky, id, known(galaxyIds)) })),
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
      commit({ sky: galaxy.emptyGalaxy(state.sky, id), galaxies: state.galaxies.filter((g) => g.id !== id) });
      return { ok: true, value: undefined };
    },
    startOver() {
      if (state.storage === "unreadable") commit({ sky: [] });
    },
    importSky({ sky, galaxies, journal, language }) {
      if (state.storage === "offline") return;
      commit({ sky, galaxies, journal, language: state.language ?? language });
      refreshDay(); // the file may be older than a planned day
    },
    setLanguage(language) {
      if (!blocked() && language !== state.language) commit({ language });
    },
    refreshDay,
  };
}
