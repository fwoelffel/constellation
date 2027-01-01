import { expect, test, type Locator } from "@playwright/test";
import {
  alert, backToTheSky, begin, button, EIGHT_WEEKS_AGO, elsewhere, goal, heading, index, ink, inSky, line, mark, music,
  named, open, saved, seedRaw, sky, trip,
} from "./helpers";

test("a galaxy removed in another tab while it is being renamed does not hold the page", async ({ page }) => {
  await seedRaw(page, music);
  await open(page);
  await button(page, "Every star").click();
  await button(page, "Music").click();
  await ink(page, "Name of the galaxy").fill("Music and dance");
  await elsewhere(page, (sky) => sky.replace(/"galaxies":\[.*?\]/, '"galaxies":[]'));
  await expect(ink(page, "Name of the galaxy")).toHaveCount(0);
  await backToTheSky(page).click();
  await expect(index(page)).toHaveCount(0);
});

test("on a phone, every star is written on one page over the sky, and a title leads back to its constellation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, trip, EIGHT_WEEKS_AGO);
  await button(page, "Every star").click();
  const list = page.getByRole("dialog", { name: /^Every star/ });
  await expect(list).toBeVisible();
  await mark(page, "Plant the tomatoes").click();
  await expect(list.getByRole("status").filter({ hasText: "“Plant the tomatoes” is lit." })).toBeVisible();
  await line(page, "Plant the tomatoes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Back to the sky").click();
  await expect(heading(page)).toContainText("Garden");
});

test("beside the sky, every star stays on its page until it is hidden, and the choice is kept", async ({ page }) => {
  await open(page, trip, EIGHT_WEEKS_AGO);
  await expect(begin(page)).toBeVisible();
  await expect(index(page)).toHaveCount(0);
  await button(page, "Every star").click();
  await expect(index(page)).toBeVisible();
  await expect(begin(page)).toBeVisible();

  await line(page, "Renew my passport").click();
  await expect(page.getByRole("heading", { name: /“Renew my passport” was for 5 January/ })).toBeVisible();
  await expect(line(page, "Renew my passport")).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Escape");
  await expect(line(page, "Renew my passport")).toBeFocused();
  await mark(page, "Renew my passport").press("Space");
  await expect(page.locator("main").getByText("“Renew my passport” is lit.")).toBeVisible();
  await expect(mark(page, "Renew my passport")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("main").getByText("“Renew my passport” is dark again.")).toBeVisible();
  await expect(mark(page, "Renew my passport")).not.toBeChecked();
  await expect(mark(page, "Renew my passport")).toBeFocused();
  await ink(page, "New star").fill("Learn to sail by 20 August");
  await page.keyboard.press("Enter");
  await expect(line(page, "Learn to sail")).toContainText("20 August");

  await page.reload();
  await expect(index(page)).toBeVisible();
  await backToTheSky(page).click();
  await expect(index(page)).toHaveCount(0);
  await expect(button(page, "Every star")).toBeFocused();
  await page.reload();
  await expect(begin(page)).toBeVisible();
  await expect(index(page)).toHaveCount(0);
});

test("beside the sky, every star slides in without throwing the valley about, or is there at once with “Reduce motion”", async ({ page }) => {
  /** Where all of the land is, even on its way. */
  const places = () =>
    page.locator(".tn-hills, .tn-scene:not([data-off]) :is(.tn-star, .tn-land, .tn-layer, .tn-find, .tn-mirror, .tn-alive)")
      .evaluateAll((all) => all.map((one) => getComputedStyle(one).transform));
  /** Presses this, and says what slides. */
  const slides = (press: Locator) =>
    press.evaluate(async (press: HTMLElement) => {
      const start = document.startViewTransition;
      let move: ViewTransition | undefined;
      document.startViewTransition = (draw) => (move = start.call(document, draw));
      press.click();
      document.startViewTransition = start;
      await move?.ready;
      return move ? document.getAnimations().map((one) => (one as CSSAnimation).animationName) : [];
    });
  await open(page, [...trip, ...["Book", "Pack"].map((title, i) => goal(`h${i}`, title, { parentIds: ["j"] }))]);
  await button(page, "Look around on my own").click();
  await page.keyboard.press("ArrowRight");

  for (const [press, list] of [[button(page, "Every star"), "tn-slide-in"], [backToTheSky(page), "tn-slide-out"]] as const) {
    expect(await slides(press)).toEqual(expect.arrayContaining(["tn-slide", "tn-shift", list]));
    const before = await places();
    await page.waitForTimeout(1000);
    expect(await places()).toEqual(before);
  }

  // Asked for again, it only goes to the line.
  await button(page, "Every star").click();
  await line(page, "Japan").click();
  expect(await slides(button(page, "all four"))).toEqual([]);
  await expect(line(page, "Japan")).toBeFocused();

  await backToTheSky(page).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await slides(button(page, "Every star"))).toEqual([]);
  await expect(index(page)).toBeVisible();
});

test("beside the sky, a key pressed before every star has begun to slide acts on the page that was asked for", async ({ page }) => {
  await open(page, sky);
  await button(page, "Look around on my own").click();
  // From the page itself: a key sent by the test may arrive too late to show it.
  const focusAfter = (word: string, ...keys: string[]) =>
    page.evaluate(([word, ...keys]) => {
      [...document.querySelectorAll("button")].find(({ textContent }) => textContent === word)!.click();
      for (const key of keys)
        document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      return document.activeElement!.textContent;
    }, [word, ...keys]);
  expect(await focusAfter("Every star", "Shift")).toBe("Back to the sky");
  expect(await focusAfter("Back to the sky", "Shift")).toBe("Every star");
  expect(await focusAfter("Every star", "Escape", "Shift")).toBe("Every star");
  await expect(index(page)).toHaveCount(0);
  // Nor does it act on what had the focus before.
  await named(page, "Finish the book").focus();
  expect(await focusAfter("Every star", "Enter")).toBe("Back to the sky");
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveCount(0);
});

