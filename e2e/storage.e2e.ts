import { expect, test } from "@playwright/test";
import {
  addChild, button, create, doneBox, goal, KEY, open, seedRaw, select, star, starBox, titleField,
} from "./helpers";

const unsaved = "Your changes are not saved: they will be lost when you close the page.";
const unreadable = "Your saved goals cannot be read. They have not been changed.";

test("finds the same goals, links, states, dates and places after a reload", async ({ page }) => {
  await open(page);
  await create(page, "Write a novel", "2027-01-25");
  await addChild(page, "Write a novel", "Detailed outline");
  await addChild(page, "Write a novel", "First chapter");
  await select(page, "Detailed outline");
  await doneBox(page).check();
  await page.keyboard.press("Escape");
  const titles = ["Write a novel", "Detailed outline", "First chapter"];
  const places = () => Promise.all(titles.map((title) => starBox(page, title)));
  // Checking a goal shakes its neighbours, and the view may still be moving.
  let before = await places();
  await expect.poll(async () => {
    const last = before;
    before = await places();
    return JSON.stringify(before) === JSON.stringify(last);
  }, { intervals: [300] }).toBe(true);

  await page.reload();
  await expect(star(page, "Write a novel")).toHaveAccessibleName("Write a novel, to do, 1 of 2, due in 15 days");
  await expect(star(page, "Detailed outline")).toHaveAccessibleName("Detailed outline, done");
  await expect(star(page, "First chapter")).toHaveAccessibleName("First chapter, to do");
  for (const [i, t] of titles.entries()) {
    const box = await starBox(page, t);
    expect(box.left).toBeCloseTo(before[i]!.left, 0);
    expect(box.top).toBeCloseTo(before[i]!.top, 0);
  }
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
  expect(stored.version).toBe(1);
  expect(stored.goals).toHaveLength(3);
});

test("reports unreadable data and leaves it untouched", async ({ page }) => {
  const raw = '{"version":1,"goals":[{"id":"x","title":"';
  await seedRaw(page, raw);
  await page.goto("/");
  await expect(page.getByText(unreadable)).toBeVisible();
  await expect(button(page, "New goal").and(page.locator(":enabled"))).toHaveCount(0);
  await button(page, "Menu").click();
  await expect(button(page, "Tidy the sky")).toBeDisabled();
  await page.reload();
  await expect(page.getByText(unreadable)).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(raw);
});

test("starts over only after a confirmation", async ({ page }) => {
  await seedRaw(page, "certainly not a sky");
  await page.goto("/");
  await button(page, "Start from an empty sky").click();
  await expect(page.getByText("The current data will be permanently replaced.")).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe("certainly not a sky");
  await page.getByRole("dialog").getByRole("button", { name: "Start from an empty sky" }).click();
  await expect(page.getByText("Your sky is still empty.")).toBeVisible();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY)).toEqual({ version: 1, goals: [] });
});

test("warns that changes are lost when the storage is full", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (this === window.localStorage) throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await open(page);
  await create(page, "Never kept");
  await expect(page.getByText(unsaved)).toBeVisible();
});

test("warns when the storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await open(page);
  await expect(page.getByText(unsaved)).toBeVisible();
  await create(page, "In memory only");
  await expect(page.getByText(unsaved)).toBeVisible();
});

test("picks up changes from another tab instead of overwriting them", async ({ page, context }) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await create(page, "From the first tab");
  await expect(star(other, "From the first tab")).toBeVisible();
  await create(other, "From the second tab");
  await expect(star(page, "From the second tab")).toBeVisible();
  await expect(star(page, "From the first tab")).toBeVisible();
});

test("closes the card of a star deleted in another tab", async ({ page, context }) => {
  await open(page, [goal("a", "Fleeting", 500, 300)]);
  await select(page, "Fleeting");
  const other = await context.newPage();
  await other.goto("/");
  await other.evaluate((key) => localStorage.setItem(key, JSON.stringify({ version: 1, goals: [] })), KEY);
  await expect(star(page, "Fleeting")).toHaveCount(0);
  await expect(titleField(page)).toHaveCount(0);
});

test("keeps what is being typed when another tab changes the same goal", async ({ page, context }) => {
  await open(page, [goal("a", "Cycling", 500, 300)]);
  await select(page, "Cycling");
  await titleField(page).fill("Ride a bike in the mou");
  const other = await context.newPage();
  await other.goto("/");
  await other.evaluate(
    ([key, value]) => localStorage.setItem(key!, value!),
    [KEY, JSON.stringify({ version: 1, goals: [goal("a", "Renamed elsewhere", 500, 300)] })],
  );
  await expect(star(page, "Renamed elsewhere")).toBeVisible();
  await expect(titleField(page)).toHaveValue("Ride a bike in the mou");
  await expect(titleField(page)).toBeFocused();
});

test("keeps the check of a parent through a reload", async ({ page }) => {
  await open(page, [
    goal("p", "House move", 640, 200),
    goal("c", "Boxes", 640, 400, { parentIds: ["p"] }),
  ]);
  await select(page, "House move");
  await doneBox(page).check();
  await page.reload();
  await expect(star(page, "House move")).toHaveAccessibleName("House move, done, 0 of 1");
  await expect(star(page, "Boxes")).toHaveAccessibleName("Boxes, to do");
  await select(page, "House move");
  await expect(doneBox(page)).toBeChecked();
});
