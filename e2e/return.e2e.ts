import { expect, test, type Page } from "@playwright/test";
import { alert, begin, button, EIGHT_WEEKS_AGO, ink, inSky, kept, open, sky, VISITS } from "./helpers";

const NEXT_DAY = new Date("2027-01-11T08:00:00+01:00");
const absence = "You were last here on 15 November 2026. Eight weeks have gone by.";
const theReturn =
  `${absence} “Finish the book” lit up on 20 December 2026, while you were away. The date of “Send the tax return” has passed.`;
const yesterday = (page: Page) => page.getByText("You were here yesterday.");
/** The page is seen again, as when an installed app is brought back. */
const seeAgain = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));

test("the return tells the absence, what lit up and what passed, all day long", async ({ page }) => {
  await open(page, sky, EIGHT_WEEKS_AGO);
  await expect(page.getByText("The nights go by:")).toBeVisible();
  await expect(page.getByText(theReturn)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("The nights go by:")).toHaveCount(0);

  await page.reload();
  await expect(page.getByText(theReturn)).toBeVisible();
  await page.clock.setFixedTime(NEXT_DAY);
  await page.reload();
  await expect(yesterday(page)).toBeVisible();
  await expect(page.getByText("while you were away")).toHaveCount(0);
});

test("left open until another day, it tells the return again and keeps what is being written", async ({ page }) => {
  await open(page, sky);
  await button(page, "New star").click();
  await ink(page, "New star").fill("Written late");
  await page.clock.setFixedTime(NEXT_DAY);
  await seeAgain(page);
  await expect(yesterday(page)).toBeVisible();
  expect((await kept(page))!.match(/"title":"Written late"/g)).toHaveLength(1);
  expect(JSON.parse((await kept(page, VISITS))!)).toEqual({ day: "2027-01-11", before: "2027-01-10" });

  // What cannot be kept holds the page where it is.
  await button(page, "New star").click();
  await expect(ink(page, "New star")).toHaveText("");
  await ink(page, "New star").fill("x".repeat(300));
  await page.clock.setFixedTime(new Date("2027-01-12T08:00:00+01:00"));
  await seeAgain(page);
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await expect(ink(page, "New star")).toHaveText("x".repeat(300));
});

test("“Reduce motion” shows no night going by, and everything at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const seen = window as unknown as { nights: boolean };
    seen.nights = false;
    new MutationObserver(() => {
      seen.nights ||= document.body?.textContent.includes("The nights go by") ?? false;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  /** Nothing moves by itself, and no words are still on their way. What only follows the scroll has a timeline of its own. */
  const expectStill = async () => {
    expect(await page.evaluate(() => document.getAnimations().filter((one) => one.timeline === document.timeline).length)).toBe(0);
    const pale = await page.locator("main p, main nav button").evaluateAll((all) =>
      all.filter((e) => getComputedStyle(e).visibility !== "visible" || getComputedStyle(e).opacity !== "1").map((e) => e.textContent));
    expect(pale).toEqual([]);
  };
  await open(page, sky, EIGHT_WEEKS_AGO);
  await expect(page.getByText(theReturn)).toBeVisible();
  await expectStill();
  await begin(page).click();
  await button(page, "Next: Send the tax return").click();
  await button(page, "Light it").click();
  await expect(page.getByText("“Send the tax return” is lit.")).toBeVisible();
  await expectStill();
  expect(await page.evaluate(() => (window as unknown as { nights: boolean }).nights)).toBe(false);
});

test("the nights since the last visit only go by when the evening begins", async ({ page }) => {
  await open(page, undefined, EIGHT_WEEKS_AGO);
  await ink(page, "New star").fill("Learn the piano");
  await button(page, "some day").press("Enter");
  await page.getByLabel("Its day", { exact: true }).fill("2027-02-01");
  await button(page, "Keep this day").click();
  await button(page, "Put it in the sky").click();
  await expect(inSky(page, "Learn the piano")).toBeVisible();
  const places = await inSky(page, "Learn the piano").evaluate(async (star) => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      seen.add((star as HTMLElement).style.transform);
      await new Promise((done) => setTimeout(done, 100));
    }
    return [...seen];
  });
  expect(places).toHaveLength(1);
});

test("the last words count the stars lit earlier the same evening", async ({ page }) => {
  await open(page, sky, EIGHT_WEEKS_AGO);
  await inSky(page, "Piano").click();
  await button(page, "Light it").click();
  await expect(page.getByText("“Piano” is lit")).toBeVisible();
  await page.reload();
  await button(page, "Look around on my own").click();
  await button(page, "The whole sky").click();
  await expect(page.getByText("Two stars shine, two more than on your last visit.")).toBeVisible();
});
