import type { SeasonStore } from "@/application/ports";

// `storage` is a function: merely reading window.localStorage can throw. Without it, a season lasts one visit.
export const createLocalStorageSeasonStore = (key: string, storage: () => Storage): SeasonStore => ({
  load() {
    try {
      return storage().getItem(key);
    } catch {
      return null;
    }
  },
  save(season) {
    try {
      if (season) storage().setItem(key, season);
      else storage().removeItem(key);
    } catch {
      // Nothing is lost but the memory of it.
    }
  },
});
