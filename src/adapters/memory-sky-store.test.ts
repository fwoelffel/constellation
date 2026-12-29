import { describe, expect, it } from "vitest";
import { createMemorySkyStore } from "./memory-sky-store";

const sky = [{ id: "m1", title: "Sail", due: null, done: false, parentIds: [], x: 90, y: 40 }];
const journal = [{ at: "2027-05-04T12:00:00.000Z", id: "m1", field: "title", to: "Sail" }] as const;

describe("memory sky store", () => {
  it("starts with an empty sky and keeps what is saved", () => {
    const store = createMemorySkyStore();
    expect(store.load()).toEqual({ kind: "loaded", sky: [] });
    expect(store.save(sky, [], null, journal)).toBe(true);
    expect(store.load()).toEqual({ kind: "loaded", sky, galaxies: [], view: null, journal });
  });

  it("starts from the given load result and can refuse saves", () => {
    expect(createMemorySkyStore({ kind: "unreadable" }).load()).toEqual({ kind: "unreadable" });
    const failing = createMemorySkyStore({ kind: "loaded", sky }, { failSaves: true });
    expect(failing.save([], [], null, [])).toBe(false);
    expect(failing.load()).toEqual({ kind: "loaded", sky });
  });
});
