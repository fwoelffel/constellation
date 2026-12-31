import { describe, expect, it, vi } from "vitest";
import { createLocalStorageSkyStore } from "./local-storage-sky-store";

const KEY = "constellation:sky";
const sky = [
  { id: "k1", title: "Read Proust", due: "2027-10-01", done: false, parentIds: [] },
  { id: "k2", title: "Volume one", due: null, done: true, parentIds: ["k1"] },
];

function fakeStorage(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[KEY, initial]]);
  const storage = {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void data.set(key, value)),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
  return { storage: storage as Storage & typeof storage, data };
}

const events = () => new EventTarget() as unknown as Pick<Window, "addEventListener" | "removeEventListener"> & EventTarget;

describe("local storage sky store", () => {
  it("loads an empty sky when nothing is stored", () => {
    const { storage } = fakeStorage();
    expect(createLocalStorageSkyStore(() => storage, events()).load()).toEqual({ kind: "loaded", sky: [] });
  });

  it("saves in the versioned format and reads it back", () => {
    const { storage, data } = fakeStorage();
    expect(createLocalStorageSkyStore(() => storage, events()).save({ sky, galaxies: [], journal: [] })).toBe(true);
    expect(JSON.parse(data.get(KEY)!)).toEqual({ version: 1, goals: sky.map((g) => ({ ...g, x: 0, y: 0 })) });
    expect(createLocalStorageSkyStore(() => storage, events()).load()).toEqual({ kind: "loaded", sky, galaxies: [], journal: [] });
  });

  it("keeps the galaxies, the journal and the language", () => {
    const { storage } = fakeStorage();
    const galaxies = [{ id: "g", name: "Reading" }];
    const journal = [{ at: "2027-05-04T12:00:00.000Z", id: "k1", field: "galaxyIds", to: "g" }] as const;
    const store = createLocalStorageSkyStore(() => storage, events());
    const stored = { sky: [{ ...sky[0]!, galaxyIds: ["g"] }], galaxies, journal, language: "fr" } as const;
    store.save(stored);
    expect(store.load()).toEqual({ kind: "loaded", ...stored });
  });

  it.each(["not json", "", '{"version":9,"goals":[]}'])("reports %j as unreadable and leaves it alone", (raw) => {
    const { storage, data } = fakeStorage(raw);
    expect(createLocalStorageSkyStore(() => storage, events()).load()).toEqual({ kind: "unreadable" });
    expect(data.get(KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("survives a blocked storage", () => {
    const store = createLocalStorageSkyStore(() => {
      throw new DOMException("blocked", "SecurityError");
    }, events());
    expect(store.load()).toEqual({ kind: "unavailable" });
    expect(store.save({ sky, galaxies: [], journal: [] })).toBe(false);
  });

  it("survives a read or write that throws", () => {
    const { storage } = fakeStorage();
    storage.getItem.mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    storage.setItem.mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const store = createLocalStorageSkyStore(() => storage, events());
    expect(store.load()).toEqual({ kind: "unavailable" });
    expect(store.save({ sky, galaxies: [], journal: [] })).toBe(false);
  });

  it("tells when another tab writes, until unsubscribed", () => {
    const { storage } = fakeStorage();
    const target = events();
    const listener = vi.fn();
    const stop = createLocalStorageSkyStore(() => storage, target).onExternalChange(listener);
    const write = () => target.dispatchEvent(Object.assign(new Event("storage"), { key: KEY, storageArea: storage }));
    write();
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    write();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