test("beside the sky, every star leaves the same constellation in front of you, and the open star in view", async ({ page }) => {
  const wide = Array.from({ length: 12 }, (_, i) => goal(`s${i}`, `Step ${i}`, { parentIds: ["m"] }));
  await open(page, [...trip, goal("m", "Marathon"), ...wide]);
  await button(page, "Look around on my own").click();
  /** How far the star is from the middle, in parts of the view. */
  const offset = async (title: string) => {
    const [star, view] = [(await inSky(page, title).boundingBox())!, (await page.locator(".tn-view").boundingBox())!];
    return Math.abs((star.x + star.width / 2 - view.x) / view.width - 0.5);
  };
  for (const title of ["Aurora", "Garden", "Marathon"]) {
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => offset(title)).toBeLessThan(0.5);
    await button(page, "Every star").click();
    await expect(index(page)).toBeVisible();
    if (title !== "Marathon") await expect.poll(() => offset(title)).toBeLessThan(0.5);
    await backToTheSky(page).click();
    await expect(index(page)).toHaveCount(0);
    await expect.poll(() => offset(title)).toBeLessThan(0.5);
  }

  // The one furthest to the right of a constellation wider than the view.
  const offsets = await Promise.all(wide.map(async ({ title }) => ({ title, by: await offset(`${title},`) })));
  const { title } = offsets.filter(({ by }) => by < 0.44).toSorted((a, b) => b.by - a.by)[0]!;
  await inSky(page, `${title},`).click();
  await button(page, "Every star").click();
  await expect(index(page)).toBeVisible();
  await expect.poll(() => offset(`${title},`)).toBeLessThan(0.46);
});

test("a star at either end of a constellation wider than the view is in view once opened from its line", async ({ page }) => {
  const wide = Array.from({ length: 12 }, (_, i) => goal(`s${i}`, `Step ${i}`, { parentIds: ["m"] }));
  await open(page, [...trip, goal("m", "Marathon"), ...wide]);
  await button(page, "Every star").click();
  const view = (await page.locator(".tn-view").boundingBox())!;
  for (const { title } of wide) {
    await line(page, `${title}$`).click();
    await expect.poll(async () => {
      const star = (await inSky(page, `${title},`).boundingBox())!;
      return Math.abs((star.x + star.width / 2 - view.x) / view.width - 0.5);
    }, title).toBeLessThan(0.5);
  }
});

test("a line that is refused stays written, and Escape gives it up", async ({ page }) => {
  await open(page, trip);
  await button(page, "Every star").click();
  await ink(page, "New star").fill("y".repeat(300));
  await page.keyboard.press("Enter");
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await expect(ink(page, "New star")).toHaveValue("y".repeat(300));
  await expect(ink(page, "New star")).toHaveAttribute("aria-invalid", "true");
  await expect(ink(page, "New star")).toHaveAccessibleDescription(/^A title cannot be longer than 60 characters/);
  await page.keyboard.press("Escape");
  await expect(alert(page, /./)).toHaveCount(0);
  await expect(ink(page, "New star")).toHaveValue("");
  await expect(index(page)).toBeVisible();
});

test("a galaxy is renamed, then let go without its star once it is asked twice", async ({ page }) => {
  const galaxies = [{ id: "m", name: "Music" }, { id: "w", name: "Work" }];
  await seedRaw(page, JSON.stringify({ version: 1, goals: [goal("p", "Piano", { galaxyIds: ["m"] }), goal("r", "Report")], galaxies }));
  await open(page);
  await button(page, "Every star").click();
  await index(page).getByRole("button", { name: "Music", exact: true }).click();
  const name = ink(page, "Name of the galaxy");
  await name.fill("Work");
  await page.keyboard.press("Enter");
  await expect(alert(page, "Another galaxy already has this name.")).toBeVisible();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription(/^Another galaxy already has this name/);
  await name.fill("Songs");
  await page.keyboard.press("Enter");
  await expect(page.getByText("“Music” is now “Songs”.")).toBeVisible();

  await expect(button(page, "Delete it")).toHaveCount(1); // of the galaxy without stars: for the other, its name comes first
  await index(page).getByRole("button", { name: "Songs", exact: true }).click();
  await button(page, "Delete it").first().click();
  const question = page.getByRole("group", { name: "Delete “Songs”? Its star will stay." });
  await expect(question.getByRole("button", { name: "Keep it" })).toBeFocused(); // the safe answer
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(index(page).getByRole("button", { name: "Songs", exact: true })).toBeFocused();
  expect(await saved(page, "p")).toMatchObject({ galaxyIds: ["m"] });

  await page.keyboard.press("Enter");
  await button(page, "Delete it").first().click();
  await question.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByText("“Songs” is deleted. Its star stays.")).toBeVisible();
  await expect(inSky(page, "Piano")).toBeVisible();
  await expect(index(page).getByRole("button", { name: "Songs", exact: true })).toHaveCount(0);
  expect((await saved(page, "p"))!.galaxyIds ?? []).toEqual([]);

  await inSky(page, "Report").click();
  await button(page, "put it in a galaxy").click();
  await page.getByLabel("a galaxy to choose").selectOption("Work");
  await button(page, "That is all").click();
  await expect(page.getByText("It belongs to Work.")).toBeVisible();
  expect(await saved(page, "r")).toMatchObject({ galaxyIds: ["w"] });
});
