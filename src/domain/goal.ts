import { placeStar } from "./layout";

export type GoalId = string;
export type IsoDate = string; // "YYYY-MM-DD", a local calendar day
export type Goal = Readonly<{
  id: GoalId;
  title: string; // trimmed, 1 to 60 characters
  due: IsoDate | null;
  done: boolean; // its own state, parent or not
  doneOn?: IsoDate; // the day it was achieved, or failed, chosen by hand; may be set before the goal is checked
  markedOn?: IsoDate; // the day it was checked, or marked as failed; never shown. Absent on goals marked before this field
  checkOn?: IsoDate; // the day it will check itself; only on a goal neither done nor failed
  failed?: true; // given up, until it is tried again or checked; never on a done goal
  synced?: boolean; // done exactly when all its sub-goals are; no effect without sub-goals. Absent: free
  parentIds: readonly GoalId[]; // distinct; empty = main star
  galaxyIds?: readonly string[]; // distinct; absent: in no galaxy
  x: number; // star centre, px in the logical sky
  y: number;
}>;
export type Sky = readonly Goal[]; // creation order

export type GoalError =
  | "TITLE_EMPTY" | "TITLE_TOO_LONG" | "DUE_INVALID" | "GOAL_NOT_FOUND"
  | "DONE_ON_INVALID" | "CHECK_PLANNED" | "CHECK_FAILED" | "FAILED_AHEAD"
  | "LINK_SELF" | "LINK_EXISTS" | "LINK_CYCLE" | "LINK_NOT_FOUND";
export type Result<T, E = GoalError> = { ok: true; value: T } | { ok: false; error: E };

export const TITLE_MAX = 60;
export const DUE_SOON_DAYS = 30;

const ok = (value: Sky): Result<Sky> => ({ ok: true, value });
const fail = (error: GoalError): Result<Sky> => ({ ok: false, error });
const find = (sky: Sky, id: GoalId) => sky.find((g) => g.id === id);
const update = (sky: Sky, id: GoalId, patch: Partial<Goal>): Sky =>
  sky.map((g) => (g.id === id ? { ...g, ...patch } : g));

export function titleError(title: string): GoalError | null {
  if (title === "") return "TITLE_EMPTY";
  return [...title].length > TITLE_MAX ? "TITLE_TOO_LONG" : null;
}

// The round trip rejects days that Date would roll over, such as 2027-02-30.
export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export function addGoal(
  sky: Sky,
  // A sub-goal goes where its parent is, unless told otherwise.
  input: { id: GoalId; title: string; due: IsoDate | null; parentId: GoalId | null; galaxyIds?: readonly string[] },
): Result<Sky> {
  const { id, due, parentId } = input;
  const title = input.title.trim();
  const error = titleError(title);
  if (error) return fail(error);
  if (due !== null && !isDay(due)) return fail("DUE_INVALID");
  const parent = parentId === null ? undefined : find(sky, parentId);
  if (parentId !== null && !parent) return fail("GOAL_NOT_FOUND");
  const galaxyIds = input.galaxyIds ?? parent?.galaxyIds ?? [];
  const parentIds = parentId === null ? [] : [parentId];
  const goal: Goal = { id, title, due, done: false, parentIds, ...(galaxyIds.length > 0 && { galaxyIds }), ...placeStar(sky, parentId) };
  const next = [...sky, goal];
  // A synced parent is no longer done above a goal that is not.
  return ok(parentId !== null && isSynced(next, parentId) ? uncheck(next, parentId) : next);
}

export function editGoal(sky: Sky, id: GoalId, patch: { title?: string; due?: IsoDate | null }): Result<Sky> {
  const goal = find(sky, id);
  if (!goal) return fail("GOAL_NOT_FOUND");
  const title = patch.title === undefined ? goal.title : patch.title.trim();
  const due = patch.due === undefined ? goal.due : patch.due;
  const error = titleError(title);
  if (error) return fail(error);
  if (due !== null && !isDay(due)) return fail("DUE_INVALID");
  return ok(update(sky, id, { title, due }));
}

// The goal itself and every goal below it, each once.
export function withDescendants(sky: Sky, id: GoalId): Set<GoalId> {
  const found = new Set([id]);
  // A Set iterator also visits the entries added during the loop.
  for (const parent of found) {
    for (const g of sky) if (g.parentIds.includes(parent)) found.add(g.id);
  }
  return found;
}

