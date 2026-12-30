import i18next from "i18next";
import type { Dropped } from "@/application/ports";
import type { Bulk, SessionError } from "@/application/sky-session";
import { GALAXY_NAME_MAX } from "@/domain/galaxy";
import { daysUntil, DUE_SOON_DAYS, TITLE_MAX, type DueStatus, type Goal, type IsoDate, type Progress } from "@/domain/goal";
import { firstOfMonth, locale, quote, t } from "./language";
import type en from "./locales/en.json";

/** Only the errors this interface can show have words. */
const hasWords = (error: SessionError): error is SessionError & keyof typeof en.errors => i18next.exists(`errors.${error}`);
export const errorText = (error: SessionError) =>
  hasWords(error) ? t(`errors.${error}`, { max: error === "TITLE_TOO_LONG" ? TITLE_MAX : GALAXY_NAME_MAX }) : undefined;

/** Why Safari on a phone cannot take today from the calendar. */
export const doneTodayText = () => t("goal.doneToday");

/** What became of a change that the server did not keep. */
export const droppedText = (dropped: Dropped) => t(dropped === "outdated" ? "sky.outdated" : "sky.refused");

export const offlineText = (hasDropped: boolean) => t(hasDropped ? "sky.offlineDropped" : "sky.offline");

/** Why `target` cannot become a sub-goal of `origin`. */
export const linkErrorText = (error: SessionError, target: string, origin: string) =>
  error === "LINK_CYCLE" ? t("link.cycle", { target, origin }) : errorText(error);

export const quoted = (titles: readonly string[]) =>
  new Intl.ListFormat(locale(), { type: "conjunction" }).format(titles.map(quote));

/** Asked before removing `child` from `parent`: deleting it would also take it from its other parents. */
export function removalQuestion(child: Goal, parent: Goal, otherParents: readonly Goal[], hasChildren: boolean): string {
  const sentences = [t("link.remove", { child: child.title, parent: parent.title }), t("link.orDelete")];
  if (otherParents.length > 0) sentences.push(t("link.alsoServes", { others: quoted(otherParents.map(({ title }) => title)) }));
  if (hasChildren) sentences.push(t("link.keepsChildren"));
  return sentences.join(" ");
}

export const failedCountText = (failed: number) => (failed > 0 ? t("goal.failedCount", { count: failed }) : "");

export const progressText = ({ done, failed, total }: Progress) => t("goal.count", { done, total }) + failedCountText(failed);

export const bulkText = ({ done, count }: Bulk) =>
  done === undefined ? t("goal.sameGalaxies", { number: count }) : t(done ? "goal.checked" : "goal.unchecked", { count });

export const countText = (count: number) => t("galaxy.goals", { count });

/** The two types of a goal that has sub-goals. */
export const typesText = () => [
  { synced: false, name: t("goal.free"), help: t("goal.freeHelp") },
  { synced: true, name: t("goal.synced"), help: t("goal.syncedHelp") },
];

/** Short badge of a due date that stands out (soon or overdue). */
export function dueBadge(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return t("due.overdue");
  return days === 0 ? t("due.today") : t("due.badge", { count: days });
}

function dueSentence(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return t("star.overdue");
  return days === 0 ? t("star.dueToday") : t("star.dueIn", { count: days });
}

const writeDate = (day: IsoDate, dateStyle: "long" | "medium") =>
  firstOfMonth(new Intl.DateTimeFormat(locale(), { dateStyle, timeZone: "UTC" }).format(new Date(day)));

export const longDate = (day: IsoDate) => writeDate(day, "long");

/** Short enough to leave "Done" and "Failed" on one line, whatever the month. */
export const shortDate = (day: IsoDate) => writeDate(day, "medium");

/** Why a goal with a planned day cannot be checked yet. */
export const plannedText = ({ title, checkOn }: Goal) => t("goal.planned", { title, day: longDate(checkOn!) });

/** Why a synced goal cannot be checked over a failed sub-goal. */
export const failedText = ({ title }: Goal) => t("goal.hasFailed", { title });

/** Due date of a notebook row. */
export function dueLine(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return t("due.late", { count: -days });
  if (days === 0) return t("due.today");
  return days <= DUE_SOON_DAYS ? t("due.in", { count: days }) : longDate(due);
}

export const stateText = ({ done, failed }: Goal) => t(done ? "star.done" : failed ? "star.failed" : "star.toDo");

/** Accessible name of a star: title, state, progress and type of a parent, then the due date if it stands out. */
export function starName(goal: Goal, progress: Progress, isParent: boolean, status: DueStatus, today: IsoDate): string {
  const parts = [goal.title, stateText(goal)];
  if (isParent) parts.push(progressText(progress));
  if (isParent && goal.synced) parts.push(t("star.synced"));
  if (status !== "none") parts.push(dueSentence(goal.due!, today));
  return parts.join(", ");
}

/** Named after its first main star. */
export const accomplishedText = ({ title }: Goal) => t("goal.accomplished", { title });
