import type { FlagStore } from "@/application/ports";

// `storage` is a function: merely reading window.localStorage can throw. Without it, a choice lasts one visit.
export const createLocalStorageFlagStore = (key: string, storage: () => Storage): FlagStore => ({
  load() {
    try {
      return storage().getItem(key) !== null;
    } catch {
      return false;
    }
  },
  save(isOn) {
    try {
      if (isOn) storage().setItem(key, "1");
      else storage().removeItem(key);
    } catch {
      // Nothing is lost but the memory of it.
    }
  },
});
