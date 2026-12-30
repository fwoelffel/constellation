import type { SeasonStore } from "@/application/ports";

const KEY = "constellation:season";

// `storage` is a function: merely reading window.localStorage can throw. Without it, a season lasts one visit.
export const createLocalStorageSeasonStore = (storage: () => Storage): SeasonStore => ({
  load() {
    try {
      return storage().getItem(KEY);
    } catch {
      return null;
    }
  },
  save(season) {
    try {
      if (season) storage().setItem(KEY, season);
      else storage().removeItem(KEY);
    } catch {
      // Nothing is lost but the memory of it.
    }
  },
});
