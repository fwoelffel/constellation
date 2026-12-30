import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("gives each animation a name of its own: a second one would silently take the place of the first", () => {
  const css = readFileSync("src/ui/tonight/style.css", "utf8");
  const names = [...css.matchAll(/@keyframes ([\w-]+)/g)].map(([, name]) => name);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
