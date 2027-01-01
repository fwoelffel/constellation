import type { DraftStore, Written } from "@/application/ports";

const KEY = "constellation:drafts";

const isText = (value: unknown) => typeof value === "string";
const isWritten = (star: Partial<Written> | null): star is Written =>
  !!star && (star.id === null || isText(star.id)) && [star.title, star.due, star.serves].every(isText);

// Of this tab only: in another one, a star that is still being written here would be written twice.
// `storage` is a function: merely reading window.sessionStorage can throw.
export const createSessionStorageDraftStore = (storage: () => Storage): DraftStore => ({
  load() {
    try {
      const stars: unknown = JSON.parse(storage().getItem(KEY) ?? "[]");
      return Array.isArray(stars) ? stars.filter(isWritten) : [];
    } catch {
      return []; // blocked, or damaged
    }
  },
  save(stars) {
    try {
      if (stars.length > 0) storage().setItem(KEY, JSON.stringify(stars));
      else storage().removeItem(KEY);
    } catch {
      /* blocked, or full: they last as long as the page */
    }
  },
});
