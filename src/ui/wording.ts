import type { Dropped } from "@/application/ports";
import type { Bulk, SessionError } from "@/application/sky-session";
import { GALAXY_NAME_MAX } from "@/domain/galaxy";
import { daysUntil, DUE_SOON_DAYS, TITLE_MAX, type DueStatus, type Goal, type IsoDate, type Progress } from "@/domain/goal";

// Only the errors this interface can show.
export const errorText: Partial<Record<SessionError, string>> = {
  TITLE_EMPTY: "Give your goal a title.",
  TITLE_TOO_LONG: `A title cannot be longer than ${TITLE_MAX} characters.`,
  DUE_INVALID: "This date does not exist.",
  DONE_ON_INVALID: "This date does not exist.",
  FAILED_AHEAD: "A goal cannot have failed in the future.",
  GALAXY_NAME_EMPTY: "Give your galaxy a name.",
  GALAXY_NAME_TOO_LONG: `A name cannot be longer than ${GALAXY_NAME_MAX} characters.`,
  GALAXY_NAME_TAKEN: "Another galaxy already has this name.",
  LINK_SELF: "A goal cannot be its own sub-goal.",
  LINK_EXISTS: "These two goals are already linked.",
  SKY_OFFLINE: "Not saved yet: the server could not be reached.",
};

/** Why Safari on a phone cannot take today from the calendar. */
export const doneTodayText = "For today, check “Done”.";

/** What became of a change that the server did not keep. */
export const droppedText: Record<Dropped, string> = {
  outdated: "Your sky has changed on another device. What you just changed was not saved: do it again.",
  failed: "The server could not save what you just changed.",
};

export const offlineText = (hasDropped: boolean) =>
  "Server unreachable: your sky cannot be changed for now. Trying again…" +
  (hasDropped ? " What you just changed was not saved." : "");

/** Why `target` cannot become a sub-goal of `origin`. */
export const linkErrorText = (error: SessionError, target: string, origin: string) =>
  error === "LINK_CYCLE"
    ? `Impossible: “${target}” already depends on “${origin}”. The link would go round in circles.`
    : errorText[error];

const quoted = (goals: readonly Goal[]) =>
  new Intl.ListFormat("en-GB", { type: "conjunction" }).format(goals.map(({ title }) => `“${title}”`));

/** Asked before removing `child` from `parent`: deleting it would also take it from its other parents. */
export function removalQuestion(child: Goal, parent: Goal, otherParents: readonly Goal[], hasChildren: boolean): string {
  const sentences = [`Remove “${child.title}” from “${parent.title}”?`, "You can also delete this goal."];
  if (otherParents.length > 0) sentences.push(`It also serves ${quoted(otherParents)}.`);
  if (hasChildren) sentences.push("Its sub-goals will be kept.");
  return sentences.join(" ");
}

export const progressText = ({ done, failed, total }: Progress) => `${done} of ${total}${failed > 0 ? `, ${failed} failed` : ""}`;

export const bulkText = ({ done, count }: Bulk) =>
  done === undefined
    ? `Same galaxies for ${count} goals.`
    : `${countText(count)} ${done ? "checked" : "unchecked"}.`;

export const countText = (count: number) => (count === 0 ? "Empty" : `${count} goal${count === 1 ? "" : "s"}`);

/** The two types of a goal that has sub-goals. */
export const TYPES = [
  {
    synced: false,
    name: "Free",
    help: "Checked once all its sub-goals are done. You can also check or uncheck it on its own.",
  },
  {
    synced: true,
    name: "Synced",
    help: "Done when all its sub-goals are done, and only then. Checking it checks them all, unchecking it unchecks them all.",
  },
];

const daysText = (days: number) => `${days} day${days === 1 ? "" : "s"}`;

/** Short badge of a due date that stands out (soon or overdue). */
export function dueBadge(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return "Overdue";
  return days === 0 ? "Today" : daysText(days);
}

function dueSentence(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return "overdue";
  if (days === 0) return "due today";
  return `due in ${daysText(days)}`;
}

export const longDate = (day: IsoDate) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(day));

/** Short enough to leave "Done" and "Failed" on one line, whatever the month. */
export const shortDate = (day: IsoDate) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(day));

/** Why a goal with a planned day cannot be checked yet. */
export const plannedText = ({ title, checkOn }: Goal) =>
  `“${title}” has a completion date in the future (${longDate(checkOn!)}). Change or remove this date to check it.`;

/** Why a synced goal cannot be checked over a failed sub-goal. */
export const failedText = ({ title }: Goal) => `“${title}” has failed. Uncheck “Failed” in its card, or remove its link, to check this goal.`;

/** Due date of a notebook row. */
export function dueLine(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return `${daysText(-days)} overdue`;
  if (days === 0) return "Today";
  if (days <= DUE_SOON_DAYS) return `In ${daysText(days)}`;
  return longDate(due);
}

export const stateText = ({ done, failed }: Goal) => (done ? "done" : failed ? "failed" : "to do");

/** Accessible name of a star: title, state, progress and type of a parent, then the due date if it stands out. */
export function starName(goal: Goal, progress: Progress, isParent: boolean, status: DueStatus, today: IsoDate): string {
  const parts = [goal.title, stateText(goal)];
  if (isParent) parts.push(progressText(progress));
  if (isParent && goal.synced) parts.push("synced");
  if (status !== "none") parts.push(dueSentence(goal.due!, today));
  return parts.join(", ");
}

/** Named after its first main star. */
export const accomplishedText = (main: Goal) => `Constellation “${main.title}” accomplished: all its goals are done.`;
