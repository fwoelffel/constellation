import { expect, test } from "@playwright/test";
import {
  addChild, alert, button, childField, closeNotebook, create, doneBox, dueField, expectNoOverlap, goal, open, select, star, starBox,
  titleField,
} from "./helpers";

test("invites to create the first goal on an empty sky", async ({ page }) => {
  await open(page);
  await expect(page.getByText("Constellation", { exact: true })).toBeVisible();
  await expect(page.getByText("Your sky is still empty. Place your first star.")).toBeVisible();
  await button(page, "Create my first goal").click();
  await titleField(page).fill("Learn the piano");
  await titleField(page).press("Enter");
  await expect(star(page, "Learn the piano")).toHaveAccessibleName("Learn the piano, to do");
  await expect(page.getByText("Your sky is still empty.")).toBeHidden();
});

test("creates a main star from the top bar, then offers its first sub-goal", async ({ page }) => {
  await open(page);
  await button(page, "New goal").click();
  await titleField(page).fill("  See the northern lights  ");
  await button(page, "Create").click();
  await expect(star(page, "See the northern lights")).toHaveAttribute("aria-expanded", "true");
  await expect(childField(page)).toBeFocused();
  const title = page.getByText("See the northern lights", { exact: true }).filter({ visible: true });
  expect(Number(await title.evaluate((e) => getComputedStyle(e).fontWeight))).toBeGreaterThanOrEqual(600);
});

test("cancels a creation with Escape or Cancel", async ({ page }) => {
  await open(page);
  await button(page, "New goal").click();
  await titleField(page).fill("Given up");
  await titleField(page).press("Escape");
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await button(page, "New goal").click();
  await button(page, "Cancel").click();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(star(page, "Given up")).toHaveCount(0);
});

test("adds a sub-goal to a selected star", async ({ page }) => {
  await open(page);
  await create(page, "Run a marathon");
  await addChild(page, "Run a marathon", "Run 10 km");
  await expect(star(page, "Run a marathon")).toHaveAccessibleName("Run a marathon, to do, 0 of 1");
  await expect(star(page, "Run 10 km")).toHaveAccessibleName("Run 10 km, to do");
});

test("refuses a blank title with an explanation", async ({ page }) => {
  await open(page);
  await button(page, "New goal").click();
  await titleField(page).fill("    ");
  await titleField(page).press("Enter");
  await expect(alert(page, "Give your goal a title.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Your sky is still empty.")).toBeVisible();
});

test("edits title and due date, and removes the due date", async ({ page }) => {
  await open(page);
  await create(page, "Tidy the garage");
  await select(page, "Tidy the garage");
  await titleField(page).fill("Clear the garage");
  await dueField(page).fill("2027-01-22");
  await button(page, "Close").click();
  await expect(star(page, "Clear the garage")).toHaveAccessibleName("Clear the garage, to do, due in 12 days");
  await expect(star(page, "Tidy the garage")).toHaveCount(0);
  await select(page, "Clear the garage");
  await button(page, /^Remove the due date$/).click();
  await expect(star(page, "Clear the garage")).toHaveAccessibleName("Clear the garage, to do");
  await expect(page.getByText("12 days")).toHaveCount(0);
});

test("lights a leaf when checked and turns it off when unchecked", async ({ page }) => {
  await open(page);
  await create(page, "Plant a fig tree");
  await select(page, "Plant a fig tree");
  await doneBox(page).check();
  await expect(star(page, "Plant a fig tree")).toHaveAccessibleName("Plant a fig tree, done");
  await doneBox(page).uncheck();
  await expect(star(page, "Plant a fig tree")).toHaveAccessibleName("Plant a fig tree, to do");
});

test("counts direct sub-goals and checks the parents that become complete", async ({ page }) => {
  await open(page, [
    goal("h", "Health", 640, 120),
    goal("r", "Run", 420, 280, { parentIds: ["h"] }),
    goal("s", "Sleep", 860, 280, { parentIds: ["h"] }),
    goal("p", "Night plan", 640, 440, { parentIds: ["r", "s"] }),
    goal("m", "Watch", 260, 440, { parentIds: ["r"] }),
  ]);
  await expect(star(page, "Health")).toHaveAccessibleName("Health, to do, 0 of 2");
  await select(page, "Night plan");
  await doneBox(page).check();
  await expect(star(page, "Sleep")).toHaveAccessibleName("Sleep, done, 1 of 1");
  await expect(star(page, "Run")).toHaveAccessibleName("Run, to do, 1 of 2");
  await expect(star(page, "Health")).toHaveAccessibleName("Health, to do, 1 of 2");
  await select(page, "Watch");
  await doneBox(page).check();
  await expect(star(page, "Run")).toHaveAccessibleName("Run, done, 2 of 2");
  await expect(star(page, "Health")).toHaveAccessibleName("Health, done, 2 of 2");
});

