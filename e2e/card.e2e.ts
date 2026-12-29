import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import {
  alert, button, card, childField, clickFocuses, doneBox, doneOnField, dueField, goal, KEY, open, select, star, titleField, type StoredGoal,
} from "./helpers";

const check = (page: Page, title: string) => page.getByRole("checkbox", { name: title, exact: true });
const opener = (page: Page, title: string) => button(page, `Open “${title}”`);
const remover = (page: Page, title: string) => button(page, `Remove the link with “${title}”`);
const question = (page: Page) => page.getByRole("dialog");
const answer = (page: Page, name: string | RegExp) => question(page).getByRole("button", { name, exact: true });
const destroy = /^Delete the goal$/;
const linker = (page: Page) => button(page, "Link an existing goal");

const stored = (page: Page) =>
  page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!) as { goals: StoredGoal[] }).goals, KEY);

async function writeFromOtherTab(context: BrowserContext, goals: StoredGoal[]) {
  const other = await context.newPage();
  await other.goto("/");
  await other.evaluate(([key, value]) => localStorage.setItem(key!, value!), [KEY, JSON.stringify({ version: 1, goals })]);
  await other.close();
}

/** The open star is marked and in sight, beside the card. */
async function expectBeside(page: Page, title: string) {
  await expect(star(page, title)).toHaveAttribute("aria-expanded", "true");
  await expect(star(page, title)).toBeInViewport({ ratio: 1 });
  const c = (await card(page, title).boundingBox())!;
  const s = (await star(page, title).boundingBox())!;
  expect(s.x + s.width).toBeLessThanOrEqual(c.x);
}

const health = () => [
  goal("s", "Health", 250, 160),
  goal("m", "Run a half marathon", 850, 400, { parentIds: ["s"] }),
  goal("y", "Yoga", 450, 560, { parentIds: ["s"], done: true }),
];

test.describe("adding", () => {
  test("adds sub-goals with Enter and with Add, keeping the card open and the field ready", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200)]);
    await select(page, "Health");
    await expect(page.getByRole("heading", { name: /^Sub-goals/ })).toBeVisible();
    await childField(page).fill("  Run a half marathon  ");
    await childField(page).press("Enter");
    await expect(star(page, "Run a half marathon")).toHaveAccessibleName("Run a half marathon, to do");
    await expect(check(page, "Run a half marathon")).not.toBeChecked();
    await expect(opener(page, "Run a half marathon")).toHaveText("Run a half marathon");
    await expect(remover(page, "Run a half marathon")).toHaveAttribute("title", "Remove the link");
    await expect(card(page, "Health")).toBeVisible();
    await expect(childField(page)).toHaveValue("");
    await expect(childField(page)).toBeFocused();

    await childField(page).fill("Sleep eight hours");
    await button(page, "Add").click();
    await expect(check(page, "Sleep eight hours")).toBeVisible();
    await expect(childField(page)).toHaveValue("");
    await expect(childField(page)).toBeFocused();
    await expect(star(page, "Health")).toHaveAccessibleName("Health, to do, 0 of 2");
    expect((await stored(page)).slice(1).map((g) => [g.title, g.due, g.parentIds])).toEqual([
      ["Run a half marathon", null, ["s"]],
      ["Sleep eight hours", null, ["s"]],
    ]);
  });

  test("offers no other way to create a sub-goal, and orders the card as specified", async ({ page }) => {
    await open(page, [
      goal("v", "Live better", 300, 100),
      goal("s", "Health", 300, 300, { parentIds: ["v"] }),
      goal("y", "Yoga", 300, 500, { parentIds: ["s"] }),
    ]);
    await select(page, "Health");
    await expect(childField(page)).toBeVisible();
    await expect(button(page, "Add a sub-goal")).toHaveCount(0);
    const tops: number[] = [];
    for (const part of [
      titleField(page), doneBox(page),
      page.getByRole("heading", { name: /^Parent goals/ }), page.getByRole("heading", { name: /^Sub-goals/ }),
      childField(page), linker(page), button(page, "Delete"),
    ]) tops.push((await part.boundingBox())!.y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    await expect(check(page, "Live better")).toHaveCount(0);
    await expect(opener(page, "Live better")).toBeVisible();
  });

  test("keeps the title form and the sub-goal form apart", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200)]);
    await select(page, "Health");
    await titleField(page).fill("Iron health");
    await childField(page).fill("Swim");
    await childField(page).press("Enter");
    await expect(check(page, "Swim")).toBeVisible();
    await expect(star(page, "Iron health")).toHaveAccessibleName("Iron health, to do, 0 of 1");

    await childField(page).fill("Not added yet");
    await titleField(page).press("Enter");
    await expect(page.getByRole("region", { name: /^Goal/ })).toHaveCount(0);
    await expect(star(page, "Iron health")).toHaveAccessibleName("Iron health, to do, 0 of 2");
    await expect(star(page, "Not added yet")).toBeVisible();
  });

  for (const [what, typed, message] of [
    ["a blank", "    ", "Give your goal a title."],
    ["a too long", "Walk ".repeat(13).trim(), "A title cannot be longer than 60 characters."],
  ] as const) {
    test(`refuses ${what} sub-goal title, keeping what was typed`, async ({ page }) => {
      await open(page, [goal("s", "Health", 300, 200)]);
      await select(page, "Health");
      for (const submit of [() => childField(page).press("Enter"), () => button(page, "Add").click()]) {
        await childField(page).fill(typed);
        await submit();
        await expect(alert(page, message)).toBeVisible();
        await expect(childField(page)).toHaveValue(typed);
        await expect(card(page, "Health")).toBeVisible();
      }
      // Under its field, not under the title of the goal.
      const at = async (l: ReturnType<typeof alert>) => (await l.boundingBox())!.y;
      expect(await at(alert(page, message))).toBeGreaterThan(await at(childField(page)));
      expect(await at(alert(page, message))).toBeLessThan(await at(linker(page)));
      expect(await stored(page)).toHaveLength(1);

      await childField(page).fill("x".repeat(60));
      await childField(page).press("Enter");
      await expect(check(page, "x".repeat(60))).toBeVisible();
      await expect(page.getByRole("alert")).toHaveCount(0);
    });
  }
});

