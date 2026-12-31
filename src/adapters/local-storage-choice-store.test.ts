import { describe, expect, it } from "vitest";
import { createLocalStorageChoiceStore } from "./local-storage-choice-store";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  } as Storage;
}

describe("local storage choice store", () => {
  it("remembers a choice, until it goes by itself again", () => {
    const storage = fakeStorage();
    const store = createLocalStorageChoiceStore("constellation:season", () => storage);
    expect(store.load()).toBe(null);
    store.save("winter");
    expect(createLocalStorageChoiceStore("constellation:season", () => storage).load()).toBe("winter");
    store.save(null);
    expect(createLocalStorageChoiceStore("constellation:season", () => storage).load()).toBe(null);
  });

  it("survives a blocked storage", () => {
    const store = createLocalStorageChoiceStore("constellation:season", () => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => store.save("winter")).not.toThrow();
    expect(store.load()).toBe(null);
  });
});
