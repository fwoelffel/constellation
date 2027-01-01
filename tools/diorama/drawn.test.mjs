import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import drawn from "./drawn.json";
import { markOfSources } from "./sources.mjs";

it("has pictures of the scene as it is now: draw those listed here again, with `node make.mjs [part of a name]` in tools/diorama", () => {
  const files = fs.readdirSync(path.join(import.meta.dirname, "../../src/ui/styles/diorama/images"));
  const names = new Set(files.map((file) => path.parse(file).name.replace("-dark", ""))); // drawn along with the lit one
  expect(names.size).toBeGreaterThan(0);
  const mark = markOfSources();
  expect([...names].filter((name) => drawn[name] !== mark)).toEqual([]);
});