test.describe("checking", () => {
  test("lights and turns off a sub-goal from the card of its parent", async ({ page, browserName }) => {
    await open(page, health());
    await select(page, "Health");
    await expect(check(page, "Yoga")).toBeChecked();
    await check(page, "Run a half marathon").check();
    await expect(star(page, "Run a half marathon")).toHaveAccessibleName("Run a half marathon, done");
    await expect(star(page, "Health")).toHaveAccessibleName("Health, done, 2 of 2");
    await expect(card(page, "Health")).toBeVisible();
    if (clickFocuses(browserName)) await expect(check(page, "Run a half marathon")).toBeFocused();
    // The last one that was missing checks the open goal, and its box shows it.
    await expect(doneBox(page)).toBeChecked();

    await check(page, "Yoga").uncheck();
    await expect(star(page, "Yoga")).toHaveAccessibleName("Yoga, to do");
    await expect(star(page, "Health")).toHaveAccessibleName("Health, done, 1 of 2");
    await expect(card(page, "Health").getByText("1 of 2", { exact: true })).toBeVisible();
    await expect(doneBox(page)).toBeChecked();
    if (clickFocuses(browserName)) await expect(check(page, "Yoga")).toBeFocused();
  });
});

test.describe("opening", () => {
  test("opens a sub-goal beside its own star, goes back up through the parents, and closes on it", async ({ page }) => {
    await open(page, health());
    await select(page, "Health");
    await childField(page).fill("Walk");
    await opener(page, "Run a half marathon").click();
    await expect(card(page, "Run a half marathon")).toBeVisible();
    await expect(card(page, "Health")).toHaveCount(0);
    await expect(titleField(page)).toHaveValue("Run a half marathon");
    await expect(titleField(page)).toBeFocused();
    await expectBeside(page, "Run a half marathon");
    await expect(childField(page)).toHaveValue("");
    await expect(check(page, "Health")).toHaveCount(0);

    await opener(page, "Health").click();
    await expect(card(page, "Health")).toBeVisible();
    await expect(titleField(page)).toBeFocused();
    await expectBeside(page, "Health");
    await expect(childField(page)).toHaveValue("");

    await opener(page, "Yoga").click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: /^Goal/ })).toHaveCount(0);
    await expect(star(page, "Yoga")).toBeFocused();
    expect((await stored(page)).find((g) => g.title === "Walk")!.parentIds).toEqual(["s"]);
    expect(await stored(page)).toHaveLength(4);
  });

  test("scrolls the sky to a sub-goal whose star is out of the window", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 500 });
    await open(page, [goal("a", "Close by", 200, 150), goal("b", "Far away", 1180, 660, { parentIds: ["a"] })]);
    await select(page, "Close by");
    await expect(star(page, "Far away")).not.toBeInViewport();
    await opener(page, "Far away").click();
    await expect(star(page, "Far away")).toBeInViewport({ ratio: 1 });
    await expect(titleField(page)).toBeInViewport({ ratio: 1 });
    await expectBeside(page, "Far away");
  });

  test("saves a changed title and due date before showing the other card", async ({ page }) => {
    await open(page, health());
    await select(page, "Health");
    await titleField(page).fill("Olympic shape");
    await opener(page, "Yoga").click();
    await expect(card(page, "Yoga")).toBeVisible();
    await expect(star(page, "Olympic shape")).toBeVisible();

    await dueField(page).fill("2027-01-22");
    await opener(page, "Olympic shape").click();
    await expect(card(page, "Olympic shape")).toBeVisible();
    await expect(star(page, "Yoga")).toHaveAccessibleName("Yoga, done");
    expect((await stored(page)).find((g) => g.id === "y")!.due).toBe("2027-01-22");
  });

  for (const [what, typed, message] of [
    ["an empty", "", "Give your goal a title."],
    ["a too long", "Health ".repeat(12).trim(), "A title cannot be longer than 60 characters."],
  ] as const) {
    test(`stays on the card when a changed title is ${what}, from either list`, async ({ page }) => {
      await open(page, [goal("v", "Live better", 250, 100), ...health().map((g) =>
        g.id === "s" ? { ...g, parentIds: ["v"] } : g)]);
      await select(page, "Health");
      await titleField(page).fill(typed);
      for (const name of ["Yoga", "Live better"]) {
        await opener(page, name).click();
        await expect(alert(page, message)).toBeVisible();
        await expect(card(page, "Health")).toBeVisible();
        await expect(titleField(page)).toHaveValue(typed);
      }
      await expect(star(page, "Health")).toBeVisible();
    });
  }

  test("stays on the card when the date is only partly typed", async ({ page }) => {
    await open(page, health());
    await select(page, "Health");
    await dueField(page).focus();
    await page.keyboard.type("12");
    expect(await dueField(page).evaluate((e) => (e as HTMLInputElement).validity.badInput)).toBe(true);
    await opener(page, "Yoga").click();
    await expect(alert(page, "This date does not exist.")).toBeVisible();
    await expect(card(page, "Health")).toBeVisible();
  });
});