export function linkGoals(sky: Sky, parentId: GoalId, childId: GoalId, today: IsoDate): Result<Sky> {
  const child = find(sky, childId);
  if (!child || !find(sky, parentId)) return fail("GOAL_NOT_FOUND");
  if (parentId === childId) return fail("LINK_SELF");
  if (child.parentIds.includes(parentId)) return fail("LINK_EXISTS");
  if (withDescendants(sky, childId).has(parentId)) return fail("LINK_CYCLE");
  return ok(settle(update(sky, childId, { parentIds: [...child.parentIds, parentId] }), parentId, today));
}

export function unlinkGoals(sky: Sky, parentId: GoalId, childId: GoalId, today: IsoDate): Result<Sky> {
  const child = find(sky, childId);
  if (!child || !find(sky, parentId)) return fail("GOAL_NOT_FOUND");
  if (!child.parentIds.includes(parentId)) return fail("LINK_NOT_FOUND");
  return ok(settle(update(sky, childId, { parentIds: child.parentIds.filter((p) => p !== parentId) }), parentId, today));
}

const untried = { failed: undefined, doneOn: undefined, markedOn: undefined }; // the day it failed goes with the failure

// Checking the last missing sub-goal also checks its parent, and so on upwards. A parent
// already done stops the climb: nothing changes for the goals above it. A free one waits for its planned day, and
// a failed one stays so. Every goal this turns done is marked on that `day`.
function check(sky: Sky, id: GoalId, day: IsoDate): Sky {
  const goal = find(sky, id);
  if (!goal || goal.done) return sky;
  return goal.parentIds.reduce((next, parentId) => {
    const { done, total } = progressOf(next, parentId);
    const parent = find(next, parentId);
    const waits = parent?.failed || (parent?.checkOn && !isSynced(next, parentId));
    return done === total && !waits ? check(next, parentId, day) : next;
  }, update(sky, id, { done: true, checkOn: undefined, ...(goal.failed && untried), markedOn: day }));
}

// Unchecking a goal also unchecks the synced goals above it, never the free ones.
function uncheck(sky: Sky, id: GoalId): Sky {
  const goal = find(sky, id);
  if (!goal?.done) return sky;
  return goal.parentIds.reduce(
    (next, parentId) => (isSynced(next, parentId) ? uncheck(next, parentId) : next),
    update(sky, id, { done: false, doneOn: undefined, markedOn: undefined }),
  );
}

// A synced goal takes its sub-goals along, down to the free ones included.
function takenAlong(sky: Sky, id: GoalId): Set<GoalId> {
  const found = new Set([id]);
  for (const parent of found) {
    if (!isSynced(sky, parent)) continue;
    for (const g of sky) if (g.parentIds.includes(parent)) found.add(g.id);
  }
  return found;
}

export function setDone(sky: Sky, id: GoalId, done: boolean, today: IsoDate): Result<Sky> {
  if (!find(sky, id)) return fail("GOAL_NOT_FOUND");
  if (done && plannedAhead(sky, id)) return fail("CHECK_PLANNED");
  if (done && failedBelow(sky, id)) return fail("CHECK_FAILED");
  return ok([...takenAlong(sky, id)].reduce((next, taken) => (done ? check(next, taken, today) : uncheck(next, taken)), sky));
}

/** The first goal that checking `id` would check before its planned day. */
export function plannedAhead(sky: Sky, id: GoalId): Goal | undefined {
  const taken = takenAlong(sky, id);
  return sky.find((g) => g.checkOn && taken.has(g.id));
}

/** The first failed goal that checking `id` would check along with it. */
export function failedBelow(sky: Sky, id: GoalId): Goal | undefined {
  const taken = takenAlong(sky, id);
  return sky.find((g) => g.failed && g.id !== id && taken.has(g.id));
}

/** Only this goal fails: its sub-goals keep their state, and a parent is never lit by a failure. */
export function setFailed(sky: Sky, id: GoalId, failed: boolean, today: IsoDate): Result<Sky> {
  const goal = find(sky, id);
  if (!goal) return fail("GOAL_NOT_FOUND");
  if (failed === (goal.failed ?? false)) return ok(sky);
  if (failed) return ok(update(uncheck(sky, id), id, { failed, checkOn: undefined, markedOn: today }));
  return ok(settle(update(sky, id, untried), id, today));
}

/**
 * A past day only dates the goal, today also checks it, and a future day will check it: until then it is not done.
 * On a failed goal it is the day it failed: never a future one, and it checks nothing.
 */
