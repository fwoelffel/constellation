import { expect, test, type Page } from "@playwright/test";
import { alert, button, card, create, doneBox, doneOnField, goal, ink, inSky, kept, open, openTonight, seedRaw, star, titleField } from "./helpers";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
test.skip(({ browserName }) => browserName === "firefox", "Playwright gives Firefox no coarse pointer");

type Point = { x: number; y: number };

const orchard = () => [
  goal("p", "Orchard", 640, 200),
  goal("a", "Seedlings", 440, 400, { parentIds: ["p"] }),
  goal("b", "Watering", 840, 400, { parentIds: ["p"] }),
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

const centre = async (page: Page, title: string): Promise<Point> => {
  const { x, y, width, height } = (await star(page, title).locator(".glyph").boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
};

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
  await button(page, "Menu").tap();
  expect(await small()).toEqual([]);
  await button(page, "Galaxies").tap();
  await expect(page.getByRole("region", { name: "Galaxies" })).toBeVisible();
  expect(await small()).toEqual([]);
});

test("shows every star at first, and again once a card is closed", async ({ page }) => {
  await open(page, orchard());
  const isAllInView = () => page.locator(".sky-scroll").evaluate((room) => {
    const { left, right, top, bottom } = room.getBoundingClientRect();
    return [...room.querySelectorAll(".star .glyph")].every((glyph) => {
      const box = glyph.getBoundingClientRect();
      return box.left >= left && box.right <= right && box.top >= top && box.bottom <= bottom;
    });
  });
  await expect.poll(isAllInView).toBe(true);
  await star(page, "Watering").tap();
  await expect.poll(isAllInView).toBe(false);
  await card(page, "Watering").getByRole("button", { name: "Close" }).tap();
  await expect.poll(isAllInView).toBe(true);
  await page.setViewportSize({ width: 740, height: 360 });
  await expect.poll(isAllInView).toBe(true);
});

test("zooms from the first view, not from another", async ({ page }) => {
  await open(page, orchard());
  const zoom = () => page.locator(".sky-scroll").evaluate((room) => parseFloat(getComputedStyle(room).getPropertyValue("--zoom")));
  const first = await zoom();
  expect(first).toBeLessThan(1);
  await button(page, "Zoom in").tap();
  await expect.poll(zoom).toBeCloseTo(first * 1.4);
  await button(page, "Show all").tap();
  await expect.poll(zoom).toBeCloseTo(first);
  await button(page, "Zoom out").tap();
  await expect.poll(zoom).toBeLessThanOrEqual(first);
});

test("leaves the end of a card within reach under a notice, in a low window", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 300 });
  await open(page, orchard());
  await button(page, "Menu").tap();
  await button(page, "Tidy the sky").tap();
  await expect(button(page, "Put it back")).toBeInViewport({ ratio: 1 });
  await button(page, "Zoom in").tap({ timeout: 3_000 });
});

test("does not bring the calendar back once the due date is removed", async ({ page }) => {
  await open(page, [goal("a", "Seedlings", 440, 400, { due: "2027-02-01" })]);
  await star(page, "Seedlings").tap();
  await button(page, "Remove the due date").tap();
  await expect(card(page, "Seedlings").getByRole("heading", { name: "Goal", exact: true })).toBeFocused();
  await expect(page.locator('input[name="due"]')).toHaveValue("");
});

test("keeps the first goal in view once its card is closed", async ({ page }) => {
  await open(page);
  await create(page, "Orchard");
  await expect(star(page, "Orchard").locator(".glyph")).toBeInViewport({ ratio: 1 });
});

test("opens a card at its top, without the keyboard, and keeps Close at hand", async ({ page }) => {
  await open(page, orchard());
  await star(page, "Orchard").tap();
  await expect(card(page, "Orchard").getByRole("heading", { name: "Goal", exact: true })).toBeFocused();
  await expect(titleField(page)).toBeInViewport({ ratio: 1 });
  await button(page, "Delete").scrollIntoViewIfNeeded();
  await expect(titleField(page)).not.toBeInViewport();
  const close = card(page, "Orchard").getByRole("button", { name: "Close" });
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(card(page, "Orchard")).toBeHidden();
  await button(page, "New goal").tap();
  await expect(titleField(page)).toBeFocused();
});

