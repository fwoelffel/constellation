import i18next from "i18next";
import type { Dropped } from "@/application/ports";
import type { SessionError } from "@/application/sky-session";
import { GALAXY_NAME_MAX } from "@/domain/galaxy";
import { daysUntil, DUE_SOON_DAYS, TITLE_MAX, type DueStatus, type Goal, type IsoDate, type Progress } from "@/domain/goal";
import { firstOfMonth, locale, quote, t } from "./language";
import type en from "./locales/en.json";

/** Only the errors this interface can show have words. */
const hasWords = (error: SessionError): error is SessionError & keyof typeof en.errors => i18next.exists(`errors.${error}`);
export const errorText = (error: SessionError) =>
  hasWords(error) ? t(`errors.${error}`, { max: error === "TITLE_TOO_LONG" ? TITLE_MAX : GALAXY_NAME_MAX }) : undefined;

/** What became of a change that the server did not keep. */
export const droppedText = (dropped: Dropped) => t(dropped === "outdated" ? "sky.outdated" : "sky.refused");

export const quoted = (titles: readonly string[]) =>
  new Intl.ListFormat(locale(), { type: "conjunction" }).format(titles.map(quote));

const progressText = ({ done, failed, total }: Progress) =>
  t("goal.count", { done, total }) + (failed > 0 ? t("goal.failedCount", { count: failed }) : "");

function dueSentence(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return t("star.overdue");
  return days === 0 ? t("star.dueToday") : t("star.dueIn", { count: days });
}

// Making one takes longer than the rest of a sentence, and a sky asks for hundreds of dates.
const formats = new Map<string, Intl.DateTimeFormat>();
export function dayText(day: IsoDate, options: Intl.DateTimeFormatOptions): string {
  const key = locale() + JSON.stringify(options);
  const format = formats.get(key) ?? new Intl.DateTimeFormat(locale(), { ...options, timeZone: "UTC" });
  formats.set(key, format);
  return firstOfMonth(format.format(new Date(day)));
}
export const longDate = (day: IsoDate) => dayText(day, { dateStyle: "long" });

/** How far a due date is. */
export function dueLine(due: IsoDate, today: IsoDate): string {
  const days = daysUntil(due, today);
  if (days < 0) return t("due.late", { count: -days });
  if (days === 0) return t("due.today");
  return days <= DUE_SOON_DAYS ? t("due.in", { count: days }) : longDate(due);
}

const stateText = ({ done, failed }: Goal) => t(done ? "star.done" : failed ? "star.failed" : "star.toDo");

/** Accessible name of a star: title, state, progress and type of a parent, then the due date if it stands out. */
export function starName(goal: Goal, progress: Progress, isParent: boolean, status: DueStatus, today: IsoDate): string {
  const parts = [goal.title, stateText(goal)];
  if (isParent) parts.push(progressText(progress));
  if (isParent && goal.synced) parts.push(t("star.synced"));
  if (status !== "none") parts.push(dueSentence(goal.due!, today));
  return parts.join(", ");
}