test("lets a parent be checked and unchecked on its card, next to its progress", async ({ page }) => {
  await open(page, [
    goal("p", "Orchard", 640, 200, { due: "2027-01-20" }),
    goal("a", "Seedlings", 440, 400, { parentIds: ["p"], done: true }),
    goal("b", "Watering", 840, 400, { parentIds: ["p"] }),
  ]);
  await expect(page.getByText("10 days", { exact: true })).toBeVisible();
  await select(page, "Orchard");
  await expect(page.getByText("1 of 2", { exact: true }).first()).toBeVisible();
  await doneBox(page).check();
  // done with a satellite still dark: no due badge any more, sub-goals untouched
  await expect(star(page, "Orchard")).toHaveAccessibleName("Orchard, done, 1 of 2");
  await expect(star(page, "Watering")).toHaveAccessibleName("Watering, to do");
  await expect(page.getByText("10 days")).toHaveCount(0);
  await doneBox(page).uncheck();
  await expect(star(page, "Orchard")).toHaveAccessibleName("Orchard, to do, 1 of 2, due in 10 days");
  await expect(star(page, "Seedlings")).toHaveAccessibleName("Seedlings, done");
});

test("puts one satellite per direct sub-goal in orbit, lit when it is done and with a trail", async ({ page }) => {
  await open(page, [
    goal("p", "Orchard", 640, 200),
    goal("a", "Seedlings", 440, 400, { parentIds: ["p"], done: true }),
    goal("b", "Watering", 840, 400, { parentIds: ["p"] }),
  ]);
  const satellites = star(page, "Orchard").locator(".satellite");
  await expect(satellites).toHaveCount(2);
  await expect(star(page, "Orchard").locator(".satellite.lit")).toHaveCount(1);
  await expect(star(page, "Orchard").locator(".satellite.lit .wake")).toHaveCSS("opacity", "1");
  await expect(star(page, "Orchard").locator(".satellite:not(.lit) .wake")).toHaveCSS("opacity", "0");
  await expect(star(page, "Seedlings").locator(".satellite")).toHaveCount(0);
  const placeOf = () => satellites.first().locator(".dark").evaluate((dot) => dot.getBoundingClientRect().x);
  const start = await placeOf();
  await expect.poll(async () => Math.abs((await placeOf()) - start)).toBeGreaterThan(1);
  await select(page, "Watering");
  await doneBox(page).check();
  await expect(star(page, "Orchard").locator(".satellite.lit")).toHaveCount(2);
});

test("runs a messenger along the links to do, a swell along the done ones, up to the parent", async ({ page }) => {
  await open(page, [
    goal("p", "Orchard", 640, 200),
    goal("a", "Seedlings", 440, 400, { parentIds: ["p"], done: true }),
    goal("b", "Watering", 840, 400, { parentIds: ["p"] }),
  ]);
  await expect(page.locator(".flow .messenger")).toHaveCount(1);
  await expect(page.locator(".flow .swell")).toHaveCount(1);
  // How far it is from the child when it starts, and from the parent when it ends.
  const ends = (kind: string, child: string) => page.locator(kind).evaluate((mark, id) => {
    const centre = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x + width / 2, y + height / 2] as const;
    };
    const run = mark.getAnimations()[0]!;
    const { delay, duration } = run.effect!.getComputedTiming();
    run.pause();
    // Ten runs in a loop, each of which goes back unseen.
    const frames = (run.effect as KeyframeEffect).getKeyframes().filter(({ transform }) => transform);
    return [[frames[0]!.computedOffset + 1e-6, id], [frames[1]!.computedOffset, "p"]].map(([progress, star]) => {
      run.currentTime = delay! + Number(duration) * (9 + Number(progress)); // the delay is negative
      const [[x, y], [u, v]] = [centre(mark), centre(document.querySelector(`[data-goal="${star}"] .core`)!)];
      return Math.round(Math.hypot(x - u, y - v));
    });
  }, child);
  expect(await ends(".messenger", "b")).toEqual([0, 0]);
  expect(await ends(".swell", "a")).toEqual([0, 0]);
  await select(page, "Watering");
  await doneBox(page).check();
  await expect(page.locator(".flow .swell")).toHaveCount(2);
  await expect(page.locator(".dots.out")).toHaveCount(0);
});

test("keeps an unchecked parent so until a sub-goal is checked again", async ({ page }) => {
  await open(page, [
    goal("p", "Trip", 640, 200, { done: true }),
    goal("c", "Tickets", 640, 400, { parentIds: ["p"], done: true }),
  ]);
  const box = doneBox(page);
  await select(page, "Trip");
  await box.uncheck();
  await expect(star(page, "Trip")).toHaveAccessibleName("Trip, to do, 1 of 1");
  await select(page, "Tickets");
  await box.uncheck();
  await box.check();
  await expect(star(page, "Trip")).toHaveAccessibleName("Trip, done, 1 of 1");
  await box.uncheck();
  await expect(star(page, "Trip")).toHaveAccessibleName("Trip, done, 0 of 1");
});

test("keeps a done star done when it gets a sub-goal", async ({ page }) => {
  await open(page, [goal("a", "Orchard", 640, 300, { done: true })]);
  await expect(star(page, "Orchard")).toHaveAccessibleName("Orchard, done");
  await addChild(page, "Orchard", "Sow the radishes");
  await expect(star(page, "Orchard")).toHaveAccessibleName("Orchard, done, 0 of 1");
});

