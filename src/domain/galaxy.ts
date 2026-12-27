import { type Goal, type GoalId, type Result, type Sky } from "./goal";
import { girthsOf, placeStar, prepareTidy, tidy } from "./layout";

export type GalaxyId = string;
/** A named group of goals. Goals hold their galaxies; a constellation is whatever is linked, across galaxies or not. */
export type Galaxy = Readonly<{ id: GalaxyId; name: string }>; // trimmed, 1 to 40 characters, unique whatever the case
export type GalaxyError = "GALAXY_NAME_EMPTY" | "GALAXY_NAME_TOO_LONG" | "GALAXY_NAME_TAKEN" | "GALAXY_NOT_FOUND";
export type View = GalaxyId | null; // null: the whole sky

export const GALAXY_NAME_MAX = 40;

const areLinked = (a: Goal, b: Goal) => a.parentIds.includes(b.id) || b.parentIds.includes(a.id);
const key = (name: string) => name.toLowerCase();

export function galaxyNameError(galaxies: readonly Galaxy[], name: string): GalaxyError | null {
  if (name === "") return "GALAXY_NAME_EMPTY";
  if ([...name].length > GALAXY_NAME_MAX) return "GALAXY_NAME_TOO_LONG";
  return galaxies.some((galaxy) => key(galaxy.name) === key(name)) ? "GALAXY_NAME_TAKEN" : null;
}

/** Adds the galaxy, or renames the one that has this id. */
export function putGalaxy(galaxies: readonly Galaxy[], id: GalaxyId, rawName: string): Result<readonly Galaxy[], GalaxyError> {
  const name = rawName.trim();
  const error = galaxyNameError(galaxies.filter((galaxy) => galaxy.id !== id), name);
  if (error) return { ok: false, error };
  const isKnown = galaxies.some((galaxy) => galaxy.id === id);
  return { ok: true, value: isKnown ? galaxies.map((g) => (g.id === id ? { id, name } : g)) : [...galaxies, { id, name }] };
}

export function setGalaxies(sky: Sky, ids: ReadonlySet<GoalId>, galaxyIds: readonly GalaxyId[]): Sky {
  return sky.map((goal) => (ids.has(goal.id) ? { ...goal, galaxyIds: galaxyIds.length > 0 ? galaxyIds : undefined } : goal));
}

/** Takes every goal out of a galaxy. */
export function emptyGalaxy(sky: Sky, id: GalaxyId): Sky {
  return sky.reduce(
    (next, goal) =>
      goal.galaxyIds?.includes(id) ? setGalaxies(next, new Set([goal.id]), goal.galaxyIds.filter((g) => g !== id)) : next,
    sky,
  );
}

/** Every goal linked to this one, directly or not, itself included. */
export function constellationOf(sky: Sky, id: GoalId): Set<GoalId> {
  const found = new Set(sky.filter((goal) => goal.id === id));
  // A Set iterator also visits the entries added during the loop.
  for (const goal of found) for (const other of sky) if (areLinked(goal, other)) found.add(other);
  return new Set([...found].map((goal) => goal.id));
}

/** What a goal serves and what serves it, directly or not, itself included: how many links away each one is. */
export function lineageOf(sky: Sky, id: GoalId): ReadonlyMap<GoalId, number> {
  const steps = new Map([[id, 0]]);
  for (const nextTo of [
    (of: GoalId) => sky.find((goal) => goal.id === of)?.parentIds ?? [],
    (of: GoalId) => sky.filter((goal) => goal.parentIds.includes(of)).map((goal) => goal.id),
  ]) {
    const way = new Map([[id, 0]]);
    // A Map iterator also visits the entries added during the loop.
    for (const [of, step] of way) for (const other of nextTo(of)) if (!way.has(other)) way.set(other, step + 1);
    for (const [other, step] of way) steps.set(other, step);
  }
  return steps;
}

/** The goals of the constellations that have nothing left to do. A star alone is not a constellation. */
export function accomplishedGoals(sky: Sky): ReadonlySet<GoalId> {
  const waiting = new Set<GoalId>();
  for (const { id, done } of sky) {
    if (!done && !waiting.has(id)) for (const other of constellationOf(sky, id)) waiting.add(other);
  }
  const linked = new Set(sky.flatMap((goal) => (goal.parentIds.length > 0 ? [goal.id, ...goal.parentIds] : [])));
  return new Set(sky.filter(({ id }) => linked.has(id) && !waiting.has(id)).map(({ id }) => id));
}

export type Scope = Readonly<{
  shown: Sky;
  ghosts: ReadonlySet<GoalId>; // shown only because they are linked to a goal of the galaxy
}>;

export function scopeOf(sky: Sky, view: View): Scope {
  if (view === null) return { shown: sky, ghosts: new Set() };
  const members = sky.filter((goal) => goal.galaxyIds?.includes(view));
  const ghosts = new Set(
    sky.filter((goal) => !members.includes(goal) && members.some((member) => areLinked(goal, member))).map(({ id }) => id),
  );
  return { shown: sky.filter((goal) => members.includes(goal) || ghosts.has(goal.id)), ghosts };
}

/** Lays out what is shown. Hidden stars keep places that mean nothing here: each view is laid out when it opens. */
export function tidyView(sky: Sky, view: View): Sky {
  const points = tidy(scopeOf(sky, view).shown, girthsOf(sky));
  return sky.map((goal) => ({ ...goal, ...points.get(goal.id) }));
}

/** Lays out the views ahead of time, a few milliseconds per call, so that they open at once. False when all are ready. */
export function prepareViews(sky: Sky, views: readonly View[]): boolean {
  const girths = girthsOf(sky);
  return views.some((view) => prepareTidy(scopeOf(sky, view).shown, girths));
}

/** A change may reveal stars whose place is already taken in this view: they get a free one. */
export function placeNewcomers(before: Sky, after: Sky, view: View): Sky {
  if (view === null) return after;
  const seen = new Set(scopeOf(before, view).shown.map(({ id }) => id));
  const { shown } = scopeOf(after, view);
  const placed = shown.filter(({ id }) => seen.has(id));
  const girths = girthsOf(after);
  for (const star of shown) {
    if (seen.has(star.id)) continue;
    const neighbour = placed.find((other) => areLinked(star, other));
    placed.push({ ...star, ...placeStar(placed, neighbour?.id ?? null, star.id, girths) });
  }
  const byId = new Map(placed.map((star) => [star.id, star]));
  return after.map((goal) => byId.get(goal.id) ?? goal);
}