test("puts the panel beside the sky on a phone held sideways", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await open(page, orchard());
  const [night, panel] = [(await page.locator(".night").boundingBox())!, (await page.locator(".panel").boundingBox())!];
  expect(panel.x).toBeGreaterThanOrEqual(night.x + night.width - 1);
  expect(night.height).toBeGreaterThan(240);
});

test("moves the sky with a finger put beside a star, and opens the star under one that trembles", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "no finger to move here");
  await open(page, orchard());
  await page.getByRole("region", { name: "Notebook" }).getByRole("button", { name: "Close" }).tap();
  const before = await centre(page, "Orchard");
  const beside = { x: before.x, y: before.y + 34 }; // on its title
  await swipe(page, beside, { x: beside.x + 30, y: beside.y + 30 }, { x: beside.x + 60, y: beside.y + 60 });
  const after = await centre(page, "Orchard");
  expect(after.x - before.x).toBeGreaterThan(40);
  expect(after.y - before.y).toBeGreaterThan(40);
  await expect(card(page, "Orchard")).toBeHidden();
  await swipe(page, after, { x: after.x + 6, y: after.y + 5 });
  await expect(card(page, "Orchard")).toBeVisible();
});

test("opens the nearest star when a finger just misses it", async ({ page }) => {
  await open(page, orchard());
  await page.getByRole("region", { name: "Notebook" }).getByRole("button", { name: "Close" }).tap();
  const { x, y } = await centre(page, "Seedlings");
  await page.touchscreen.tap(x, y - 20); // Chromium finds the star by itself, Safari does not
  await expect(card(page, "Seedlings")).toBeVisible();
});

test("comes back to the card of the goal once it is linked", async ({ page }) => {
  await open(page, [...orchard(), goal("c", "Pruning", 640, 600)]);
  await star(page, "Orchard").tap();
  await button(page, "Link an existing goal").tap();
  await star(page, "Pruning").tap();
  await expect(card(page, "Orchard").getByRole("checkbox", { name: "Pruning" })).toBeFocused();
});

test("does not check a goal because Safari wrote today in its empty date", async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS) as (...query: string[]) => boolean;
    CSS.supports = (...query: string[]) => query[0] === "-webkit-touch-callout" || supports(...query);
  });
  await open(page, orchard());
  await star(page, "Seedlings").tap();
  await doneOnField(page).fill("2027-01-10");
  await doneOnField(page).blur();
  await expect(doneOnField(page)).toHaveValue("");
  await expect(doneBox(page)).not.toBeChecked();
  await expect(alert(page, "For today, check “Done”.")).toBeVisible();
  await doneOnField(page).fill("2027-01-09");
  await doneOnField(page).blur();
  await page.reload();
  await star(page, "Seedlings").tap();
  await expect(doneOnField(page)).toHaveValue("2027-01-09");
});

test("in ?tonight, a long constellation scrolls under the finger, and the sky above it is still touched", async ({ page, browserName }) => {
  const steps = Array.from({ length: 20 }, (_, i) => goal(`s${i}`, `Step ${i + 1}.`, 100 + i * 60, 500, { parentIds: ["j"] }));
  await openTonight(page, [goal("j", "Japan", 640, 300), ...steps]);
  await button(page, "Begin the visit").click();
  await expect(page.getByRole("heading", { level: 2 })).toContainText("Japan");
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

test("in ?tonight, a finger has a line of 44 px to aim at, and fields do not zoom the page", async ({ page }) => {
  await openTonight(page, orchard());
  /** What a finger can hit around each control. The words of a sentence are left out: the nearest one is pressed. */
  const small = () => page.evaluate(() => {
    const controls = [...document.querySelectorAll<HTMLElement>(".tonight :is(button:not(.tn-star), input)")];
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
  await expect(button(page, "Begin the visit")).toBeVisible();
  await expect.poll(small).toEqual([]);
  await button(page, "Begin the visit").tap();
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

test("in ?tonight, a day nobody chose changes nothing: Safari writes today in an empty date", async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS) as (...query: string[]) => boolean;
    CSS.supports = (...query: string[]) => query[0] === "-webkit-touch-callout" || supports(...query);
  });
  await openTonight(page, [goal("p", "Piano", 640, 200)]);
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
