import { expect, it } from "vitest";
import { bulkText, longDate } from "./wording";

it("writes a long date", () => {
  expect(longDate("2027-01-03")).toBe("3 January 2027");
  expect(longDate("2027-01-01")).toBe("1 January 2027");
});

it("counts what a bulk change did", () => {
  expect(bulkText({ id: "a", done: false, count: 1 })).toBe("1 goal unchecked.");
  expect(bulkText({ id: "a", done: true, count: 2 })).toBe("2 goals checked.");
});
