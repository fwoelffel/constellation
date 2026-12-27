import { expect, test, type Page } from "@playwright/test";
import { button, childField, doneBox, goal, open, seedRaw, select, star } from "./helpers";

const sky = (page: Page) => page.locator(".sky");
const goals = [
  goal("s", "Health", 300, 150, { done: true }),
  goal("y", "Yoga", 200, 320, { done: true, parentIds: ["s"] }),
  goal("c", "Run", 420, 320, { parentIds: ["s"] }),
  goal("j", "Garden", 700, 200),
];

test("celebrates a constellation when its last goal is done, then keeps some of the light", async ({ page }) => {
  await open(page, goals);
  await expect(page.locator(".aura")).toHaveCount(0);
  await select(page, "Run");
  await doneBox(page).check();
  await expect(sky(page)).toHaveAttribute("data-feast");
  await expect(page.getByText("Constellation “Health” accomplished")).toBeAttached();
  await expect(star(page, "Garden")).toHaveCSS("opacity", "0.2");
  await expect(star(page, "Yoga")).toHaveCSS("opacity", "1");
  await expect(sky(page)).not.toHaveAttribute("data-feast");
  await expect(star(page, "Garden")).toHaveCSS("opacity", "1");
  await expect(page.locator(".aura")).toHaveCount(2);

  // Loaded again, it is at rest but still accomplished.
  await page.reload();
  await expect(page.locator(".star.accomplished")).toHaveCount(3);
  await expect(sky(page)).not.toHaveAttribute("data-feast");
  await select(page, "Run");
  await doneBox(page).uncheck();
  await expect(page.locator(".accomplished")).toHaveCount(0);
});

for (const [way, gesture] of [
  ["a click", (page: Page) => star(page, "Garden").click()],
  ["a key", (page: Page) => page.keyboard.press("Tab")],
] as const) {
  test(`${way} ends the celebration`, async ({ page }) => {
    await open(page, goals);
    await select(page, "Run");
    await doneBox(page).check();
    await expect(star(page, "Garden")).toHaveCSS("opacity", "0.2");
    await gesture(page);
    expect(await sky(page).getAttribute("data-feast")).toBeNull();
    await expect(star(page, "Garden")).toHaveCSS("opacity", "1");
    if (way === "a click") await expect(page.getByRole("region", { name: "Goal “Garden”" })).toBeVisible();
  });
}

test("dims nothing when the system asks to reduce motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals);
  await select(page, "Run");
  await doneBox(page).check();
  await expect(page.locator(".aura")).toHaveCount(2);
  await page.waitForTimeout(1000);
  await expect(star(page, "Garden")).toHaveCSS("opacity", "1");
  await expect(page.getByText("Constellation “Health” accomplished")).toBeAttached();
});

test("creates several stars in a row without waiting for the dust", async ({ page }) => {
  await open(page, goals);
  await select(page, "Garden");
  for (const title of ["Seedlings", "Compost", "Greenhouse", "Hedge", "Pond"]) {
    await childField(page).fill(title);
    await childField(page).press("Enter");
    await expect(childField(page)).toHaveValue("");
  }
  await expect(page.locator(".star")).toHaveCount(9);
  await expect(page.locator(".night")).toHaveCSS("--gather", /^(480ms)?$/); // unset without WebGL
  await expect(page.locator(".dots.born")).toHaveCount(5);
  await expect(page.locator(".star.fresh")).toHaveCount(0); // born, once and for all
});

test("links a celebrated constellation under another done goal", async ({ page }) => {
  await open(page, goals.map((g) => (g.id === "j" ? { ...g, done: true } : g)));
  await select(page, "Run");
  await doneBox(page).check();
  await expect(page.locator(".aura")).toHaveCount(2);
  await select(page, "Garden");
  await button(page, "Link an existing goal").click();
  await star(page, "Health").click();
  await expect(page.locator(".aura")).toHaveCount(3);
  await expect(star(page, "Health")).toBeVisible();
});

test("does not dim a galaxy for a constellation that is not in it", async ({ page, context }) => {
  const galaxies = [{ id: "a", name: "Sport" }, { id: "b", name: "House" }];
  const placed = goals.map((g) => ({ ...g, galaxyIds: [g.id === "j" ? "b" : "a"] }));
  await seedRaw(page, JSON.stringify({ version: 1, goals: placed, galaxies }));
  await page.goto("/");
  await page.getByLabel("Galaxy shown").selectOption("House");
  await expect(star(page, "Garden")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await other.getByLabel("Galaxy shown").selectOption("Sport");
  await select(other, "Run");
  await doneBox(other).check();
  await expect(page.getByText("Constellation “Health” accomplished")).toBeAttached();
  await expect(page.locator("[data-feast]")).toHaveCount(0);
  await expect(star(page, "Garden")).toHaveCSS("opacity", "1");
});
