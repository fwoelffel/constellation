import { describe, expect, it } from "vitest";
import { createLocalStorageFlagStore } from "./local-storage-flag-store";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  } as Storage;
}

describe("local storage flag store", () => {
  it("remembers a choice, and its end, apart from the others", () => {
    const storage = fakeStorage();
    const store = createLocalStorageFlagStore("paused", () => storage);
    expect(store.load()).toBe(false);
    store.save(true);
    expect(createLocalStorageFlagStore("paused", () => storage).load()).toBe(true);
    expect(createLocalStorageFlagStore("tonight", () => storage).load()).toBe(false);
    store.save(false);
    expect(createLocalStorageFlagStore("paused", () => storage).load()).toBe(false);
  });

  it("survives a blocked storage", () => {
    const store = createLocalStorageFlagStore("paused", () => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => store.save(true)).not.toThrow();
    expect(store.load()).toBe(false);
  });
});
