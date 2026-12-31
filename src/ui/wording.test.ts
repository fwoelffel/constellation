import { afterEach, describe, expect, it } from "vitest";
import type { Goal } from "@/domain/goal";
import { setLanguage } from "./language";
import { dueLine, errorText, longDate, starName } from "./wording";

afterEach(() => setLanguage("en"));

it("writes a long date", () => {
  expect(longDate("2027-01-03")).toBe("3 January 2027");
  expect(longDate("2027-01-01")).toBe("1 January 2027");
});

it("tells a failed goal, and what has failed below", () => {
  const goal: Goal = { id: "a", title: "Run", due: "2027-01-01", done: false, failed: true, parentIds: [], x: 0, y: 0 };
  expect(starName(goal, { done: 1, failed: 1, total: 3 }, true, "none", "2027-01-10")).toBe("Run, failed, 1 of 3, 1 failed");
});

describe("in French", () => {
  const goal: Goal = { id: "a", title: "Courir", due: "2027-01-01", done: false, parentIds: [], x: 0, y: 0 };

  it("writes the first of a month, and only that one, as 1er", () => {
    setLanguage("fr");
    expect([longDate("2027-01-01"), longDate("2027-01-11")]).toEqual(["1er janvier 2027", "11 janvier 2027"]);
  });

  it("agrees with the number", () => {
    setLanguage("fr");
    expect(starName(goal, { done: 1, failed: 2, total: 5 }, true, "none", "2027-01-10")).toBe("Courir, à faire, 1 sur 5, 2 échoués");
  });

  it("tells a goal and its due date", () => {
    setLanguage("fr");
    expect(starName(goal, { done: 0, failed: 0, total: 0 }, false, "overdue", "2027-01-10")).toBe("Courir, à faire, en retard");
    expect(dueLine("2027-01-09", "2027-01-10")).toBe("1 jour de retard");
    expect(errorText("TITLE_EMPTY")).toBe("Donne un titre à ton objectif.");
  });
});
