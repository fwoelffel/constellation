import { afterEach, expect, it } from "vitest";
import { language, setLanguage, t } from "./language";
import en from "./locales/en.json";
import fr from "./locales/fr.json";
import { tell } from "./tonight/words";

afterEach(() => setLanguage("en"));

type Words = { [key: string]: string | string[] | Words };
/** Every key, with the names its sentence leaves open. */
const shapeOf = (words: Words, path = ""): string[] =>
  Object.entries(words).flatMap(([key, value]) =>
    typeof value === "string"
      ? [`${path}${key} ${(value.match(/{{\w+}}/g) ?? []).toSorted().join(" ")}`]
      : Array.isArray(value)
        ? [`${path}${key} ${value.length}`]
        : shapeOf(value, `${path}${key}.`),
  );

it("has the same sentences in both languages, open to the same names", () => {
  expect(shapeOf(fr)).toEqual(shapeOf(en));
});

it("changes language at once, with the spaces French does not break", () => {
  expect(t("goal.dueOn", { day: "x" })).toBe("Due: x");
  setLanguage("fr");
  expect(language()).toBe("fr");
  expect(t("link.remove", { child: "a", parent: "b" })).toBe("Retirer «\u00a0a\u00a0» de «\u00a0b\u00a0»\u00a0?");
});

it("leaves a title as it was written, whatever is in it", () => {
  const title = "Why ? {{parent}} $t(common.add) $& <b>";
  expect(t("tonight.takeOut.ask", { title })).toBe(`Take “${title}” out of the sky?`);
});

it("puts what can be pressed in its place in the sentence", () => {
  const undo = { undo: true, words: "Undo" } as const;
  expect(tell("tonight.index.renamed", { from: "a", to: "b", undo })).toEqual(["“a” is now “b”. ", undo, "."]);
});