test.describe("removing", () => {
  const family = () => [
    goal("s", "Health", 250, 160),
    goal("w", "Work", 650, 120),
    goal("v", "Trip", 1000, 160),
    goal("m", "Run a half marathon", 400, 380, { parentIds: ["s", "w", "v"], done: true }),
    goal("f", "Intervals", 400, 560, { parentIds: ["m"] }),
    goal("y", "Yoga", 150, 420, { parentIds: ["s"] }),
    goal("t", "Herbal tea", 850, 420, { parentIds: ["w", "y"] }),
  ];

  test("asks first, naming the sub-goal, its other parents and what is kept", async ({ page }) => {
    await open(page, family());
    await select(page, "Health");
    const before = await stored(page);
    await remover(page, "Run a half marathon").click();
    await expect(question(page)).toContainText(
      /Remove “Run a half marathon” from “Health”\? You can also delete this goal\./);
    await expect(question(page)).toContainText("Its sub-goals will be kept.");
    await expect(question(page)).toContainText(/It also serves “Work” and “Trip”\./);
    expect(await question(page).evaluate((e) => e.matches(":modal"))).toBe(true);
    await expect(question(page).getByRole("button")).toHaveCount(3);
    await expect(answer(page, "Remove the link")).not.toHaveClass(/\bdanger\b/);
    await expect(answer(page, destroy)).toHaveClass(/\bdanger\b/);
    expect(await stored(page)).toEqual(before);
  });

  test("says nothing about sub-goals or other parents when there are none", async ({ page }) => {
    await open(page, [goal("s", "Health", 250, 160), goal("y", "Yoga", 450, 420, { parentIds: ["s"] })]);
    await select(page, "Health");
    await remover(page, "Yoga").click();
    await expect(question(page)).toContainText(/Remove “Yoga” from “Health”\?/);
    await expect(question(page)).not.toContainText("sub-goals");
    await expect(question(page)).not.toContainText("It also serves");
  });

  test("names the only other parent", async ({ page }) => {
    await open(page, family());
    await select(page, "Yoga");
    await remover(page, "Herbal tea").click();
    await expect(question(page)).toContainText(/It also serves “Work”\./);
    await expect(question(page)).not.toContainText("sub-goals");
  });

  for (const [way, cancel] of [
    ["Cancel", (page: Page) => answer(page, "Cancel").click()],
    ["Escape", (page: Page) => page.keyboard.press("Escape")],
  ] as const) {
    test(`changes nothing when cancelled with ${way}, and returns to the row`, async ({ page }) => {
      await open(page, family());
      await select(page, "Health");
      const before = await stored(page);
      await remover(page, "Yoga").click();
      await cancel(page);
      await expect(question(page)).toHaveCount(0);
      await expect(card(page, "Health")).toBeVisible();
      await expect(remover(page, "Yoga")).toBeFocused();
      expect(await stored(page)).toEqual(before);
    });
  }

  test("removes only the link, keeping the sub-goal and its state, without checking the parent", async ({ page }) => {
    await open(page, health().map((g) => (g.id === "m" ? { ...g, done: false } : g)));
    await select(page, "Health");
    // The only unfinished one leaves: what remains is all done.
    await remover(page, "Run a half marathon").click();
    await answer(page, "Remove the link").click();
    await expect(question(page)).toHaveCount(0);
    await expect(check(page, "Run a half marathon")).toHaveCount(0);
    await expect(card(page, "Health")).toBeVisible();
    await expect(linker(page)).toBeFocused();
    await expect(doneBox(page)).not.toBeChecked();
    await expect(star(page, "Health")).toHaveAccessibleName("Health, to do, 1 of 1");
    await expect(star(page, "Run a half marathon")).toHaveAccessibleName("Run a half marathon, to do");
  });

  test("deletes the sub-goal with all its links, keeping its own sub-goals", async ({ page }) => {
    await open(page, family());
    await select(page, "Health");
    await remover(page, "Run a half marathon").click();
    await answer(page, destroy).click();
    await expect(question(page)).toHaveCount(0);
    await expect(star(page, "Run a half marathon")).toHaveCount(0);
    await expect(check(page, "Run a half marathon")).toHaveCount(0);
    await expect(card(page, "Health")).toBeVisible();
    await expect(linker(page)).toBeFocused();
    await expect(doneBox(page)).not.toBeChecked();
    await expect(star(page, "Work")).toHaveAccessibleName("Work, to do, 0 of 1");
    await expect(star(page, "Trip")).toHaveAccessibleName("Trip, to do");
    await expect(star(page, "Intervals")).toHaveAccessibleName("Intervals, to do");
    expect((await stored(page)).find((g) => g.id === "f")!.parentIds).toEqual([]);
  });

  test("removes a parent from the card of its sub-goal without asking", async ({ page }) => {
    await open(page, family());
    await select(page, "Run a half marathon");
    await expect(check(page, "Work")).toHaveCount(0);
    await expect(opener(page, "Work")).toBeVisible();
    await remover(page, "Work").click();
    await expect(opener(page, "Work")).toHaveCount(0);
    await expect(question(page)).toHaveCount(0);
    expect((await stored(page)).find((g) => g.id === "m")!.parentIds).toEqual(["s", "v"]);
  });

  for (const [what, change] of [
    ["the sub-goal", (goals: StoredGoal[]) => goals.filter((g) => g.id !== "y")],
    ["the link", (goals: StoredGoal[]) => goals.map((g) => (g.id === "y" ? { ...g, parentIds: [] } : g))],
  ] as const) {
    test(`closes the question when another tab removes ${what}`, async ({ page, context }) => {
      const goals = family().filter((g) => g.id !== "t");
      await open(page, goals);
      await select(page, "Health");
      await remover(page, "Yoga").click();
      await expect(question(page)).toBeVisible();
      await writeFromOtherTab(context, change(goals));
      await expect(question(page)).toHaveCount(0);
      await expect(check(page, "Yoga")).toHaveCount(0);
      await expect(card(page, "Health")).toBeVisible();
    });
  }
});

