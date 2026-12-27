import { expect, test, type Page } from "@playwright/test";
import { button, goal, KEY, open, select, settled, star, starBox } from "./helpers";

const goals = [
  goal("s", "Health", 250, 160),
  goal("m", "Run", 450, 300, { parentIds: ["s"] }),
  goal("e", "Stretching", 560, 420, { parentIds: ["m"], done: true }),
  goal("f", "Far", 1500, 900),
];

async function destroy(page: Page, title: string) {
  await select(page, title);
  await settled(page);
  await button(page, "Delete").click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(star(page, title)).toHaveCount(0);
}

/** Deletes a goal and expects its star to explode where it was in the sky: the camera moves away. */
async function explode(page: Page, title: string) {
  await select(page, title);
  await settled(page);
  const before = await star(page, title).locator(".glyph").evaluate((glyph) => {
    const [box, sky] = [glyph.getBoundingClientRect(), glyph.closest<HTMLElement>(".sky")!];
    const [{ left, top, width }, wide] = [sky.getBoundingClientRect(), sky.offsetWidth];
    return { x: ((box.left + box.width / 2 - left) * wide) / width, y: ((box.top + box.height / 2 - top) * wide) / width };
  });
  await destroy(page, title);
  const after = await page.locator(".nova").last().evaluate((nova) => {
    const [{ e, f }, sky] = [(nova as SVGGElement).getScreenCTM()!, nova.closest<HTMLElement>(".sky")!];
    const { left, top, width } = sky.getBoundingClientRect();
    return { x: ((e - left) * sky.offsetWidth) / width, y: ((f - top) * sky.offsetWidth) / width };
  });
  expect(Math.abs(after.x - before.x)).toBeLessThan(2);
  expect(Math.abs(after.y - before.y)).toBeLessThan(2);
}

const running = (page: Page) =>
  page.locator(".nova").evaluateAll((novas) =>
    novas.flatMap((nova) => nova.getAnimations({ subtree: true })).filter((animation) => animation.playState === "running").length);

test("explodes where the star was, and pushes its neighbours for a while", async ({ page }) => {
  await open(page, goals);
  await explode(page, "Run");
  expect(await running(page)).toBeGreaterThan(0);
  await expect(page.locator(".nova .tie[x1]")).toHaveCount(2);
  await expect(star(page, "Health")).toHaveAttribute("style", /translate/);
  await expect(star(page, "Health")).not.toHaveAttribute("style", /translate/);
  await expect(page.locator(".nova")).toBeHidden();
});

test("does not make the sky larger when the star at its edge explodes", async ({ page }) => {
  await open(page, goals);
  const width = () => page.locator(".sky-scroll").evaluate((room) => room.scrollWidth - room.clientWidth);
  expect(await width()).toBeGreaterThan(0);
  await destroy(page, "Far");
  await expect(page.locator(".nova[transform]")).toHaveCount(1);
  await expect.poll(width).toBe(0); // once back to the view there was
});

test("explodes the last star of the sky, and several in a row", async ({ page }) => {
  await open(page, goals.slice(0, 3));
  for (const title of ["Stretching", "Run"]) await destroy(page, title);
  await expect(page.locator(".nova").last()).toBeHidden();
  await expect(star(page, "Health")).not.toHaveAttribute("style", /translate/); // no longer shaken
  await explode(page, "Health"); // its card leaves with it, which makes the sky wider
  await expect(page.locator(".nova[transform]")).toHaveCount(3);
  await button(page, "Create my first goal").click();
  await expect(page.getByRole("textbox").first()).toBeFocused();
});

test("does not explode when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals);
  const place = async () => {
    const { left, top } = await starBox(page, "Health"); // it gets smaller without its sub-goal
    return { left, top };
  };
  const before = await place();
  await destroy(page, "Run");
  expect(await running(page)).toBe(0);
  await expect(page.locator(".nova")).toHaveCSS("display", "none"); // later than any push
  expect(await place()).toEqual(before);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator(".nova")).toHaveCSS("display", "none");
});

test("does not explode a sky that another tab has made unreadable", async ({ page, context }) => {
  await open(page, goals);
  const other = await context.newPage();
  await other.goto("/");
  await other.evaluate((key) => localStorage.setItem(key, "{broken"), KEY);
  await expect(page.getByText("cannot be read")).toBeVisible();
  await expect(page.locator(".nova")).toHaveCount(0);
});
