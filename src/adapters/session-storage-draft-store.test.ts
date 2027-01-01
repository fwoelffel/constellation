import { describe, expect, it } from "vitest";
import { createSessionStorageDraftStore } from "./session-storage-draft-store";

function fakeStorage(raw?: string) {
  const data = new Map<string, string>(raw === undefined ? [] : [["constellation:drafts", raw]]);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  } as Storage;
}
const sail = { id: null, title: "Learn to sail", due: "2027-08-20", serves: "" };

describe("session storage draft store", () => {
  it("gives back the stars being written, until there are none", () => {
    const storage = fakeStorage();
    const store = createSessionStorageDraftStore(() => storage);
    expect(store.load()).toEqual([]);
    store.save([sail]);
    expect(createSessionStorageDraftStore(() => storage).load()).toEqual([sail]);
    store.save([]);
    expect(storage.getItem("constellation:drafts")).toBe(null);
  });

  it.each(["", "null", "{", "3", '{"title":"Piano"}', '[null,3,{"title":"Piano"},{"id":1,"title":"Piano","due":"","serves":""}]'])(
    "leaves out damaged data (%s)",
    (raw) => {
      expect(createSessionStorageDraftStore(() => fakeStorage(raw)).load()).toEqual([]);
    },
  );

  it("survives a blocked storage", () => {
    const store = createSessionStorageDraftStore(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => store.save([sail])).not.toThrow();
    expect(store.load()).toEqual([]);
  });
});
