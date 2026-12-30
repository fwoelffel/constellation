import { describe, expect, it } from "vitest";
import { createLocalStorageVisitStore } from "./local-storage-visit-store";

function fakeStorage(raw?: string) {
  const data = new Map<string, string>(raw === undefined ? [] : [["constellation:visits", raw]]);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as Storage;
}
/** Each call is a page of its own, as after a reload. */
const openOn = (storage: Storage, today: string) => createLocalStorageVisitStore(() => storage).open(today);

describe("local storage visit store", () => {
  it("knows the day of the last visit, and keeps it when the sky is opened again the same day", () => {
    const storage = fakeStorage();
    expect(openOn(storage, "2027-03-20")).toEqual({ last: null, isAgain: false });
    expect(openOn(storage, "2027-05-15")).toEqual({ last: "2027-03-20", isAgain: false });
    expect(openOn(storage, "2027-05-15")).toEqual({ last: "2027-03-20", isAgain: true });
    expect(openOn(storage, "2027-05-16")).toEqual({ last: "2027-05-15", isAgain: false });
  });

  it("forgets a visit that would be in the future", () => {
    const storage = fakeStorage();
    openOn(storage, "2027-05-15");
    expect(openOn(storage, "2027-05-01")).toEqual({ last: null, isAgain: false });
    expect(openOn(storage, "2027-05-02")).toEqual({ last: "2027-05-01", isAgain: false });
  });

  it.each(["", "null", "{", "3", '{"day":"soon"}'])("takes damaged data (%s) for a first visit", (raw) => {
    expect(openOn(fakeStorage(raw), "2027-05-15")).toEqual({ last: null, isAgain: false });
  });

  it("tells the last visit even when this one cannot be noted", () => {
    const full = fakeStorage('{"day":"2027-03-20","before":null}');
    full.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    expect(openOn(full, "2027-05-15")).toEqual({ last: "2027-03-20", isAgain: false });
  });

  it("survives a blocked storage", () => {
    const store = createLocalStorageVisitStore(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(store.open("2027-05-15")).toEqual({ last: null, isAgain: false });
  });
});