export function setDoneOn(sky: Sky, id: GoalId, day: IsoDate | null, today: IsoDate): Result<Sky> {
  const goal = find(sky, id);
  if (!goal) return fail("GOAL_NOT_FOUND");
  if (day !== null && !isDay(day)) return fail("DONE_ON_INVALID");
  if (goal.failed) return day !== null && day > today ? fail("FAILED_AHEAD") : ok(update(sky, id, { doneOn: day ?? undefined }));
  const undated = update(sky, id, { doneOn: undefined, checkOn: undefined });
  if (day === null) return ok(undated);
  const isFuture = day > today;
  const turns = goal.done ? isFuture : day === today;
  const result = turns ? setDone(undated, id, !goal.done, today) : ok(undated);
  return result.ok ? ok(update(result.value, id, isFuture ? { checkOn: day } : { doneOn: day })) : result;
}

/** Checks the goals whose planned day has come, as if on that day, or forgets it if a failed sub-goal is in the way. The same sky if there are none. */
export function checkPlanned(sky: Sky, today: IsoDate): Sky {
  return sky
    .filter((g) => g.checkOn && g.checkOn <= today)
    .sort((a, b) => a.checkOn!.localeCompare(b.checkOn!))
    .reduce((next, { id, checkOn }) => failedBelow(next, id)
      ? update(next, id, { checkOn: undefined })
      : update([...takenAlong(next, id)].reduce((lit, taken) => check(lit, taken, checkOn!), next), id, { doneOn: checkOn }), sky);
}

// To call when the sub-goals of `id` are no longer the same: a synced goal follows them, unless it has failed.
function settle(sky: Sky, id: GoalId, today: IsoDate): Sky {
  if (!isSynced(sky, id) || find(sky, id)?.failed) return sky;
  const { done, total } = progressOf(sky, id);
  return done === total ? check(sky, id, today) : uncheck(sky, id);
}

export function setSynced(sky: Sky, id: GoalId, synced: boolean, today: IsoDate): Result<Sky> {
  if (!find(sky, id)) return fail("GOAL_NOT_FOUND");
  return ok(settle(update(sky, id, { synced: synced || undefined }), id, today));
}

export function removeGoal(sky: Sky, id: GoalId, today: IsoDate): Result<Sky> {
  const goal = find(sky, id);
  if (!goal) return fail("GOAL_NOT_FOUND");
  const rest = sky
    .filter((g) => g.id !== id)
    .map((g) => (g.parentIds.includes(id) ? { ...g, parentIds: g.parentIds.filter((p) => p !== id) } : g));
  return ok(goal.parentIds.reduce<Sky>((next, parentId) => settle(next, parentId, today), rest));
}

export type Progress = { done: number; failed: number; total: number }; // direct sub-goals; leaf: 0 of 0

export function isLeaf(sky: Sky, id: GoalId): boolean {
  return !sky.some((g) => g.parentIds.includes(id));
}

export function isSynced(sky: Sky, id: GoalId): boolean {
  return find(sky, id)?.synced === true && !isLeaf(sky, id);
}

export function progressOf(sky: Sky, id: GoalId): Progress {
  const children = sky.filter((g) => g.parentIds.includes(id));
  return { done: children.filter((g) => g.done).length, failed: children.filter((g) => g.failed).length, total: children.length };
}

export type DueStatus = "none" | "soon" | "overdue";

export function dueStatusOf(sky: Sky, id: GoalId, today: IsoDate): DueStatus {
  const goal = find(sky, id);
  if (!goal?.due || goal.done || goal.failed) return "none";
  const days = daysUntil(goal.due, today);
  if (days < 0) return "overdue";
  return days <= DUE_SOON_DAYS ? "soon" : "none";
}

export type Agenda = Record<"overdue" | "soon" | "next", Goal[]>;

/** What to look at now. `kept` goals stay listed once done, so that a row does not vanish under the pointer. */
export function agendaOf(sky: Sky, today: IsoDate, kept: ReadonlySet<GoalId>): Agenda {
  const agenda: Agenda = { overdue: [], soon: [], next: [] };
  const byDue = [...sky].sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  for (const goal of byDue) {
    if (goal.failed || (goal.done && !kept.has(goal.id))) continue;
    const status = dueStatusOf([{ ...goal, done: false }], goal.id, today);
    const { done, failed, total } = progressOf(sky, goal.id);
    if (status !== "none") agenda[status].push(goal);
    // Once the rest has failed, a free parent is left to decide on. A synced one cannot be checked.
    else if (goal.done || (done + failed === total && !isSynced(sky, goal.id))) agenda.next.push(goal);
  }
  return agenda;
}

// Date-only strings parse as UTC midnight, so daylight saving never shifts the count.
export function daysUntil(due: IsoDate, today: IsoDate): number {
  return (Date.parse(due) - Date.parse(today)) / 86_400_000;
}
