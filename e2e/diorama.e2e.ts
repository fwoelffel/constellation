import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, inSky, open, trip } from "./helpers";

/** The parts of the valley that are in the view, once its pictures are there. */
const stage = (page: Page) => page.locator(".tn-scene:not([inert]) .tn-stage").first();
const evening = [...trip, goal("m", "Give a concert"), goal("l", "Learn a piece", { parentIds: ["m"] })];
/** Opens the app in this style, on another day than the one of the tests if one is given. */
async function dress(page: Page, day?: string) {
  await page.addInitScript(() => localStorage.setItem("constellation:style", "diorama"));
  await open(page, evening, "2027-01-09");
  if (!day) return;
  await page.clock.setFixedTime(new Date(`${day}T21:00:00+02:00`));
  await page.reload();
}

for (const [name, viewport] of [["a computer", { width: 1280, height: 800 }], ["a phone", { width: 390, height: 844 }]] as const)
  test.describe(`on ${name}`, () => {
    test.use({ viewport });

    test("a whole visit in the diorama goes without an error, and a star lights what it brings", async ({ page }) => {
      const errors: string[] = [];
      // WebKit says on Linux that it does not know a word of the viewport of index.html, whatever the style.
      page.on("console", (message) => message.type() === "error" && !message.text().includes("interactive-widget") && errors.push(message.text()));
      page.on("pageerror", (error) => errors.push(error.message));
      await dress(page);
      await expect(stage(page)).toHaveAttribute("data-there", "true");
      await expect(stage(page)).toHaveCSS("opacity", "1");
      await begin(page).click();
      await expect(begin(page)).toHaveCount(0);
      const voice = page.locator(".tn-voice");
      const end = page.locator('[data-mode="end"]');
      for (let i = 0; i < 8 && (await end.count()) === 0; i++) {
        if (await page.getByText("“Give a concert” is one star away").isVisible()) {
          await button(page, "Light it").click();
          await expect(inSky(page, "Give a concert, done")).toBeVisible();
          await expect(page.locator(".tn-scene:not([inert]) .tn-find[data-lit]")).toHaveCount(3);
        }
        const words = await voice.innerText();
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => voice.innerText()).not.toBe(words);
      }
      await expect(end).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  });

test("the visit goes on when the pictures of the diorama cannot be downloaded", async ({ page }) => {
  await page.route("**/*.webp*", (route) => (route.request().resourceType() === "image" ? route.abort() : route.continue()));
  await dress(page);
  await expect(stage(page)).toHaveAttribute("data-there", "true");
  await begin(page).click();
  await expect(begin(page)).toHaveCount(0);
  await expect(inSky(page, "Japan")).toBeVisible();
});

test("it rains in the diorama on some evenings, but not when motion is reduced", async ({ page }) => {
  await dress(page, "2027-05-21");
  const rain = page.locator('[data-falls="rain"]');
  await expect(rain).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(rain).toBeHidden();
});

test("a shooting star crosses the clear nights of the diorama, each time elsewhere, unless the valley is held", async ({ page }) => {
  await dress(page);
  const shooting = page.locator(".tn-shooting");
  const place = () => shooting.getAttribute("style");
  const first = await place();
  // It waits for half a minute at least: the test goes straight to its end.
  await shooting.evaluate((star) => star.getAnimations()[0]!.finish());
  await expect.poll(place).not.toBe(first);
  await expect(shooting).not.toHaveCSS("animation-name", "none");
  await button(page, "Every star").click();
  await button(page, "Hold the valley still").click();
  await expect(shooting).toHaveCSS("animation-name", "none");
  await expect(shooting).toHaveCSS("opacity", "0");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(shooting).toHaveCount(0);
});

test("no shooting star crosses the rain of the diorama, nor a sky whose motion is reduced", async ({ page }) => {
  await dress(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".tn-shooting")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".tn-shooting")).toHaveCSS("opacity", "0");
  await page.clock.setFixedTime(new Date("2027-05-21T21:00:00+02:00"));
  await page.reload();
  await expect(stage(page)).toHaveAttribute("data-there", "true");
  await expect(page.locator(".tn-shooting")).toHaveCount(0);
});
