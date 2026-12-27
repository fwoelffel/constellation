import { expect, test } from "@playwright/test";
import { button, card, goal, open, seedRaw, star } from "./helpers";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
test.skip(({ browserName }) => browserName === "firefox", "Playwright gives Firefox no coarse pointer");


const orchard = () => [
  goal("p", "Orchard", 640, 200),
  goal("a", "Seedlings", 440, 400, { parentIds: ["p"] }),
  goal("b", "Watering", 840, 400, { parentIds: ["p"] }),
];
test("gives fingers 44 px to aim at, and fields that do not zoom the page", async ({ page }) => {
  await seedRaw(page, JSON.stringify({
    version: 1,
    galaxies: [{ id: "g", name: "House" }],
    goals: [
      goal("p", "Orchard", 640, 200, { due: "2027-01-12", galaxyIds: ["g"] }),
      goal("a", "Seedlings", 440, 400, { parentIds: ["p"] }),
      goal("b", "Watering", 840, 400, { parentIds: ["p", "a"] }),
    ],
  }));
  await open(page);
  /** What a finger can hit around each control: a label counts for its box. */
  const small = () => page.evaluate(() => {
    const controls = [...document.querySelectorAll<HTMLElement>("button:not(.star), select, input, summary")];
    return controls.filter((e) => e.checkVisibility({ visibilityProperty: true })).flatMap((e) => {
      e.scrollIntoView({ block: "center" });
      const { x, y, width, height } = e.getBoundingClientRect();
      const [cx, cy] = [x + width / 2, y + height / 2];
      const isHit = (dx: number, dy: number) => {
        const hit = document.elementFromPoint(cx + dx, cy + dy);
        return hit !== null && (e.contains(hit) || hit.closest("label")?.contains(e) === true);
      };
      const reach = (dx: number, dy: number) => {
        let far = 0;
        while (far < 60 && isHit(dx * (far + 1), dy * (far + 1))) far++;
        return far;
      };
      const isLarge = reach(-1, 0) + reach(1, 0) >= 43 && reach(0, -1) + reach(0, 1) >= 43;
      return isLarge ? [] : [`${e.ariaLabel ?? e.textContent} ${Math.round(width)}x${Math.round(height)}`];
    });
  });
  expect(await small()).toEqual([]);
  await star(page, "Seedlings").tap();
  await expect(card(page, "Seedlings")).toBeVisible();
  await page.locator("details").evaluateAll((all) => all.forEach((e) => e.setAttribute("open", "")));
  expect(await small()).toEqual([]);
  const sizes = await page.locator("select, .card input:not([type=checkbox], [type=radio])").evaluateAll((all) => all.map((e) => parseFloat(getComputedStyle(e).fontSize)));
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
  await page.keyboard.press("Escape");
  await button(page, "More").tap();
  expect(await small()).toEqual([]);
  await button(page, "Galaxies").tap();
  await expect(page.getByRole("region", { name: "Galaxies" })).toBeVisible();
  expect(await small()).toEqual([]);
});

test("leaves the end of a card within reach under a notice, in a low window", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 300 });
  await open(page, orchard());
  await button(page, "More").tap();
  await button(page, "Tidy the sky").tap();
  await expect(button(page, "Put it back")).toBeInViewport({ ratio: 1 });
  await button(page, "Zoom in").tap({ timeout: 3_000 });
});

test("puts the panel beside the sky on a phone held sideways", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await open(page, orchard());
  const [night, panel] = [(await page.locator(".night").boundingBox())!, (await page.locator(".panel").boundingBox())!];
  expect(panel.x).toBeGreaterThanOrEqual(night.x + night.width - 1);
  expect(night.height).toBeGreaterThan(240);
});
