import { afterEach, expect, it, vi } from "vitest";
import { fetchSky } from "./fetch-sky";
import { formatSky } from "./parse-sky";

const stored = {
  sky: [{ id: "a", title: "Sail", due: null, done: false, parentIds: [], galaxyIds: ["g"] }],
  galaxies: [{ id: "g", name: "Sea" }],
  journal: [],
};
afterEach(() => void vi.unstubAllGlobals());

it("reads back an exported sky", async () => {
  vi.stubGlobal("fetch", async () => new Response(formatSky(stored)));
  expect(await fetchSky("sky.json")).toEqual({ kind: "loaded", ...stored });
});

it.each([
  ["a missing file", async () => new Response(formatSky(stored), { status: 404 })],
  ["a page that is not a sky", async () => new Response("<!doctype html>")],
  ["a refused request", async () => Promise.reject(new TypeError("Failed to fetch"))],
])("reports %s as unreadable", async (_name, fetch) => {
  vi.stubGlobal("fetch", fetch);
  expect(await fetchSky("sky.json")).toEqual({ kind: "unreadable" });
});