test.describe("done date", () => {
  const line = (page: Page) => page.locator(".done-line");
  const refusal = (title: string) =>
    `“${title}” has a completion date in the future (14 March 2027). Change or remove this date to check it.`;

  async function setDoneOn(page: Page, day: string) {
    await doneOnField(page).fill(day);
    await doneOnField(page).blur();
  }

  test("is empty once checked, then can be set, changed and removed without unchecking", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200)]);
    await select(page, "Health");
    await doneBox(page).check();
    await expect(line(page)).toHaveText("Done");
    await expect(doneOnField(page)).toHaveValue("");
    expect((await stored(page))[0]).toMatchObject({ done: true, markedOn: "2027-01-10" }); // noted, not shown
    await setDoneOn(page, "2027-01-03");
    await expect(line(page)).toHaveText("Done on 3 Jan 2027");
    await page.reload();
    await select(page, "Health");
    await expect(line(page)).toHaveText("Done on 3 Jan 2027");
    await setDoneOn(page, "2027-01-01");
    await expect(line(page)).toHaveText("Done on 1 Jan 2027");
    await setDoneOn(page, "");
    await expect(line(page)).toHaveText("Done");
    await expect(doneBox(page)).toBeChecked();
    await page.reload();
    await select(page, "Health");
    await expect(line(page)).toHaveText("Done");
    expect((await stored(page))[0]).toMatchObject({ markedOn: "2027-01-10" });
  });

  test("does not check a goal when past, and goes away with the check", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200)]);
    await select(page, "Health");
    await setDoneOn(page, "2027-01-03");
    await expect(doneBox(page)).not.toBeChecked();
    await expect(line(page)).toHaveText("Done");
    await doneBox(page).check();
    await expect(line(page)).toHaveText("Done on 3 Jan 2027");
    await doneBox(page).uncheck();
    await expect(doneOnField(page)).toHaveValue("");
  });

  test("checks the goal at once when today, even if Done is what takes the focus away", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200), goal("y", "Yoga", 600, 300)]);
    await select(page, "Health");
    await setDoneOn(page, "2027-01-10");
    await expect(line(page)).toHaveText("Done on 10 Jan 2027");
    await expect(doneBox(page)).toBeChecked();
    await select(page, "Yoga");
    await doneOnField(page).fill("2027-01-10");
    await doneBox(page).click();
    await expect(line(page)).toHaveText("Done on 10 Jan 2027");
    await expect(doneBox(page)).toBeChecked();
  });

  test("plans the check when future, and checks the goal once the day has come", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200)]);
    await select(page, "Health");
    await doneOnField(page).fill("2027-03-14");
    await doneOnField(page).press("Enter");
    await expect(card(page, "Health")).toHaveCount(0);
    await expect(star(page, "Health")).toHaveAccessibleName("Health, to do");
    await select(page, "Health");
    await expect(card(page, "Health")).toContainText("Will be checked on 14 March 2027.");
    await page.clock.setFixedTime(new Date("2027-03-20T12:00:00+01:00"));
    await page.reload();
    await select(page, "Health");
    await expect(line(page)).toHaveText("Done on 14 Mar 2027");
    await expect(doneBox(page)).toBeChecked();
  });

  test("says why a planned goal cannot be checked: in its card, a list or the notebook", async ({ page }) => {
    await open(page, [
      goal("s", "Health", 300, 150, { synced: true }),
      goal("y", "Yoga", 300, 400, { parentIds: ["s"], checkOn: "2027-03-14" }),
    ]);
    const notebook = page.getByRole("region", { name: "Notebook" });
    await notebook.getByRole("checkbox", { name: "Yoga" }).click();
    await expect(notebook.getByRole("alert")).toHaveText(refusal("Yoga"));
    await expect(notebook.getByRole("checkbox", { name: "Yoga" })).not.toBeChecked();

    await select(page, "Health");
    await check(page, "Yoga").click();
    await expect(page.getByRole("alert")).toHaveText(refusal("Yoga"));
    await expect(check(page, "Yoga")).not.toBeChecked();
    await doneBox(page).click();
    await expect(page.getByRole("alert")).toHaveText(refusal("Yoga"));
    await expect(doneBox(page)).not.toBeChecked();

    await select(page, "Yoga");
    await doneBox(page).click();
    await expect(page.getByRole("alert")).toHaveText(refusal("Yoga"));
    await setDoneOn(page, "");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await doneBox(page).check();
    await expect(line(page)).toHaveText("Done");
  });

  test("names the sub-goal in the way when today would check a planned synced goal", async ({ page }) => {
    await open(page, [
      goal("s", "Health", 300, 150, { synced: true, checkOn: "2027-02-01" }),
      goal("y", "Yoga", 300, 400, { parentIds: ["s"], checkOn: "2027-03-14" }),
    ]);
    await select(page, "Health");
    await setDoneOn(page, "2027-01-10");
    await expect(page.getByRole("alert")).toHaveText(refusal("Yoga"));
    await expect(doneBox(page)).not.toBeChecked();
  });

  test("moves a done goal to a future day, which can be taken back", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200, { done: true, doneOn: "2027-01-03" })]);
    await select(page, "Health");
    await setDoneOn(page, "2028-01-03");
    await expect(doneBox(page)).not.toBeChecked();
    await expect(card(page, "Health")).toContainText("Will be checked on 3 January 2028.");
    await expect(page.getByRole("status")).toHaveText("1 goal unchecked.");
    await button(page, "Undo").click();
    await expect(line(page)).toHaveText("Done on 3 Jan 2027");
    await expect(doneOnField(page)).toHaveValue("2027-01-03");
  });

  test("keeps a date partly typed, and gives it up with Escape", async ({ page }) => {
    await open(page, [goal("s", "Health", 300, 200, { done: true, doneOn: "2027-01-03" })]);
    await select(page, "Health");
    await doneOnField(page).focus();
    await page.keyboard.press("Backspace");
    await button(page, "Close").click();
    await expect(alert(page, "This date does not exist.")).toBeVisible();
    await expect(doneOnField(page)).toHaveAccessibleDescription("This date does not exist.");
    await doneOnField(page).focus();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(doneOnField(page)).toHaveValue("2027-01-03");
    await page.keyboard.press("Escape");
    await expect(card(page, "Health")).toHaveCount(0);
  });
});

