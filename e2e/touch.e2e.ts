import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, heading, ink, inSky, kept, open } from "./helpers";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
test.skip(({ browserName }) => browserName === "firefox", "Playwright gives Firefox no coarse pointer");

type Point = { x: number; y: number };

const orchard = () => [
  goal("p", "Orchard"),
  goal("a", "Seedlings", { parentIds: ["p"] }),
  goal("b", "Watering", { parentIds: ["p"] }),
];

/** One finger that goes through these points. Only Chromium lets a test do it. */
async function swipe(page: Page, ...points: Point[]) {
  const touch = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: Point[]) => touch.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [points[0]!]);
  for (const point of points.slice(1)) await send("touchMove", [point]);
  await page.waitForTimeout(100); // held still: the sky does not fly on
  await send("touchEnd", []);
}

test("a long constellation scrolls under the finger, and the sky above it is still touched", async ({ page, browserName }) => {
  const steps = Array.from({ length: 20 }, (_, i) => goal(`s${i}`, `Step ${i + 1}.`, { parentIds: ["j"] }));
  await open(page, [goal("j", "Japan"), ...steps]);
  await begin(page).click();
  await expect(heading(page)).toContainText("Japan");
  // iOS scrolls nothing that lets the finger through, which no engine of Playwright shows.
  await expect(page.locator(".tn-voice")).toHaveCSS("pointer-events", "auto");

  if (browserName === "chromium") {
    const last = page.getByRole("checkbox", { name: "Step 20." });
    await expect(last).not.toBeInViewport();
    await swipe(page, { x: 200, y: 640 }, { x: 200, y: 400 }, { x: 200, y: 100 });
    await swipe(page, { x: 200, y: 640 }, { x: 200, y: 400 }, { x: 200, y: 100 });
    await swipe(page, { x: 200, y: 640 }, { x: 200, y: 400 }, { x: 200, y: 100 });
    await last.click({ trial: true }); // nothing covers it
    await page.locator(".tn-voice").evaluate((voice) => voice.scrollTo(0, 0));
  }

  await expect(page.locator(".tn-trails")).toBeHidden(); // the sky has turned
  const { x, y, width, height } = (await inSky(page, "Japan").boundingBox())!;
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await expect(button(page, "Back to the sky")).toBeVisible();
});

test("a finger has a line of 44 px to aim at, and fields do not zoom the page", async ({ page }) => {
  await open(page, orchard());
  /** What a finger can hit around each control. The words of a sentence are left out: the nearest one is pressed. */
  const small = () => page.evaluate(() => {
    const controls = [...document.querySelectorAll<HTMLElement>("button:not(.tn-star), input")];
    return controls.filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest("[inert]")).flatMap((e) => {
      e.scrollIntoView({ block: "center" });
      const { x, y, width, height } = e.getBoundingClientRect();
      const isHit = (dx: number, dy: number) => {
        const hit = document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy);
        return hit !== null && (e.contains(hit) || hit.closest("label")?.contains(e) === true);
      };
      const reach = (dx: number, dy: number) => {
        let far = 0;
        while (far < 60 && isHit(dx * (far + 1), dy * (far + 1))) far++;
        return far;
      };
      const isLarge = reach(-1, 0) + reach(1, 0) >= 22 && reach(0, -1) + reach(0, 1) >= 42; // whole pixels only
      return isLarge ? [] : [`${e.ariaLabel ?? e.textContent} ${Math.round(width)}x${Math.round(height)}`];
    });
  });
  await expect(begin(page)).toBeVisible();
  await expect.poll(small).toEqual([]);
  await begin(page).tap();
  await expect(page.getByRole("checkbox", { name: "Seedlings" })).toBeVisible();
  await expect.poll(small).toEqual([]);
  await inSky(page, "Orchard").press("Enter");
  await button(page, "Details").tap();
  await button(page, "on a day to come").press("Enter");
  const day = page.getByLabel("The day it lights up");
  await expect(day).toBeVisible();
  await expect.poll(small).toEqual([]);
  expect(await day.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
});

test("a day nobody chose changes nothing: Safari writes today in an empty date", async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS) as (...query: string[]) => boolean;
    CSS.supports = (...query: string[]) => query[0] === "-webkit-touch-callout" || supports(...query);
  });
  await open(page, [goal("p", "Piano")]);
  const before = await kept(page);
  await inSky(page, "Piano").tap();
  await button(page, "Details").tap();
  await button(page, "on a day to come").press("Enter");
  await page.getByLabel("The day it lights up").fill("2027-01-10");
  await button(page, "Every star").tap();
  await button(page, "Back to the sky").tap();
  await button(page, "New star").tap();
  await ink(page, "New star").fill("Cello");
  await button(page, "some day").press("Enter");
  await page.getByLabel("Its day").fill("2027-01-10");
  expect(await kept(page)).toBe(before);
  await ink(page, "New star").press("Enter");
  await expect(inSky(page, "Cello, to do")).toBeVisible();
  expect(await kept(page)).not.toMatch(/"(due|doneOn)":"/);
});

test("a finger just beside words presses them", async ({ page }) => {
  await open(page, orchard());
  await inSky(page, "Orchard").tap();
  const word = button(page, "no date");
  await expect(word).toBeVisible();
  // The words rise as they appear: once at rest, a finger just above them is over the sky.
  await expect.poll(() => page.evaluate(() =>
    document.getAnimations().some((one) => (one as CSSAnimation).animationName === "tn-speak" && one.playState === "running"))).toBe(false);
  const { x, y, width } = (await word.boundingBox())!;
  await page.touchscreen.tap(x + width / 2, y - 9);
  await expect(page.getByLabel("Its day", { exact: true })).toBeVisible();
});
