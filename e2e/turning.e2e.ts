import { expect, test } from "@playwright/test";
import { begin, button, EIGHT_WEEKS_AGO, goal, heading, inSky, mark, open, saved, trip, undo } from "./helpers";

test("the sky turns under the hand, and rests on one constellation only", async ({ page }) => {
  await open(page, [goal("a", "Alpha"), goal("a1", "One", { parentIds: ["a"] }),
    goal("b", "Beta"), goal("b1", "Two", { parentIds: ["b"] })]);
  await button(page, "Look around on my own").click();
  const [alpha, beta, trails] = [inSky(page, "Alpha"), inSky(page, "Beta"), page.locator(".tn-trails")];
  await expect(alpha).toBeInViewport();
  await expect(beta).not.toBeInViewport();
  await expect(trails).toBeHidden();

  await page.mouse.move(1100, 120);
  await page.mouse.down();
  await page.mouse.move(300, 120, { steps: 8 });
  await expect(trails).toBeVisible();
  await page.mouse.up();
  await expect(trails).toBeHidden();
  await expect(beta).toBeInViewport();
  await expect(alpha).not.toBeInViewport();

  // The whole sky, asked for on the way, does not keep the trails.
  await page.keyboard.press("ArrowLeft");
  await expect(trails).toBeVisible();
  await button(page, "The whole sky").click();
  await expect(trails).toBeHidden();
  await button(page, "Look around").click();
  await expect(alpha).toBeInViewport();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("ArrowRight");
  await expect(beta).toBeInViewport();
  await expect(trails).toBeHidden();
  await expect(alpha).not.toBeInViewport();
});

test("a drag faster than the screen rests, and speaks, where it lets go", async ({ page }) => {
  await open(page, [goal("a", "Alpha"), goal("a1", "One", { parentIds: ["a"] }),
    goal("b", "Beta"), goal("b1", "Two", { parentIds: ["b"] })]);
  await button(page, "Look around on my own").click();
  const [alpha, beta, words] = [inSky(page, "Alpha"), inSky(page, "Beta"), page.locator("[data-speech]")];
  await expect(alpha).toBeInViewport();
  await expect(beta).not.toBeInViewport();

  /** All in one task: nothing is drawn between the press and the release. */
  const flick = (...xs: number[]) =>
    page.evaluate((path) => {
      Element.prototype.setPointerCapture = () => {}; // it refuses a pointer made up here
      const under = document.elementFromPoint(path[0]!, 120)!;
      const send = (type: string, clientX: number, button: number, buttons: number) =>
        under.dispatchEvent(new PointerEvent(type,
          { bubbles: true, pointerType: "mouse", pointerId: 1, isPrimary: true, clientX, clientY: 120, button, buttons }));
      send("pointerdown", path[0]!, 0, 1);
      for (const x of path.slice(1)) send("pointermove", x, -1, 1);
      send("pointerup", path.at(-1)!, 0, 0);
    }, xs);

  await flick(1100, 700, 300, 700, 1090); // there and back
  await expect(page.locator(".tn-trails")).toBeHidden();
  await expect(words).toContainText("Alpha");
  await expect(alpha).toBeInViewport();
  await expect(beta).not.toBeInViewport();

  await flick(1100, 1000, 900, 800, 700, 600, 500, 400, 300);
  await expect(beta).toBeInViewport();
  await expect(alpha).not.toBeInViewport();
  await expect(words).toContainText("Beta");
});

test("a finger that swipes the sky, or the words, goes to the next constellation", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can be given a finger that slides");
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, trip, EIGHT_WEEKS_AGO);
  await expect(begin(page)).toBeVisible();
  const finger = await page.context().newCDPSession(page);
  const swipe = async (from: number, to: number, y: number) => {
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      finger.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    await touch("touchStart", from);
    for (let i = 1; i <= 6; i++) await touch("touchMove", from + ((to - from) * i) / 6);
    await touch("touchEnd");
  };
  await swipe(320, 60, 640);
  await expect(heading(page)).toContainText("Japan");
  await swipe(320, 60, 200);
  await expect(heading(page)).toContainText("Garden");
  await swipe(60, 320, 640);
  await expect(heading(page)).toContainText("Japan");
  await swipe(60, 320, 200);
  await expect(begin(page)).toBeVisible();
});

/** So many constellations, of two stars each. */
const constellations = (...titles: string[]) =>
  titles.flatMap((title) => [goal(title, title), goal(`${title} 1`, `Step to ${title}`, { parentIds: [title] })]);

test("on a phone, more constellations than there is room for dots still lead back", async ({ page }) => {
  const titles = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Eta", "Theta", "Iota"];
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, constellations(...titles));
  const back = button(page, "Turn back");
  await expect(begin(page)).toBeVisible();
  await expect(back).toHaveCount(0);
  for (const title of titles) {
    await page.keyboard.press("ArrowRight");
    await expect(heading(page)).toContainText(title);
  }
  await expect(page.getByText("9 / 9")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(button(page, "Visit again")).toBeVisible();

  const { width, height } = (await back.boundingBox())!;
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(heading(page)).toContainText("Iota");
  await back.click();
  await expect(heading(page)).toContainText("Theta");
  await expect(heading(page)).toBeFocused();
  await expect(page.getByText("8 / 9")).toBeVisible();
  for (const title of titles.slice(0, 7).reverse()) {
    await back.click();
    await expect(heading(page)).toContainText(title);
  }
  await back.click();
  await expect(begin(page)).toBeVisible();
  await expect(back).toHaveCount(0);
});

