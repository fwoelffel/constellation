import { expect, test } from "@playwright/test";
import { button, doneBox, goal, open, select, star } from "./helpers";

const goals = [goal("a", "Run", 200, 200, { done: true }), goal("b", "Swim", 500, 300)];

test("draws the living sky behind the goals", async ({ page, browserName }) => {
  test.skip(browserName === "firefox" && !!process.env.CI, "Firefox has no graphics card in CI");
  await open(page, goals);
  // It hides itself when a program does not compile.
  await expect(page.locator(".nebula")).toBeVisible();
  await expect(star(page, "Run")).toBeVisible();
});

test("keeps the still sky when the browser cannot draw the other one", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page, goals);
  await expect(page.locator(".nebula")).toBeHidden();
  await star(page, "Run").click();
  await expect(page.locator(".star.open")).toHaveCount(1);
});

test("pauses what moves on its own, and remembers it", async ({ page }) => {
  await open(page, [
    goal("p", "Orchard", 640, 200),
    goal("a", "Seedlings", 440, 400, { parentIds: ["p"], done: true }),
    goal("b", "Watering", 840, 400, { parentIds: ["p"] }),
  ]);
  const moving = () =>
    page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect!.getComputedTiming().iterations === Infinity).length);
  await expect.poll(moving).toBeGreaterThan(0);
  await button(page, "Pause the motion of the sky").click();
  await expect.poll(moving).toBe(0);
  await page.reload();
  await expect(star(page, "Orchard")).toBeVisible();
  expect(await moving()).toBe(0);
  // Gestures still get their answer.
  await select(page, "Watering");
  await doneBox(page).check();
  await expect(star(page, "Orchard")).toHaveAccessibleName("Orchard, done, 2 of 2");
  await button(page, "Resume the motion of the sky").click();
  await expect.poll(moving).toBeGreaterThan(0);
});

test("stays readable with the colours of the system, on a light theme", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari has no forced colours");
  await page.emulateMedia({ forcedColors: "active", colorScheme: "light" });
  await open(page, goals);
  await select(page, "Swim");
  const isLight = (color: string) => color.match(/\d+/g)!.slice(0, 3).every((n) => Number(n) > 150);
  const ring = await page.locator(".star.open .glyph").evaluate((e) => getComputedStyle(e, "::after").borderTopColor);
  expect(isLight(ring)).toBe(true);
  for (const name of ["Zoom in", "Pause the motion of the sky"]) {
    expect(isLight(await button(page, name).evaluate((e) => getComputedStyle(e).color))).toBe(true);
  }
});
