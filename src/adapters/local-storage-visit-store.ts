import type { Visits, VisitStore } from "@/application/ports";
import { isDay, type IsoDate } from "@/domain/goal";
import { keyOf } from "./key";

const KEY = keyOf("visits");

type Days = { day: IsoDate; before: IsoDate | null }; // the last day the sky was opened, and the one before it

function parse(raw: string | null): Days | null {
  try {
    const { day, before } = JSON.parse(raw ?? "null") as Partial<Days>;
    return day && isDay(day) ? { day, before: before && isDay(before) && before < day ? before : null } : null;
  } catch {
    return null; // nothing yet, or damaged: like a first visit
  }
}

// `storage` is a function: merely reading window.localStorage can throw. Without it, every visit is the first one.
export const createLocalStorageVisitStore = (storage: () => Storage): VisitStore => ({
  open(today) {
    let visits: Visits = { last: null, isAgain: false };
    try {
      const known = parse(storage().getItem(KEY));
      if (known?.day === today) return { last: known.before, isAgain: true };
      if (known && known.day < today) visits = { last: known.day, isAgain: false }; // a clock set back tells nothing
      storage().setItem(KEY, JSON.stringify({ day: today, before: visits.last } satisfies Days));
    } catch {
      /* blocked, or full: what was read is still told */
    }
    return visits;
  },
});
