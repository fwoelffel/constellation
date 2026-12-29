import { useState } from "react";
import { accomplishedGoals } from "@/domain/galaxy";
import type { Goal, GoalId, Sky } from "@/domain/goal";

/** How long a change takes from one star to the next: the star turns, then a pulse runs up the link. */
export const STEP_MS = 540;

/** Stars, from which fading all of them at once takes longer than a frame. */
export const VAST = 80;

export const linkKey = (parentId: GoalId, childId: GoalId) => `${parentId} ${childId}`;

/** The last time a star was lit, put out or failed since the page was loaded, `time` ms after the change. */
export type Turn = Readonly<{ time: number }>;
/** A pulse of light received from a sub-goal. `count` tells one from the next. */
export type Feed = Readonly<{ count: number; time: number }>;

/**
 * The last goal of a constellation has just been done: the rest of the sky dims, light goes from link to link
 * through the whole of it, then all of it shines at once. Moments are in ms after the change.
 */
export type Feast = Readonly<{
  count: number;
  main: Goal; // the constellation is named after it, as it was then
  start: number;
  step: number; // from one star to the next
  reaches: ReadonlyMap<GoalId, number>; // when the light gets to each star
  chord: number;
  end: number;
}>;

/** A deleted goal, whose star explodes. `ties`: the goals it was linked to. */
export type Gone = Readonly<{ isDone: boolean; ties: readonly GoalId[] }>;

export const COLLAPSE_MS = 180; // the star falls in on itself, then explodes
const EXPLOSIONS = 8; // kept at most: another tab may have deleted everything

const PAUSE_MS = STEP_MS + 120; // the last star has flared, and its pulse has reached its parents
const HUSH_MS = 250;
const ACROSS_MS = 1300; // however long the constellation is
const CHORD_MS = 900;

type Motion = Readonly<{
  sky: Sky;
  previous: Sky | null;
  arrivals: ReadonlyMap<GoalId, number>;
  turns: ReadonlyMap<GoalId, Turn>;
  feeds: ReadonlyMap<GoalId, Feed>;
  fresh: ReadonlySet<string>; // stars and links added since the page was loaded
  born: ReadonlySet<string>; // links added together with their sub-goal: they wait for its star
  feast: Feast | null;
  gone: ReadonlyMap<GoalId, Gone>;
}>;

export const atRest = (sky: Sky): Motion => ({
  sky, previous: null, arrivals: new Map(), turns: new Map(), feeds: new Map(), fresh: new Set(), born: new Set(), feast: null, gone: new Map(),
});

const parts = (sky: Sky) => sky.flatMap(({ id, parentIds }) => [id, ...parentIds.map((p) => linkKey(p, id))]);

function feastFrom(sky: Sky, last: Goal, time: number, count: number): Feast {
  const start = time + PAUSE_MS;
  const depths = new Map([last.id, ...last.parentIds].map((id) => [id, 0]));
  // A Map iterator also visits the entries added during the loop.
  for (const [id, depth] of depths) {
    const near = sky.flatMap((goal) => (goal.id === id ? goal.parentIds : goal.parentIds.includes(id) ? [goal.id] : []));
    for (const other of near) if (!depths.has(other)) depths.set(other, depth + 1);
  }
  const furthest = Math.max(...depths.values());
  const step = Math.min(340, ACROSS_MS / Math.max(1, furthest));
  const reaches = new Map([...depths].map(([id, depth]) => [id, start + HUSH_MS + depth * step]));
  const chord = start + HUSH_MS + furthest * step + 80;
  const main = sky.find(({ id, parentIds }) => parentIds.length === 0 && depths.has(id))!; // links have no cycle
  return { count, main, start, step, reaches, chord, end: chord + CHORD_MS };
}

/** What moves when the sky changes: light, or its end, goes from the bottom up. */
export function moved(motion: Motion, sky: Sky): Motion {
  const before = new Map(motion.sky.map((goal) => [goal.id, goal]));
  const turned = sky.filter(({ id, done, failed }) => {
    const was = before.get(id);
    return was && (was.done !== done || (failed && !was.failed));
  });
  const isTurned = new Set(turned.map((goal) => goal.id));

  const arrivals = new Map<GoalId, number>();
  const arrival = (id: GoalId): number => {
    const found = arrivals.get(id);
    if (found !== undefined) return found;
    const time = Math.max(0, ...turned.filter((g) => g.parentIds.includes(id)).map((g) => arrival(g.id) + STEP_MS));
    arrivals.set(id, time);
    return time;
  };
  for (const { id } of sky) arrival(id);

  // Kept through later changes: a pulse already on its way must not be moved or replayed.
  const turns = new Map(motion.turns);
  const feeds = new Map(motion.feeds);
  for (const { id } of turned) turns.set(id, { time: arrival(id) });
  // Tried again: nothing goes out, it is only back.
  for (const { id, done, failed } of sky) if (!done && !failed && before.get(id)?.failed) turns.delete(id);
  // A parent that lights up has its own flare.
  for (const id of new Set(turned.filter((goal) => goal.done).flatMap((goal) => goal.parentIds))) {
    if (!isTurned.has(id)) feeds.set(id, { count: (feeds.get(id)?.count ?? 0) + 1, time: arrival(id) });
  }

  const known = new Set(parts(motion.sky));
  const fresh = new Set([...motion.fresh, ...parts(sky).filter((part) => !known.has(part))]);
  const born = new Set(parts(sky).filter((part) => motion.born.has(part))); // removed, then put back: not born again
  for (const { id, parentIds } of sky) if (!before.has(id)) for (const parentId of parentIds) born.add(linkKey(parentId, id));

  const accomplished = accomplishedGoals(sky);
  const isUndone = sky === motion.previous;
  const last = isUndone ? null : turned
    .filter((goal) => goal.done && accomplished.has(goal.id))
    .reduce<Goal | null>((latest, goal) => (latest && arrival(latest.id) >= arrival(goal.id) ? latest : goal), null);
  const goesOn = motion.feast && [...motion.feast.reaches.keys()].every((id) => accomplished.has(id));
  const feast = last
    ? feastFrom(sky, last, arrival(last.id), (motion.feast?.count ?? 0) + 1)
    : goesOn ? motion.feast : null;

  const present = new Set(sky.map(({ id }) => id));
  const lost = motion.sky.filter(({ id }) => !present.has(id)).map(({ id, done, parentIds }): [GoalId, Gone] => {
    const children = motion.sky.filter((goal) => goal.parentIds.includes(id)).map((goal) => goal.id);
    return [id, { isDone: done, ties: [...parentIds, ...children] }];
  });
  const gone = new Map([...[...motion.gone].filter(([id]) => !present.has(id)), ...lost].slice(-EXPLOSIONS));
  return { sky, previous: motion.sky, arrivals, turns, feeds, fresh, born, feast, gone };
}

/** Nothing moves on the first render: a loaded sky is at rest. */
export function useSkyMotion(sky: Sky): Motion {
  const [motion, setMotion] = useState(() => atRest(sky));
  if (motion.sky === sky) return motion;
  const next = moved(motion, sky);
  setMotion(next);
  return next;
}
