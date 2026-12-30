import { expect, test } from "@playwright/test";
import {
  alert, button, card, childField, closeNotebook, expectNoOverlap, goal, NOW, select, seedRaw, star, titleField,
} from "./helpers";

const galaxies = [{ id: "g", name: "House" }, { id: "w", name: "Work" }];
const goals = [
  goal("p", "Paint", 300, 120, { galaxyIds: ["g"] }),
  goal("b", "Budget", 300, 300, { parentIds: ["p"], galaxyIds: ["w"], due: "2027-01-04" }),
  goal("d", "Quote", 300, 480, { parentIds: ["b"] }),
  goal("r", "Report", 600, 120, { galaxyIds: ["w"] }),
];
const picker = (page: import("@playwright/test").Page) => page.getByLabel("Galaxy shown");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await seedRaw(page, JSON.stringify({ version: 1, goals, galaxies }));
  await page.goto("/");
});

test("shows one galaxy, with its direct neighbours greyed, through a reload", async ({ page }) => {
  await expect(button(page, /^Notebook/)).toContainText("1 overdue");
  await picker(page).selectOption("House");
  await expect(star(page, "Paint")).toHaveAccessibleName("Paint, to do, 0 of 1");
  await expect(star(page, "Budget")).toHaveAccessibleName("Budget, to do, 0 of 1, outside the galaxy");
  await expect(star(page, "Quote")).toHaveCount(0);
  await expect(star(page, "Report")).toHaveCount(0);
  await expect(button(page, /^Notebook/)).not.toContainText("overdue");
  await expect(page.getByRole("region", { name: "Notebook" })).toContainText("0 of 1 done");
  await page.reload();
  await expect(picker(page)).toHaveValue("g");

  // Joining the galaxy brings its own neighbour along, in a free place.
  await select(page, "Budget");
  await page.getByText("Galaxies Work").click();
  await page.getByRole("checkbox", { name: "House" }).check();
  await expect(star(page, "Budget")).toHaveAccessibleName(/overdue$/);
  await expect(star(page, "Quote")).toHaveAccessibleName("Quote, to do, outside the galaxy");
  await button(page, "Apply to the whole constellation (3)").click();
  await expect(page.getByRole("status")).toHaveText("Same galaxies for 3 goals.");
  await expect(star(page, "Quote")).toHaveAccessibleName("Quote, to do");
  await button(page, "Undo").click();
  await expect(star(page, "Quote")).toHaveAccessibleName("Quote, to do, outside the galaxy");
  await expectNoOverlap(page, ["Paint", "Budget", "Quote"]);
  await picker(page).selectOption("Whole sky");
  await expectNoOverlap(page, ["Paint", "Budget", "Quote", "Report"]);
});

test("creates a goal in the galaxy on screen, or in a new one that it then shows", async ({ page }) => {
  await picker(page).selectOption("House");
  await button(page, "New goal").click();
  await expect(page.getByText("Galaxies House")).toBeVisible();
  await titleField(page).fill("Lay the tiles");
  await button(page, "Create").click();
  await childField(page).fill("Grouting");
  await childField(page).press("Enter");
  await expect(star(page, "Grouting")).toHaveAccessibleName("Grouting, to do");
  await expect(picker(page)).toHaveValue("g");

  await button(page, "New goal").click();
  await titleField(page).fill("Swim");
  await page.getByText("Galaxies House").click();
  await page.getByRole("checkbox", { name: "House" }).uncheck();
  // Typed, not added: creating the goal does it.
  await page.getByRole("textbox", { name: "New galaxy" }).fill("work");
  await button(page, "Create").click();
  await expect(alert(page, "Another galaxy already has this name.")).toBeVisible();
  await page.getByRole("textbox", { name: "New galaxy" }).fill("Sport");
  await button(page, "Create").click();
  await expect(card(page, "Swim")).toBeVisible();
  await expect(picker(page).locator("option:checked")).toHaveText("Sport");
  await expect(star(page, "Lay the tiles")).toHaveCount(0);
});

test("renames and deletes a galaxy, and keeps its goals", async ({ page }) => {
  await picker(page).selectOption("House");
  await button(page, "Galaxies").click();
  const name = page.getByRole("textbox", { name: "Name of the galaxy “House”" });
  await name.fill("Work");
  await name.press("Enter");
  await expect(alert(page, "Another galaxy already has this name.")).toBeVisible();
  await name.press("Escape");
  await expect(name).toHaveValue("House");
  await name.fill("Home");
  await name.press("Enter");
  await expect(picker(page).locator("option:checked")).toHaveText("Home");
  await button(page, "Delete the galaxy “Home”").click();
  await button(page, "Delete the galaxy").click();
  await expect(picker(page)).toHaveValue("");
  await closeNotebook(page);
  await expect(star(page, "Paint")).toBeVisible();
  await expect(star(page, "Report")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Galaxies")).toBeFocused();
});

test("says when a galaxy is empty", async ({ page }) => {
  await button(page, "Galaxies").click();
  await page.getByRole("textbox", { name: "New galaxy" }).fill("Holidays");
  await page.keyboard.press("Enter");
  await picker(page).selectOption("Holidays");
  await expect(page.getByText("This galaxy is still empty.")).toBeVisible();
  await button(page, "Create a goal here").click();
  await expect(page.getByText("Galaxies Holidays")).toBeVisible();
});

test("travels between galaxies, then leaves nothing behind", async ({ page }) => {
  const trip = page.locator(".voyage canvas");
  await picker(page).selectOption("House");
  await expect(trip).toHaveCount(1);
  // Changing course on the way.
  await picker(page).selectOption("Work");
  await expect(trip).toHaveCount(1);
  await expect(trip).toHaveCount(0);
  await expect(page.locator(".voyage")).toBeEmpty();
  expect(await page.locator("[data-goal]").evaluateAll((stars) =>
    stars.map((star) => (star as HTMLElement).style).filter((s) => s.transform || s.opacity || s.willChange).length)).toBe(0);
  await expect(star(page, "Report")).toBeInViewport();
});

test("arrives in a few seconds even when each frame takes half a second", async ({ page }) => {
  const seconds = await picker(page).evaluate((select: HTMLSelectElement) => new Promise<number>((done) => {
    const real = window.requestAnimationFrame.bind(window);
    let clock = 0;
    window.requestAnimationFrame = (callback) => real(() => callback(clock));
    select.value = "g";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    const look = () => {
      if (!document.querySelector(".voyage canvas")) return done(clock / 1000);
      clock += 500;
      requestAnimationFrame(look);
    };
    look();
  }));
  expect(seconds).toBeGreaterThan(1);
  expect(seconds).toBeLessThan(8);
});

test("changes course from where the stars are", async ({ page }) => {
  await picker(page).selectOption("House");
  await page.waitForTimeout(700);
  const [before, after] = await picker(page).evaluate((select: HTMLSelectElement) => {
    const look = () => {
      const star = document.querySelector<HTMLElement>("[data-goal=b]")!;
      const { x, y, width } = star.querySelector(".glyph")!.getBoundingClientRect();
      return { x, y, width, opacity: Number(star.style.opacity || 1) };
    };
    const seen = look();
    select.value = "w";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return [seen, look()];
  });
  for (const key of ["x", "y", "width"] as const) expect(Math.abs(after![key] - before![key]), key).toBeLessThan(1.5);
  expect(after!.opacity).toBeCloseTo(before!.opacity, 1);
});

test("changes galaxy at once when the system asks to reduce motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await picker(page).selectOption("House");
  await expect(star(page, "Report")).toHaveCount(0);
  await expect(page.locator(".voyage")).toBeEmpty();
});
