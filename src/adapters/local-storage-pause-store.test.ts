import { describe, expect, it } from "vitest";
import { createLocalStoragePauseStore } from "./local-storage-pause-store";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  } as Storage;
}

describe("local storage pause store", () => {
  it("remembers the pause, and its end", () => {
    const storage = fakeStorage();
    const store = createLocalStoragePauseStore(() => storage);
    expect(store.load()).toBe(false);
    store.save(true);
    expect(createLocalStoragePauseStore(() => storage).load()).toBe(true);
    store.save(false);
    expect(createLocalStoragePauseStore(() => storage).load()).toBe(false);
  });

  it("survives a blocked storage", () => {
    const store = createLocalStoragePauseStore(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => store.save(true)).not.toThrow();
    expect(store.load()).toBe(false);
  });
});
