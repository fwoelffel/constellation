import { afterEach, expect, it, vi } from "vitest";
import { keyOf } from "./key";

afterEach(() => vi.unstubAllEnvs());

it.each(["/", "/my-sky/"])("keeps the skies already saved where they are, under %s", (path) => {
  vi.stubEnv("BASE_URL", path);
  expect(keyOf("sky")).toBe("constellation:sky");
});

it("keeps what a published branch saves apart", () => {
  vi.stubEnv("BASE_URL", "/branches/feat/due-dates/");
  expect(keyOf("sky")).toBe("branches/feat/due-dates/constellation:sky");
});
