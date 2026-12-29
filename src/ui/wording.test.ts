import { expect, it } from "vitest";
import type { Goal } from "@/domain/goal";
import { bulkText, longDate, progressText, starName } from "./wording";

it("writes a long date", () => {
  expect(longDate("2027-01-03")).toBe("3 January 2027");
  expect(longDate("2027-01-01")).toBe("1 January 2027");
});

it("tells a failed goal, and what has failed below", () => {
  const goal: Goal = { id: "a", title: "Run", due: "2027-01-01", done: false, failed: true, parentIds: [], x: 0, y: 0 };
  expect(starName(goal, { done: 1, failed: 1, total: 3 }, true, "none", "2027-01-10")).toBe("Run, failed, 1 of 3, 1 failed");
  expect(progressText({ done: 1, failed: 0, total: 3 })).toBe("1 of 3");
});

it("counts what a bulk change did", () => {
  expect(bulkText({ id: "a", done: false, count: 1 })).toBe("1 goal unchecked.");
  expect(bulkText({ id: "a", done: true, count: 2 })).toBe("2 goals checked.");
});
