import { afterEach, expect, it } from "vitest";
import { language, setLanguage, t } from "./language";
import en from "./locales/en.json";
import fr from "./locales/fr.json";
import { tell } from "./words";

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
  expect(t("goal.title")).toBe("Title");
  setLanguage("fr");
  expect(language()).toBe("fr");
  expect(t("takeOut.ask", { title: "a" })).toBe("Retirer «\u00a0a\u00a0» du ciel\u00a0?");
});

it("leaves a title as it was written, whatever is in it", () => {
  const title = "Why ? {{parent}} $t(common.add) $& <b>";
  expect(t("takeOut.ask", { title })).toBe(`Take “${title}” out of the sky?`);
});

it("puts what can be pressed in its place in the sentence", () => {
  const [day, helpers] = [{ more: "a day", at: "a" }, { more: "a star", at: "b" }];
  expect(tell("answer.give", { day, helpers })).toEqual(["Give it ", day, ", or ", helpers, "."]);
});
