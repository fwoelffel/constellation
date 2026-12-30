import { afterEach, describe, expect, it } from "vitest";
import type { Goal } from "@/domain/goal";
import { setLanguage } from "./language";
import { bulkText, countText, dueBadge, dueLine, errorText, longDate, progressText, removalQuestion, shortDate, starName } from "./wording";

afterEach(() => setLanguage("en"));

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

describe("in French", () => {
  const goal: Goal = { id: "a", title: "Courir", due: "2027-01-01", done: false, parentIds: [], x: 0, y: 0 };
  const plain = (said: string) => said.replaceAll("\u00a0", " ");

  it("writes the first of a month, and only that one, as 1er", () => {
    setLanguage("fr");
    expect([longDate("2027-01-01"), shortDate("2027-05-01")]).toEqual(["1er janvier 2027", "1er mai 2027"]);
    expect([longDate("2027-01-11"), shortDate("2027-05-14")]).toEqual(["11 janvier 2027", "14 mai 2027"]);
  });

  it("agrees with the number", () => {
    setLanguage("fr");
    expect([0, 1, 2].map(countText)).toEqual(["Vide", "1 objectif", "2 objectifs"]);
    expect(bulkText({ id: "a", done: true, count: 1 })).toBe("1 objectif coché.");
    expect(bulkText({ id: "a", done: false, count: 2 })).toBe("2 objectifs décochés.");
    expect(progressText({ done: 1, failed: 2, total: 5 })).toBe("1 sur 5, 2 échoués");
  });

  it("tells a goal and its due date", () => {
    setLanguage("fr");
    expect(starName(goal, { done: 0, failed: 0, total: 0 }, false, "overdue", "2027-01-10")).toBe("Courir, à faire, en retard");
    expect(dueBadge("2027-01-13", "2027-01-10")).toBe("J-3");
    expect(dueLine("2027-01-09", "2027-01-10")).toBe("1 jour de retard");
    expect(errorText("TITLE_EMPTY")).toBe("Donne un titre à ton objectif.");
    expect(plain(removalQuestion(goal, { ...goal, title: "Marathon" }, [{ ...goal, title: "Santé" }], true))).toBe(
      "Retirer « Courir » de « Marathon » ? Tu peux aussi supprimer cet objectif. Il sert aussi à « Santé ». Ses sous-objectifs seront conservés.",
    );
  });
});
