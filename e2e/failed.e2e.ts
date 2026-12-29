import { expect, test, type Page } from "@playwright/test";
import { card, childField, doneBox, doneOnField, failedBox, goal, open, select, star } from "./helpers";

const goals = (synced = false) => [
  goal("m", "Marathon", 450, 160, { synced }),
  goal("s", "Shoes", 300, 380, { parentIds: ["m"], done: true }),
  goal("c", "Club", 600, 380, { parentIds: ["m"], due: "2027-01-02" }),
];
const dying = (page: Page) =>
  page.locator(".death").evaluateAll((deaths) => deaths.flatMap((death) => death.getAnimations({ subtree: true })).length);

test("lets a star die without its links or its parent, keeps it so, then tries again", async ({ page }) => {
  await open(page, goals());
  await select(page, "Club");
  await failedBox(page).press("Space"); // Safari does not focus a clicked box
  await expect.poll(() => dying(page), { intervals: [20] }).toBeGreaterThan(0);
  await expect(failedBox(page)).toBeFocused();
  await expect(doneOnField(page)).toHaveCount(0);
  await expect(star(page, "Club")).toHaveAccessibleName("Club, failed"); // no longer overdue
  await expect(star(page, "Marathon")).toHaveAccessibleName("Marathon, to do, 1 of 2, 1 failed");
  await expect(page.locator('.links [data-child="c"] .light')).toHaveClass(/cut/);
  await expect(page.locator(".satellite.failed")).toHaveCount(1);

  await page.reload();
  const notebook = page.getByRole("region", { name: "Notebook" });
  await expect(notebook).toContainText("1 of 3 done, 1 failed");
  await expect(notebook.getByRole("checkbox", { name: "Club" })).toHaveCount(0);
  await expect(notebook.getByRole("checkbox", { name: "Marathon" })).toBeVisible();
  await expect(star(page, "Club")).toHaveAccessibleName("Club, failed");
  expect(await dying(page)).toBe(0);
  await select(page, "Marathon");
  await expect(card(page, "Marathon").getByRole("listitem").filter({ hasText: "Club" })).toContainText("Failed");

  await select(page, "Club");
  await failedBox(page).uncheck();
  await expect(star(page, "Club")).toHaveAccessibleName("Club, to do, overdue");
  await expect(doneOnField(page)).toBeVisible();
  await failedBox(page).check();
  await doneBox(page).check();
  await expect(star(page, "Club")).toHaveAccessibleName("Club, done");
  await expect(failedBox(page)).not.toBeChecked();
  await failedBox(page).check();
  await expect(doneBox(page)).not.toBeChecked();
});

test("says which failed sub-goal keeps a synced goal from being checked", async ({ page }) => {
  await open(page, goals(true).map((it) => (it.id === "c" ? { ...it, failed: true } : it)));
  await select(page, "Marathon");
  await doneBox(page).click();
  await expect(page.getByRole("alert")).toHaveText("“Club” has failed. Uncheck “Failed” in its card, or remove its link, to check this goal.");
  await expect(doneBox(page)).not.toBeChecked();
});

test("dies at once when motion is reduced, and shows it in read-only mode", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals());
  await select(page, "Marathon");
  await failedBox(page).check();
  expect(await dying(page)).toBe(0);
  await expect(star(page, "Marathon").locator(".relic")).toHaveCSS("opacity", "1");
  await expect(star(page, "Marathon").locator(".core")).toHaveCSS("opacity", "0");
  await expect(star(page, "Shoes")).toHaveAccessibleName("Shoes, done");
  await expect(childField(page)).toBeVisible();
  await page.goto("/?readonly=true");
  await star(page, "Marathon").click();
  await expect(card(page, "Marathon")).toContainText("Failed");
});

test("keeps the day a goal failed, never a future one, until it is tried again", async ({ page }) => {
  const failureDate = page.getByLabel(/^Failure date/);
  const line = page.locator(".failed-line");
  await open(page, [goal("a", "Club", 450, 200), goal("b", "Shoes", 700, 300)]);
  await select(page, "Club");
  await failedBox(page).check();
  await expect(line).toHaveText("Failed");
  await failureDate.fill("2027-01-10"); // today checks nothing here
  await failureDate.blur();
  await expect(line).toHaveText("Failed on 10 Jan 2027");
  await failureDate.fill("2027-01-11");
  await failureDate.blur();
  await expect(page.getByRole("alert")).toHaveText("A goal cannot have failed in the future.");
  await failureDate.fill("2027-01-03");
  await failureDate.blur();
  await page.reload();
  await select(page, "Club");
  await expect(line).toHaveText("Failed on 3 Jan 2027");
  await failedBox(page).uncheck();
  await expect(doneOnField(page)).toHaveValue("");

  await select(page, "Shoes");
  await doneOnField(page).fill("2027-01-05");
  await failedBox(page).click(); // the date typed just before is kept
  await expect(line).toHaveText("Failed on 5 Jan 2027");
});
