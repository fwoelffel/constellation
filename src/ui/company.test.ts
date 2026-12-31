import { expect, it } from "vitest";
import { companyOf, type Company } from "./company";

const evenings = Array.from({ length: 300 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
const drawn = (canCome: (who: Company) => boolean) => evenings.map((day) => companyOf(day, "m1", canCome)?.who ?? null);

it("draws one scene an evening, skaters more often than the others", () => {
  const count = (who: Company) => drawn((one) => ["skaters", "sledge", "snowman", "passer"].includes(one)).filter((one) => one === who).length;
  expect(count("skaters")).toBeGreaterThan(count("sledge"));
  expect(count("skaters")).toBeGreaterThan(count("passer"));
  expect(count("skaters")).toBeGreaterThan(count("snowman"));
  expect(Math.min(count("sledge"), count("snowman"), count("passer"))).toBeGreaterThan(40);
});

it("keeps who was drawn when somebody else becomes possible, unless they were first", () => {
  const all = drawn(() => true);
  const some = drawn((who) => who !== "sledge");
  for (const [i, who] of all.entries()) if (who !== "sledge") expect(some[i]).toBe(who);
});

it("leaves the valley empty when nobody can come", () => expect(new Set(drawn(() => false))).toEqual(new Set([null])));
