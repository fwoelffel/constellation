import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, heading, mark, open, trip } from "./helpers";

test.use({ viewport: { width: 393, height: 659 }, hasTouch: true }); // Safari on an iPhone 15 Pro

const long = [...trip, ...["hotel", "flight", "guide", "phrases", "shoes", "map"].map((id) => goal(id, `Pack the ${id}`, { parentIds: ["j"] }))];
const handle = (page: Page) => button(page, "The whole list");
const top = async (page: Page) => (await heading(page).boundingBox())!.y;

test("on a phone, the list of a constellation is a drawer that slides up over the sky", async ({ page }) => {
  await open(page, long, "2027-01-09");
  await begin(page).click();
  await expect(handle(page)).toHaveAttribute("aria-expanded", "false");
  const low = await top(page);
  expect(low).toBeGreaterThan(659 * 0.62); // the valley is seen over it
  await expect(mark(page, "Pack the map")).not.toBeInViewport();
  await handle(page).click();
  await expect(handle(page)).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => top(page)).toBeCloseTo(low - 659 * 0.6, 0);
  await handle(page).press("Enter"); // not a click: Playwright may press twice what moves under its pointer
  await expect(handle(page)).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => top(page)).toBeCloseTo(low, 0);
  // The next constellation is told from its first words.
  await handle(page).click();
  await expect(handle(page)).toHaveAttribute("aria-expanded", "true");
  await button(page, "Garden").first().click();
  await expect(heading(page)).toContainText("Garden");
  await expect.poll(() => top(page)).toBeCloseTo(low, 0);
});

test("the drawer opens with the keyboard", async ({ page }) => {
  await open(page, long, "2027-01-09");
  await begin(page).click();
  await expect(heading(page)).toBeFocused();
  await expect(handle(page)).toBeVisible(); // it comes once the words are measured
  await page.keyboard.press("Shift+Tab");
  await expect(handle(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(handle(page)).toHaveAttribute("aria-expanded", "true");
});

test("a short list has nothing to open", async ({ page }) => {
  await open(page, [goal("g", "Garden", { done: true }), goal("w", "Plant", { parentIds: ["g"], done: true })], "2027-01-09");
  await begin(page).click();
  await expect(heading(page)).toContainText("Garden");
  await expect(handle(page)).toHaveCount(0);
});

test("the hill comes higher for the page of a star, and goes down after it", async ({ page }) => {
  await open(page, long, "2027-01-09");
  const hill = () => page.locator(".tn-hills").evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).f);
  await begin(page).click();
  await expect.poll(hill).toBe(0);
  await heading(page).getByRole("button", { name: /^Japan/ }).click();
  await expect.poll(hill).toBeLessThan(-80);
  await button(page, "Back to the sky").click();
  await expect.poll(hill).toBe(0);
});

test("a long sentence lifts the hill of the arrival rather than scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const title = "a long title which takes several lines";
  await open(page, ["One", "Two", "Three"].map((n) => goal(n, `${n}, ${title}`, { due: "2027-01-05" })), "2027-01-02");
  const hill = () => page.locator(".tn-hills").evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).f);
  await expect.poll(hill).toBeLessThan(-80);
  await expect(begin(page)).toBeInViewport();
});
