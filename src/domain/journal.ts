import type { Goal, GoalId, Sky } from "./goal";

// Neither the place of a star, which means nothing, nor `markedOn`, which `at` already tells.
export const SINGLE_FIELDS = ["title", "due", "done", "doneOn", "checkOn", "failed", "synced"] as const;
export const LIST_FIELDS = ["parentIds", "galaxyIds"] as const;
type ListField = (typeof LIST_FIELDS)[number];
export type EntryField = (typeof SINGLE_FIELDS)[number] | ListField;
export type EntryValue = string | true;

/**
 * One field of a goal went from a value to another; absent: none, or not done. A list has one entry for each identifier
 * that came or went. A title that comes from nothing is the creation of the goal.
 */
export type Entry = Readonly<{ at: string; id: GoalId; field: EntryField; from?: EntryValue; to?: EntryValue }>; // `at`: ISO 8601, UTC
/** What happened to the goals of the sky, in the order it was noted. The sky never depends on it. */
export type Journal = readonly Entry[];

const SLIP_MS = 10 * 60_000; // a change taken back sooner was a slip

const isList = (field: EntryField): field is ListField => (LIST_FIELDS as readonly string[]).includes(field);

function changesOf(before: Goal | undefined, after: Goal, at: string): Entry[] {
  const { id } = after;
  const single = SINGLE_FIELDS.flatMap((field): Entry[] => {
    const from = before?.[field] || undefined;
    const to = after[field] || undefined;
    return from === to ? [] : [{ at, id, field, ...(from && { from }), ...(to && { to }) }];
  });
  const lists = LIST_FIELDS.flatMap((field): Entry[] => {
    const old = before?.[field] ?? [];
    const now = after[field] ?? [];
    return [
      ...old.filter((other) => !now.includes(other)).map((from) => ({ at, id, field, from })),
      ...now.filter((other) => !old.includes(other)).map((to) => ({ at, id, field, to })),
    ];
  });
  return [...single, ...lists];
}

/** Adds the entry, or removes the one it takes back. */
function note(journal: Journal, entry: Entry): Journal {
  const { at, id, field, from, to } = entry;
  const last = journal.findLastIndex(
    (e) => e.id === id && e.field === field && (!isList(field) || (e.from ?? e.to) === (from ?? to)),
  );
  const previous = journal[last];
  const isSlip = previous?.from === to && previous?.to === from && Math.abs(Date.parse(at) - Date.parse(previous!.at)) < SLIP_MS;
  return isSlip ? journal.toSpliced(last, 1) : [...journal, entry];
}

/** Notes what differs between two skies, `at` telling when each goal changed. A goal that is gone takes its history with it, its links included. */
export function record(journal: Journal, before: Sky, after: Sky, at: (goal: Goal) => string): Journal {
  const old = new Map(before.map((goal) => [goal.id, goal]));
  const ids = new Set(after.map(({ id }) => id));
  return after
    .flatMap((goal) => changesOf(old.get(goal.id), goal, at(goal)))
    .reduce(note, journal)
    .filter(({ id, field, from, to }) => ids.has(id) && (field !== "parentIds" || ids.has((from ?? to) as GoalId)));
}
