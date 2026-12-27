import type { LoadResult, SkyStore } from "@/application/ports";

export function createMemorySkyStore(
  initial: LoadResult = { kind: "loaded", sky: [] },
  options: { failSaves?: boolean } = {},
): SkyStore {
  let current = initial;
  const save: SkyStore["save"] = (sky, galaxies, view) => {
    if (options.failSaves) return false;
    current = { kind: "loaded", sky, galaxies, view };
    return true;
  };
  return {
    load: () => current,
    save,
    saveDerived: save,
    onExternalChange: () => () => {}, // no other tab shares this memory
  };
}