test("makes soon and overdue goals stand out, but not achieved or distant ones", async ({ page }) => {
  await open(page, [
    goal("a", "Visa", 150, 150, { due: "2027-01-22" }),
    goal("b", "Taxes", 450, 150, { due: "2027-01-10" }),
    goal("c", "Dentist", 750, 150, { due: "2027-01-09" }),
    goal("d", "Passport", 1050, 150, { due: "2027-01-08", done: true }),
    goal("e", "Holidays", 150, 450, { due: "2027-02-09" }),
    goal("f", "Move house", 450, 450, { due: "2027-02-10" }),
  ]);
  await expect(star(page, "Visa")).toHaveAccessibleName("Visa, to do, due in 12 days");
  await expect(page.getByText("12 days", { exact: true })).toBeVisible();
  await expect(page.getByText("30 days", { exact: true })).toBeVisible();
  await expect(page.getByText("31 days")).toHaveCount(0);
  await expect(page.getByRole("main").getByText("Today", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText("Overdue", { exact: true })).toHaveCount(1);
  await expect(star(page, "Taxes")).toHaveAccessibleName(/^Taxes, to do, .+/);
  await expect(star(page, "Dentist")).toHaveAccessibleName(/^Dentist, to do, .+/);
  await expect(star(page, "Passport")).toHaveAccessibleName("Passport, done");
  await expect(star(page, "Move house")).toHaveAccessibleName("Move house, to do");
});

test("refreshes the due badges when the tab is shown again on another day", async ({ page }) => {
  await open(page, [goal("a", "Contest", 640, 300, { due: "2027-01-22" })]);
  await expect(page.getByText("12 days", { exact: true })).toBeVisible();
  await page.clock.setFixedTime(new Date("2027-01-19T08:00:00+01:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("3 days", { exact: true })).toBeVisible();
});

test("shows titles as plain text", async ({ page }) => {
  await open(page);
  const title = '<img src=x onerror="window.pwned=1">';
  await create(page, title);
  await expect(page.getByRole("main").getByText(title, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => "pwned" in window)).toBe(false);
});

test("keeps the card entirely inside the window", async ({ page }) => {
  await open(page, [goal("a", "In the corner", 1195, 670)]);
  await select(page, "In the corner");
  for (const control of [
    titleField(page), childField(page), button(page, "Add"), button(page, "Delete"),
  ]) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }
});

test("stretches positions, not stars, on a larger window", async ({ page }) => {
  await open(page, [goal("a", "In the middle", 640, 372)]);
  const small = (await star(page, "In the middle").boundingBox())!;
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect
    .poll(async () => {
      const box = (await star(page, "In the middle").boundingBox())!;
      return Math.abs(box.x + box.width / 2 - 1070);
    })
    .toBeLessThan(40);
  const large = (await star(page, "In the middle").boundingBox())!;
  expect(large.width).toBeCloseTo(small.width, 0);
  expect(large.height).toBeCloseTo(small.height, 0);
});

test("scrolls on a smaller window", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await open(page, [goal("a", "Far away", 1180, 660)]);
  await select(page, "Far away");
});

test("lays out 30 goals on 1280 x 800 without overlap and with readable titles", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const titles: string[] = [];
  for (let main = 1; main <= 6; main++) {
    const parent = `Goal ${main}: finish the big project of the year`;
    await create(page, parent);
    titles.push(parent);
    for (let step = 1; step <= 4; step++) {
      const child = `Step ${main}.${step} to finish before the summer`;
      await addChild(page, parent, child);
      titles.push(child);
    }
  }
  expect(titles).toHaveLength(30);
  await expectNoOverlap(page, titles);
  for (const title of titles) {
    const text = page.getByText(title, { exact: true }).filter({ visible: true });
    const shape = await text.evaluate((e) => {
      const style = getComputedStyle(e);
      return {
        size: parseFloat(style.fontSize),
        cut: e.scrollHeight > e.clientHeight + 2 && style.overflow !== "visible",
      };
    });
    expect(shape.size).toBeGreaterThanOrEqual(13);
    expect(shape.cut).toBe(false);
    const box = await starBox(page, title);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(1280);
  }
});

test("shows the whole title of a hovered or focused star, however wide its letters", async ({ page }) => {
  const title = "TRAIN FOR THE PARIS MARATHON AND FINISH IN UNDER FOUR HOURS";
  await open(page, [goal("a", title, 640, 300), goal("b", "Neighbour", 640, 390)]);
  await closeNotebook(page);
  const cut = () => page.getByText(title, { exact: true }).filter({ visible: true })
    .evaluate((e) => e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflow !== "visible");
  await star(page, title).hover();
  await expect.poll(cut).toBe(false);
  await page.mouse.move(5, 795);
  await button(page, "Read only").focus();
  await page.keyboard.press("Tab");
  await expect(star(page, title)).toBeFocused();
  await expect.poll(cut).toBe(false);
});
