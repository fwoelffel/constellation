import type { StoredSky } from "@/application/ports";
import { galaxyNameError, type Galaxy } from "@/domain/galaxy";
import { isDay, titleError, withDescendants, type Goal, type Sky } from "@/domain/goal";

// A star absurdly far away would make the search for a free place run almost forever.
const MAX_POSITION = 100_000;
const isPosition = (value: unknown): value is number =>
  typeof value === "number" && value >= 0 && value <= MAX_POSITION;

// Keeps the known fields only.
function parseGalaxies(raw: unknown): Galaxy[] | null {
  if (!Array.isArray(raw)) return null;
  const galaxies: Galaxy[] = [];
  for (const item of raw) {
    const { id, name } = (item ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || galaxies.some((galaxy) => galaxy.id === id)) return null;
    if (typeof name !== "string" || name !== name.trim() || galaxyNameError(galaxies, name)) return null;
    galaxies.push({ id, name });
  }
  return galaxies;
}

const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === "string") && new Set(value).size === value.length;

const isOptionalDay = (value: unknown): value is string | undefined =>
  value === undefined || (typeof value === "string" && isDay(value));

function parseGoal(raw: unknown): Goal | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { id, title, due, done, doneOn, markedOn, checkOn, failed, synced, parentIds, galaxyIds, x, y } = raw as Record<string, unknown>;
  if (typeof id !== "string") return null;
  if (typeof title !== "string" || title !== title.trim() || titleError(title)) return null;
  if (due !== null && (typeof due !== "string" || !isDay(due))) return null;
  if (typeof done !== "boolean") return null;
  if (!isOptionalDay(doneOn) || !isOptionalDay(markedOn) || !isOptionalDay(checkOn)) return null;
  if (failed !== undefined && typeof failed !== "boolean") return null;
  if (synced !== undefined && typeof synced !== "boolean") return null;
  if (!isIdList(parentIds) || !(galaxyIds === undefined || isIdList(galaxyIds))) return null;
  if (!isPosition(x) || !isPosition(y)) return null;
  return {
    id, title, due, done, ...(doneOn && { doneOn }), ...((done || failed) && markedOn && { markedOn }),
    ...(!done && !failed && checkOn && { checkOn }), ...(!done && failed && { failed }), ...(synced && { synced }),
    parentIds, ...(galaxyIds && { galaxyIds }), x, y,
  };
}

function isValidGraph(sky: Sky): boolean {
  const ids = new Set(sky.map((g) => g.id));
  if (ids.size !== sky.length) return false;
  return sky.every((g) => {
    if (!g.parentIds.every((p) => ids.has(p))) return false;
    const below = withDescendants(sky, g.id);
    return !g.parentIds.some((p) => below.has(p)); // a parent below its child is a cycle
  });
}

export const formatSky = ({ sky, galaxies, view }: StoredSky): string =>
  JSON.stringify({
    version: 1,
    goals: sky,
    ...(galaxies.length > 0 && { galaxies }),
    ...(view !== null && { view }),
  });

export function parseSky(raw: string): StoredSky | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const { version, goals, galaxies: rawGalaxies = [], view } = (data ?? {}) as Record<string, unknown>;
  if (version !== 1 || !Array.isArray(goals)) return null;
  const sky = goals.map(parseGoal);
  const galaxies = parseGalaxies(rawGalaxies);
  if (!galaxies || !sky.every((g) => g !== null) || !isValidGraph(sky)) return null;
  const known = new Set(galaxies.map((galaxy) => galaxy.id));
  if (!sky.every((g) => (g.galaxyIds ?? []).every((id) => known.has(id)))) return null;
  return { sky, galaxies, view: typeof view === "string" && known.has(view) ? view : null };
}
