import { withDescendants, type Goal, type GoalId, type Result, type Sky } from "./goal";

export type GalaxyId = string;
/** A named group of goals. Goals hold their galaxies; a constellation is whatever is linked, across galaxies or not. */
export type Galaxy = Readonly<{ id: GalaxyId; name: string }>; // trimmed, 1 to 40 characters, unique whatever the case
export type GalaxyError = "GALAXY_NAME_EMPTY" | "GALAXY_NAME_TOO_LONG" | "GALAXY_NAME_TAKEN" | "GALAXY_NOT_FOUND";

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

export function setGalaxies(sky: Sky, id: GoalId, galaxyIds: readonly GalaxyId[]): Sky {
  return sky.map((goal) => (goal.id === id ? { ...goal, galaxyIds: galaxyIds.length > 0 ? galaxyIds : undefined } : goal));
}

/** Takes every goal out of a galaxy. */
export function emptyGalaxy(sky: Sky, id: GalaxyId): Sky {
  return sky.reduce(
    (next, goal) =>
      goal.galaxyIds?.includes(id) ? setGalaxies(next, goal.id, goal.galaxyIds.filter((g) => g !== id)) : next,
    sky,
  );
}

/** The goals of a galaxy and all that helps them, as a sky of its own: the links that leave it are cut. */
export function skyOf(sky: Sky, id: GalaxyId): Sky {
  const ids = new Set(sky.filter((goal) => goal.galaxyIds?.includes(id)).flatMap((goal) => [...withDescendants(sky, goal.id)]));
  return sky
    .filter((goal) => ids.has(goal.id))
    .map((goal) => (goal.parentIds.every((p) => ids.has(p)) ? goal : { ...goal, parentIds: goal.parentIds.filter((p) => ids.has(p)) }));
}

/** Every goal linked to this one, directly or not, itself included. */
export function constellationOf(sky: Sky, id: GoalId): Set<GoalId> {
  const found = new Set(sky.filter((goal) => goal.id === id));
  // A Set iterator also visits the entries added during the loop.
  for (const goal of found) for (const other of sky) if (areLinked(goal, other)) found.add(other);
  return new Set([...found].map((goal) => goal.id));
}
