import type { PauseStore } from "@/application/ports";

const KEY = "constellation:paused";

// `storage` is a function: merely reading window.localStorage can throw. Without it, a pause lasts one visit.
export const createLocalStoragePauseStore = (storage: () => Storage): PauseStore => ({
  load() {
    try {
      return storage().getItem(KEY) !== null;
    } catch {
      return false;
    }
  },
  save(isPaused) {
    try {
      if (isPaused) storage().setItem(KEY, "1");
      else storage().removeItem(KEY);
    } catch {
      // Nothing is lost but the memory of it.
    }
  },
});