test("on a phone, what takes back the last change is as wide as a finger, and covers nothing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, constellations("Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Eta"));
  await begin(page).click();
  await mark(page, "Step to Alpha").click();
  await page.keyboard.press("ArrowRight");
  await expect(heading(page)).toContainText("Beta");
  for (const [width, hasDots] of [[320, false], [389, false], [390, true], [430, true]] as const) {
    await page.setViewportSize({ width, height: 844 });
    await expect(button(page, "Eta")).toHaveCount(hasDots ? 1 : 0);
    await expect(button(page, "Turn back")).toHaveCount(hasDots ? 0 : 1);
    const boxes = await page.locator(".tn-edge button:visible").evaluateAll((all) =>
      all.map((one) => ({ name: one.getAttribute("aria-label"), ...one.getBoundingClientRect().toJSON() }) as DOMRect & { name: string | null }));
    const mine = boxes.find(({ name }) => name === "Undo")!;
    expect(Math.min(mine.width, mine.height)).toBeGreaterThanOrEqual(44);
    const drawn = (await page.locator(".tn-undo svg").boundingBox())!;
    expect(drawn.x + drawn.width / 2, "its mark is in the middle").toBeCloseTo(mine.left + mine.width / 2, 0);
    boxes.slice(1).forEach(({ left }, i) => expect(left, `at ${width}px`).toBeGreaterThanOrEqual(boxes[i]!.right));
    expect(boxes.at(-1)!.right).toBeLessThanOrEqual(width);
  }
  await undo(page).click();
  await expect.poll(async () => (await saved(page, "Alpha 1"))?.done).toBe(false);
});

test("the sky stays under the finger that turns it, and comes back when it is let go too soon", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can be given a finger that slides");
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, trip, EIGHT_WEEKS_AGO);
  await begin(page).click();
  const japan = inSky(page, "Japan");
  const middle = () => japan.evaluate((star) => new DOMMatrix(getComputedStyle(star).transform).e);
  await expect.poll(middle).toBeGreaterThan(0);
  await expect(page.locator(".tn-trails")).toBeHidden();
  const rest = await middle();
  const finger = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
    finger.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: 200 }] });
  await touch("touchStart", rest);
  for (let by = 10; by <= 50; by += 10) await touch("touchMove", rest - by);
  // The first pixels only tell a slide from a press.
  await expect.poll(async () => Math.abs((await middle()) - (rest - 43))).toBeLessThan(2);
  await touch("touchEnd");
  await expect.poll(middle).toBeCloseTo(rest);
  await expect(heading(page)).toContainText("Japan");
});

for (const [name, width, height] of [["a phone", 390, 844], ["a tablet", 1024, 768]] as const)
  test(`pulled past its ends on ${name}, the sky follows the finger and the valley shows no cut edge`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, [goal("a", "Alpha"), goal("a1", "One", { parentIds: ["a"] }),
      goal("b", "Beta"), goal("b1", "Two", { parentIds: ["b"] })]);
    await button(page, name === "a phone" ? "Begin the visit" : "Look around on my own").click();
    const [alpha, beta, trails] = [inSky(page, "Alpha"), inSky(page, "Beta"), page.locator(".tn-trails")];
    /** Of the view, what the valley and the hill in front leave bare on each side. */
    const bare = () =>
      page.evaluate(() => {
        const view = document.querySelector(".tn-view")!.getBoundingClientRect();
        const boxes = (part: string) => [...document.querySelectorAll(part)].map((one) => one.getBoundingClientRect());
        const layers = boxes(".tn-scene:not([data-off]) .tn-ground > .tn-season > svg");
        const pictures = ["far", "meadow"].map((name) => boxes(`.tn-scene:not([data-off]) .tn-ground image[href*="/${name}-dark-"]`)); // side by side
        const parts = [...layers.map((one) => [one]), ...pictures, boxes(".tn-hill")];
        const lefts = parts.map((part) => Math.min(...part.map(({ left }) => left)));
        const rights = parts.map((part) => Math.max(...part.map(({ right }) => right)));
        return Math.max(0, ...lefts.map((left) => left - view.left), ...rights.map((right) => view.right - right));
      });
    /** A finger made up here, so that every browser has one. */
    const touch = (type: string, x: number) =>
      page.evaluate(([type, clientX]) => {
        Element.prototype.setPointerCapture = () => {}; // it refuses a pointer made up here
        document.querySelector(".tn-view")!.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType: "touch", pointerId: 9, isPrimary: true, clientX, clientY: 120 }));
      }, [type, x] as const);
    const pull = async (from: number, to: number) => {
      await touch("pointerdown", from);
      for (let i = 1; i <= 4; i++) await touch("pointermove", from + ((to - from) * i) / 4);
      await expect(trails).toBeVisible();
      expect(await bare()).toBeLessThan(1);
    };
    const [near, far] = [width * 0.1, width * 0.6];

    await expect(alpha).toBeInViewport();
    await expect(trails).toBeHidden();
    await expect.poll(bare).toBeLessThan(1); // it grows as it is shown
    const rest = (await alpha.boundingBox())!.x;
    await pull(near, far);
    await expect.poll(async () => (await alpha.boundingBox())!.x).toBeGreaterThan(rest + width * 0.2); // a slow device draws the finger late
    await touch("pointerup", near); // from further away, a phone goes back to the whole sky
    expect(await bare()).toBeLessThan(1);
    await expect(trails).toBeHidden();
    await expect(alpha).toBeInViewport();

    // Taken while the land is still on its way from the first constellation, then at rest on the last.
    await page.keyboard.press("ArrowRight");
    await pull(near, far);
    await touch("pointerup", near);
    await expect(beta).toBeInViewport();
    await expect(trails).toBeHidden();
    await pull(far, near);
    await touch("pointerup", far);
    await expect(trails).toBeHidden();
    await expect(beta).toBeInViewport();
  });
