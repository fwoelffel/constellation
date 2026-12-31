import type { ChoiceStore } from "@/application/ports";

// `storage` is a function: merely reading window.localStorage can throw. Without it, a choice lasts one visit.
export const createLocalStorageChoiceStore = (key: string, storage: () => Storage): ChoiceStore => ({
  load() {
    try {
      return storage().getItem(key);
    } catch {
      return null;
    }
  },
  save(choice) {
    try {
      if (choice) storage().setItem(key, choice);
      else storage().removeItem(key);
    } catch {
      // Nothing is lost but the memory of it.
    }
  },
});
