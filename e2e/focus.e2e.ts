import { expect, test } from "@playwright/test";
import { button, doneBox, goal, open, seedRaw, select, settled, star } from "./helpers";

// Health -> Run -> Shoes, Health -> Yoga, and Garden alone.
const goals = [
  goal("s", "Health", 250, 160),
  goal("c", "Run", 180, 320, { parentIds: ["s"] }),
  goal("h", "Shoes", 200, 470, { parentIds: ["c"] }),
  goal("y", "Yoga", 450, 320, { parentIds: ["s"], done: true }),
  goal("j", "Garden", 700, 200),
];
const SHARP = "none";

test("puts what an open goal serves and what serves it in focus, and nothing else", async ({ page }) => {
  await open(page, goals);
  await expect(page.locator("[data-blur]")).toHaveCount(0);
  await select(page, "Run");
  for (const title of ["Health", "Run", "Shoes"]) await expect(star(page, title)).toHaveCSS("filter", SHARP);
  await expect(star(page, "Yoga")).toHaveCSS("filter", "blur(2px) brightness(0.75)");
  await expect(star(page, "Garden")).toHaveCSS("filter", "blur(4.5px) brightness(0.6)");

  // From one goal to the next.
  await star(page, "Garden").click();
  await expect(star(page, "Garden")).toHaveCSS("filter", SHARP);
  await expect(star(page, "Run")).toHaveCSS("filter", "blur(4.5px) brightness(0.6)");

  await page.keyboard.press("Escape");
  for (const { title } of goals) await expect(star(page, title)).toHaveCSS("filter", SHARP);
});

test("sharpens what is pointed at or reached with the keyboard", async ({ page }) => {
  await open(page, goals);
  await select(page, "Run");
  await expect(star(page, "Garden")).not.toHaveCSS("filter", SHARP);
  await settled(page);
  await star(page, "Garden").hover();
  await expect(star(page, "Garden")).toHaveCSS("filter", SHARP);
  await star(page, "Yoga").focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(star(page, "Yoga")).toBeFocused();
  await expect(star(page, "Yoga")).toHaveCSS("filter", SHARP);
});

test("keeps the whole sky sharp to choose a goal to link", async ({ page }) => {
  await open(page, goals);
  await select(page, "Run");
  await button(page, "Link an existing goal").click();
  await expect(page.locator("[data-blur]")).toHaveCount(0);
  await star(page, "Garden").click();
  await select(page, "Run");
  await expect(star(page, "Yoga")).toHaveCSS("filter", "blur(2px) brightness(0.75)");
  await expect(star(page, "Garden")).toHaveCSS("filter", SHARP); // now one of its sub-goals
});

test("shows a whole constellation when it is accomplished, even out of focus", async ({ page }) => {
  await open(page, goals.filter(({ id }) => id !== "h"));
  await select(page, "Run");
  await expect(star(page, "Yoga")).not.toHaveCSS("filter", SHARP);
  await doneBox(page).check();
  await expect(star(page, "Yoga")).toHaveCSS("filter", SHARP);
  await expect(page.locator("[data-feast]")).toHaveCount(0);
  await expect(star(page, "Yoga")).not.toHaveCSS("filter", SHARP);
});

test("changes focus at once when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals);
  await star(page, "Run").click();
  const filters = await page.locator(".star").evaluateAll((stars) => stars.map((s) => getComputedStyle(s).filter));
  expect(filters).toEqual([SHARP, SHARP, SHARP, "blur(2px) brightness(0.75)", "blur(4.5px) brightness(0.6)"]);
});

test.describe("in a galaxy", () => {
  // Yoga is only there because it is linked to Health.
  test.beforeEach(async ({ page }) => {
    const placed = goals.map((g) => ({ ...g, galaxyIds: g.id === "y" ? undefined : ["a"] }));
    await seedRaw(page, JSON.stringify({ version: 1, goals: placed, galaxies: [{ id: "a", name: "Sport" }, { id: "b", name: "Empty" }] }));
    await page.goto("/");
    await page.getByLabel("Galaxy shown").selectOption("Sport");
    await expect(page.locator(".voyage canvas")).toHaveCount(0);
  });

  test("never makes a link brighter by taking it out of focus", async ({ page }) => {
    const link = page.locator('[data-parent="s"][data-child="y"]');
    await expect(link).toHaveCSS("opacity", "0.4");
    await select(page, "Run");
    await expect(link).toHaveCSS("opacity", "0.16");
  });

  test("does not blur the sky for an open goal that has left it", async ({ page }) => {
    await select(page, "Garden");
    await expect(star(page, "Health")).not.toHaveCSS("filter", SHARP);
    await page.getByText(/^Galaxies/).last().click();
    await page.getByRole("checkbox", { name: "Sport" }).uncheck();
    await expect(star(page, "Garden")).toHaveCount(0);
    await expect(star(page, "Health")).toHaveCSS("filter", SHARP);
  });

  test("brings the stars back into focus along a trip, without a jump", async ({ page }) => {
    await select(page, "Run");
    await expect(star(page, "Yoga")).toHaveCSS("filter", "blur(2px) brightness(0.75)");
    // WebKit can tell the last value before it has drawn the first one: the trip would start from less.
    await star(page, "Yoga").evaluate((it) => Promise.all(it.getAnimations().map(({ finished }) => finished)));
    const first = await page.evaluate(() => {
      const select = document.querySelector<HTMLSelectElement>('[aria-label="Galaxy shown"]')!;
      select.value = "";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      return new Promise<string>((done) => queueMicrotask(() => done(getComputedStyle(document.querySelector('[data-goal="y"]')!).filter)));
    });
    expect(first).toMatch(/^blur\((1\.[5-9]|2px)/);
    await expect(page.locator(".voyage canvas")).toHaveCount(0);
    await expect(star(page, "Yoga")).toHaveCSS("filter", SHARP);
  });
});
