import { expect, test, type Page } from "@playwright/test";
import { contrast } from "../src/ui/contrast.fixture";
import { SEASONS } from "../src/ui/season";
import { begin, button, goal, heading, mark, open, trip } from "./helpers";

test.use({ viewport: { width: 393, height: 659 }, hasTouch: true }); // Safari on an iPhone 15 Pro

const long = [...trip, ...["hotel", "flight", "guide", "phrases", "shoes", "map"].map((id) => goal(id, `Pack the ${id}`, { parentIds: ["j"] }))];
const handle = (page: Page) => button(page, "The whole list");
/** How well the line of the handle is seen on the grass above it and under it, as drawn. 0 until the grass is there: the slope is plain before. */
const seen = async (page: Page) => {
  const { x, y } = (await handle(page).boundingBox())!;
  const shot = await page.screenshot({ clip: { x: x + 28, y: y + 23, width: 32, height: 12 } }); // 4 px of grass, 4 of the line, 4 of grass
  const { shades, colors } = await page.evaluate(async (src) => {
    const image = Object.assign(new Image(), { src });
    await image.decode();
    const pen = Object.assign(document.createElement("canvas"), { width: 32, height: 12 }).getContext("2d")!;
    pen.drawImage(image, 0, 0);
    const meanOf = (row: number, rows: number) => {
      const sum = [0, 0, 0];
      pen.getImageData(0, row, 32, rows).data.forEach((v, i) => i % 4 < 3 && (sum[i % 4]! += v / (32 * rows)));
      return `#${sum.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
    };
    return { shades: new Set(new Uint32Array(pen.getImageData(0, 0, 32, 3).data.buffer)).size, colors: [meanOf(0, 3), meanOf(5, 2), meanOf(9, 3)] as const };
  }, `data:image/png;base64,${shot.toString("base64")}`);
  const [above, line, under] = colors;
  return shades > 20 ? Math.min(contrast(line, above), contrast(line, under)) : 0;
};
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

for (const light of ["light", "dark"] as const)
  for (const season of SEASONS)
    test(`the handle is seen on each hill in ${season}, in ${light} colours`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: light, reducedMotion: "reduce" });
      await page.addInitScript((season) => {
        localStorage.setItem("constellation:season", season);
        localStorage.setItem("constellation:valley", "life"); // all the ground is lit: by night, its snow is pale
      }, season);
      const hills = ["First", "Second", "Third", "Fourth"]; // their grass is not at the same place
      await open(page, hills.flatMap((hill) => [goal(hill, hill), ...[1, 2, 3, 4, 5, 6].map((i) => goal(`${hill}${i}`, `${hill} step ${i}`, { parentIds: [hill] }))]), "2027-01-09");
      await page.clock.setFixedTime(new Date("2027-05-21T12:00:00+02:00")); // it rains, and the grass of the day is darker
      await page.reload();
      await begin(page).click();
      for (const hill of hills) {
        await expect(heading(page)).toContainText(hill);
        await expect.poll(() => seen(page), `${hill} hill`).toBeGreaterThanOrEqual(3);
        await page.keyboard.press("ArrowRight");
      }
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