test.describe("fifteen sub-goals", () => {
  const titles = Array.from({ length: 15 }, (_, i) => `Chapter ${i + 1} of the manuscript`);
  const book = () => [
    goal("r", "Novel", 640, 100),
    ...titles.map((title, i) =>
      goal(`c${i}`, title, 100 + (i % 5) * 260, 300 + Math.floor(i / 5) * 150, { parentIds: ["r"] })),
  ];

  test("shows what is added and keeps the field at hand", async ({ page }) => {
    await open(page, book());
    await select(page, "Novel");
    for (const title of ["Epilogue", "Acknowledgements"]) {
      await childField(page).fill(title);
      await childField(page).press("Enter");
      await expect(check(page, title)).toBeInViewport({ ratio: 0.9 });
      await expect(childField(page)).toBeFocused();
      await expect(childField(page)).toBeInViewport({ ratio: 1 });
    }
    // Everything else is reached by scrolling the panel, never sideways.
    await button(page, "Delete").scrollIntoViewIfNeeded();
    await expect(button(page, "Delete")).toBeInViewport({ ratio: 1 });
    expect(await page.locator(".panel").evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  });

  test("shows why an addition is refused, under the list", async ({ page }) => {
    await open(page, book());
    await select(page, "Novel");
    await childField(page).press("Enter");
    await expect(alert(page, "Give your goal a title.")).toBeInViewport({ ratio: 1 });
    await expect(check(page, titles[14]!)).toBeInViewport({ ratio: 0.9 });
  });

  test("shows why another card did not open, even in a short window", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 300 });
    await open(page, book());
    await select(page, "Novel");
    await titleField(page).fill("");
    await opener(page, titles[0]!).click();
    await expect(alert(page, "Give your goal a title.")).toBeInViewport({ ratio: 1 });
  });
});

test("gives the focus back to Remove in a browser that does not focus clicked buttons", async ({ page }) => {
  await open(page, health());
  await select(page, "Health");
  // What Safari does: the click arrives without the focus.
  await remover(page, "Yoga").evaluate((element: HTMLElement) => {
    (document.activeElement as HTMLElement).blur();
    element.click();
  });
  await answer(page, "Cancel").click();
  await expect(remover(page, "Yoga")).toBeFocused();
});

test("folds the sub-goals, and unfolds them when what is typed there is refused", async ({ page }) => {
  await open(page, [goal("p", "Trip", 400, 120), goal("c", "Tickets", 400, 300, { parentIds: ["p"] })]);
  await select(page, "Trip");
  const child = card(page, "Trip").getByRole("checkbox", { name: "Tickets" });
  const type = page.getByRole("radio", { name: "Free", exact: true });
  await expect(type).toBeVisible();
  await childField(page).fill("x".repeat(61));
  await page.getByText("Sub-goals (1)").click();
  await expect(child).toBeHidden();
  await expect(type).toBeHidden();
  await button(page, "Close").click();
  await expect(alert(page, /60 characters/)).toBeVisible();
  await expect(child).toBeVisible();
});
