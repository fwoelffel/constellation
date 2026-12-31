import type { LanguageStore } from "@/application/ports";
import { isLanguage } from "./parse-sky";
import { keyOf } from "./key";

const KEY = keyOf("language");

// `storage` is a function: merely reading window.localStorage can throw. Without it, a choice lasts one visit.
export const createLocalStorageLanguageStore = (storage: () => Storage, preferred: readonly string[]): LanguageStore => ({
  load() {
    try {
      const chosen = storage().getItem(KEY);
      if (isLanguage(chosen)) return chosen;
    } catch {
      // The browser says which one it prefers.
    }
    return preferred.map((tag) => tag.slice(0, 2).toLowerCase()).find(isLanguage) ?? "en";
  },
  save(language) {
    try {
      storage().setItem(KEY, language);
    } catch {
      // Nothing is lost but the memory of it.
    }
  },
});
