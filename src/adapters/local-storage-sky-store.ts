import type { SkyStore } from "@/application/ports";
import { formatSky, parseSky } from "./parse-sky";

const KEY = "constellation:sky";

// `storage` is a function: merely reading window.localStorage can throw.
export function createLocalStorageSkyStore(
  storage: () => Storage,
  events: Pick<Window, "addEventListener" | "removeEventListener">,
): SkyStore {
  const save: SkyStore["save"] = (sky, galaxies, view, journal, language) => {
    try {
      storage().setItem(KEY, formatSky({ sky, galaxies, view, journal, language }));
      return true;
    } catch {
      return false;
    }
  };

  return {
    load() {
      let raw: string | null;
      try {
        raw = storage().getItem(KEY);
      } catch {
        return { kind: "unavailable" };
      }
      if (raw === null) return { kind: "loaded", sky: [] };
      const stored = parseSky(raw);
      return stored ? { kind: "loaded", ...stored } : { kind: "unreadable" };
    },
    save,
    saveDerived: save,
    onExternalChange(listener) {
      // A null key means the whole storage was cleared.
      const onStorage = ({ key }: StorageEvent) => {
        if (key === KEY || key === null) listener();
      };
      events.addEventListener("storage", onStorage);
      return () => events.removeEventListener("storage", onStorage);
    },
  };
}
