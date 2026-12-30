import { describe, expect, it } from "vitest";
import { createLocalStorageSeasonStore } from "./local-storage-season-store";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  } as Storage;
}

describe("local storage season store", () => {
  it("remembers the season chosen, until it follows the date again", () => {
    const storage = fakeStorage();
    const store = createLocalStorageSeasonStore("constellation:season", () => storage);
    expect(store.load()).toBe(null);
    store.save("winter");
    expect(createLocalStorageSeasonStore("constellation:season", () => storage).load()).toBe("winter");
    store.save(null);
    expect(createLocalStorageSeasonStore("constellation:season", () => storage).load()).toBe(null);
  });

  it("survives a blocked storage", () => {
    const store = createLocalStorageSeasonStore("constellation:season", () => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => store.save("winter")).not.toThrow();
    expect(store.load()).toBe(null);
  });
});
