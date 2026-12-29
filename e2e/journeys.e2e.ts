import { expect, test, type Page } from "@playwright/test";
import { expectNoOverlap } from "./helpers";

const KEY = "constellation:sky";
const named = (page: Page, title: string) =>
  page.getByRole("button", { name: new RegExp(`^${title}, (done|to do|\\d+ of \\d+)`) });
const action = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const field = (page: Page) => page.getByRole("textbox").first();

async function sub(page: Page, parent: string, title: string) {
  await page.keyboard.press("Escape");
  await named(page, parent).click();
  const input = page.getByRole("textbox", { name: "New sub-goal", exact: true });
  await input.fill(title);
  await input.press("Enter");
  await expect(named(page, title)).toBeVisible();
  await expect(input).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(named(page, parent)).toBeFocused();
}

async function tick(page: Page, title: string) {
  await page.keyboard.press("Escape");
  await named(page, title).click();
  await page.getByRole("checkbox", { name: "Done", exact: true }).check();
  await page.keyboard.press("Escape");
}

async function link(page: Page, parent: string, child: string) {
  await page.keyboard.press("Escape");
  await named(page, parent).click();
  await action(page, "Link an existing goal").click();
  await named(page, child).click();
}

test("from the very first launch to a shared goal, a deletion and a reload", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-06-04T00:30:00+02:00"));
  await page.goto("/");
  await action(page, "Create my first goal").click();
  await field(page).fill("Cross the Alps");
  await page.locator('input[type="date"]').fill("2027-06-08");
  await action(page, "Create").click();
  await expect(named(page, "Cross the Alps"))
    .toHaveAccessibleName("Cross the Alps, to do, due in 4 days");
  await expect(page.getByText("4 days", { exact: true })).toBeVisible();

  await sub(page, "Cross the Alps", "Training");
  await sub(page, "Cross the Alps", "Gear");
  await sub(page, "Training", "Long runs");
  await sub(page, "Gear", "Shoes");
  await link(page, "Gear", "Long runs");
  await tick(page, "Long runs");
  await expect(named(page, "Cross the Alps")).toHaveAccessibleName(/^Cross the Alps, to do, 1 of 2, /);
  await expect(named(page, "Training")).toHaveAccessibleName("Training, done, 1 of 1");

  await link(page, "Long runs", "Cross the Alps");
  await expect(page.getByRole("alert")).toContainText(
    /“Cross the Alps” already depends on “Long runs”/);
  await page.keyboard.press("Escape");

  await named(page, "Gear").click();
  await action(page, "Delete").click();
  const dialog = page.getByRole("dialog").filter({ hasText: "will be kept" }).last();
  await dialog.getByRole("button", { name: /^Delete/ }).click();
  await expect(named(page, "Shoes")).toHaveAccessibleName("Shoes, to do");

  await expect(named(page, "Cross the Alps"))
    .toHaveAccessibleName("Cross the Alps, to do, 1 of 1, due in 4 days");
  await tick(page, "Cross the Alps");

  await page.reload();
  await expect(named(page, "Cross the Alps")).toHaveAccessibleName("Cross the Alps, done, 1 of 1");
  await expect(named(page, "Cross the Alps")).not.toHaveAccessibleName(/due/);
  await expect(named(page, "Long runs")).toHaveAccessibleName("Long runs, done");
  await expect(named(page, "Gear")).toHaveCount(0);
});

test("a too long title never becomes a star", async ({ page }) => {
  await page.goto("/");
  await action(page, "New goal").click();
  await field(page).fill("w".repeat(61));
  if ((await field(page).inputValue()).length > 60) {
    await field(page).press("Enter");
    await expect(page.getByRole("alert")).toContainText("A title cannot be longer than 60 characters.");
    await expect(named(page, "w{61}")).toHaveCount(0);
  }
});

test("a loaded sky with long titles stays apart once tidied", async ({ page }) => {
  const goals = Array.from({ length: 28 }, (_, i) => ({
    id: `n${i}`,
    title: `${i} get through the whole season without ever letting go of anything`.slice(0, 60).trim(),
    due: i % 9 === 0 ? "2020-01-01" : null,
    done: false,
    parentIds: i === 0 ? [] : [...new Set([`n${Math.floor((i - 1) / 2)}`, ...(i > 22 ? [`n${i % 7}`] : [])])],
    x: 640,
    y: 370,
  }));
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ version: 1, goals })]);
  await page.goto("/");
  await action(page, "Menu").click();
  await action(page, "Tidy the sky").click();
  await expectNoOverlap(page, goals.map((g) => g.title));
});

test("keyboard only, without motion, over unreadable data", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript((k) => {
    if (!sessionStorage.getItem("once")) {
      sessionStorage.setItem("once", "1");
      localStorage.setItem(k, "{oops");
    }
  }, KEY);
  await page.goto("/");
  await expect(page.getByText("Your saved goals cannot be read.")).toBeVisible();
  const reach = async (name: RegExp) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      const text = await page.evaluate(() => document.activeElement?.textContent ?? "");
      if (name.test(text.trim())) return page.keyboard.press("Enter");
    }
    throw new Error(`not reachable: ${name}`);
  };
  await reach(/^Start from an empty sky$/);
  await expect(page.getByText("The current data will be permanently replaced.")).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBe("{oops");
  await reach(/^Start from an empty sky$/);
  await expect(page.getByText("Your sky is still empty.")).toBeVisible();
  await reach(/^Create my first goal$/);
  await page.keyboard.type("Start again");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "New sub-goal" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(named(page, "Start again")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: /^Goal/ })).toBeVisible();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    if (await page.getByRole("checkbox", { name: "Done", exact: true }).evaluate((e) => e === document.activeElement)) break;
  }
  await page.keyboard.press("Space");
  await expect(named(page, "Start again")).toHaveAccessibleName("Start again, done");
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("a check climbs three levels, a parent stays unchecked, and both survive a reload", async ({ page }) => {
  const at = (id: string, title: string, x: number, y: number, parentIds: string[], done = false) =>
    ({ id, title, x, y, parentIds, done, due: null });
  const goals = [
    at("o", "Orchestra", 300, 100, []),
    at("v", "Violin", 300, 280, ["o"]),
    at("g", "Scales", 300, 460, ["v"]),
    at("r", "Recital", 900, 280, []),
    at("m", "Piece", 900, 460, ["r"]),
    at("a", "Bow", 620, 620, ["g", "r"]),
  ];
  await page.addInitScript(([k, v]) => {
    if (!sessionStorage.getItem("once")) {
      sessionStorage.setItem("once", "1");
      localStorage.setItem(k!, v!);
    }
  }, [KEY, JSON.stringify({ version: 1, goals })]);
  await page.goto("/");

  await tick(page, "Bow");
  await expect(named(page, "Orchestra")).toHaveAccessibleName("Orchestra, done, 1 of 1");
  await expect(named(page, "Recital")).toHaveAccessibleName("Recital, to do, 1 of 2");

  await named(page, "Violin").click();
  await page.getByRole("checkbox", { name: "Done", exact: true }).uncheck();
  await page.reload();
  await expect(named(page, "Violin")).toHaveAccessibleName("Violin, to do, 1 of 1");
  await expect(named(page, "Orchestra")).toHaveAccessibleName("Orchestra, done, 0 of 1");
  await expect(named(page, "Scales")).toHaveAccessibleName("Scales, done, 1 of 1");
});
