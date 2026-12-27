import { expect, test, type Page } from "@playwright/test";
import { clickFocuses } from "./helpers";

const KEY = "constellation:sky";
const named = (page: Page, title: string) =>
  page.getByRole("button", { name: new RegExp(`^${title}, (done|to do|\\d+ of \\d+)`) });
const action = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const box = (page: Page, name: string) => page.getByRole("checkbox", { name, exact: true });
const goTo = (page: Page, title: string) => action(page, `Open “${title}”`);
const cut = (page: Page, title: string) => action(page, `Remove the link with “${title}”`);
const shown = (page: Page, title: string) => page.getByRole("region", { name: `Goal “${title}”`, exact: true });
const newSub = (page: Page) => page.getByRole("textbox", { name: "New sub-goal", exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
const goals = (page: Page) =>
  page.evaluate(
    (k) => (JSON.parse(localStorage.getItem(k)!) as { goals: { title: string; parentIds: string[] }[] }).goals, KEY);

const at = (id: string, title: string, x: number, y: number, parentIds: string[] = [], done = false) =>
  ({ id, title, x, y, parentIds, done, due: null });

async function load(page: Page, sky: ReturnType<typeof at>[]) {
  await page.addInitScript(([k, v]) => {
    if (!sessionStorage.getItem("once")) {
      sessionStorage.setItem("once", "1");
      localStorage.setItem(k!, v!);
    }
  }, [KEY, JSON.stringify({ version: 1, goals: sky })]);
  await page.goto("/");
}

test("adds a whole series, survives refusals, and finds it again after a reload", async ({ page }) => {
  await page.goto("/");
  await action(page, "Create my first goal").click();
  await page.getByRole("textbox").first().fill("Summer garden");
  await action(page, "Create").click();
  await named(page, "Summer garden").click();

  const series = ["Tomatoes", "Courgettes", "Basil", "Radishes", "Strawberries", "Mint"];
  for (const [i, title] of series.entries()) {
    await newSub(page).fill(title);
    if (i % 2) await action(page, "Add").click();
    else await newSub(page).press("Enter");
    await expect(box(page, title)).toBeVisible();
    await expect(newSub(page)).toHaveValue("");
    await expect(newSub(page)).toBeFocused();
  }
  await newSub(page).press("Enter");
  await expect(page.getByRole("alert")).toContainText("Give your goal a title.");
  const long = "Water every evening during the heatwave, with no exception at all";
  await newSub(page).fill(long);
  await newSub(page).press("Enter");
  await expect(page.getByRole("alert")).toContainText("A title cannot be longer than 60 characters.");
  await expect(newSub(page)).toHaveValue(long);
  await expect(shown(page, "Summer garden")).toBeVisible();

  await page.reload();
  await expect(named(page, "Summer garden")).toHaveAccessibleName("Summer garden, to do, 0 of 6");
  expect((await goals(page)).map((g) => g.title)).toEqual(["Summer garden", ...series]);
});

test("a check made from a card climbs to the grandparent", async ({ page, browserName }) => {
  await load(page, [
    at("o", "Degree", 250, 100),
    at("m", "Thesis", 600, 300, ["o"]),
    at("s", "Internship", 250, 500, ["o"], true),
    at("p", "Plan", 900, 150, ["m"], true),
    at("r", "Writing", 900, 450, ["m"]),
  ]);
  await named(page, "Thesis").click();
  await box(page, "Writing").check();
  await expect(box(page, "Done")).toBeChecked();
  if (clickFocuses(browserName)) await expect(box(page, "Writing")).toBeFocused();
  await expect(shown(page, "Thesis")).toBeVisible();
  await expect(named(page, "Degree")).toHaveAccessibleName("Degree, done, 2 of 2");

  await goTo(page, "Degree").click();
  await box(page, "Thesis").uncheck();
  await expect(box(page, "Done")).toBeChecked();
  await expect(named(page, "Degree")).toHaveAccessibleName("Degree, done, 1 of 2");
  await expect(named(page, "Writing")).toHaveAccessibleName("Writing, done");
  await box(page, "Thesis").check();
  await expect(named(page, "Degree")).toHaveAccessibleName("Degree, done, 2 of 2");
});

test("walks two levels down and back up, keeping what was changed on the way", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-01T09:00:00+01:00"));
  await load(page, [
    at("a", "Renovation", 200, 120),
    at("b", "Bathroom", 950, 180, ["a"]),
    at("c", "Tiles", 500, 560, ["b"]),
  ]);
  await named(page, "Renovation").click();
  await goTo(page, "Bathroom").click();
  await goTo(page, "Tiles").click();
  await expect(shown(page, "Tiles")).toBeVisible();
  await page.locator('input[name="due"]').fill("2027-03-05");
  await newSub(page).fill("Forgotten grouting");
  await goTo(page, "Bathroom").click();
  await expect(shown(page, "Bathroom")).toBeVisible();
  await expect(page.getByRole("textbox").first()).toBeFocused();
  await expect(named(page, "Tiles")).toHaveAccessibleName("Tiles, to do, 0 of 1, due in 4 days");
  await expect(named(page, "Forgotten grouting")).toHaveCount(1);

  await page.getByRole("textbox").first().fill("   ");
  await goTo(page, "Renovation").click();
  await expect(page.getByRole("alert")).toContainText("Give your goal a title.");
  await expect(shown(page, "Bathroom")).toBeVisible();
  await page.getByRole("textbox").first().fill("Shower room");
  await goTo(page, "Renovation").click();
  await expect(shown(page, "Renovation")).toBeVisible();
  await expect(goTo(page, "Shower room")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(named(page, "Renovation")).toBeFocused();
});

test("a shared sub-goal is taken from one parent, then deleted everywhere", async ({ page }) => {
  await load(page, [
    at("j", "Japan", 200, 150),
    at("c", "Cooking", 600, 120),
    at("l", "Languages", 1000, 150),
    at("k", "Kanji", 600, 350, ["j", "c", "l"], true),
    at("h", "Hiragana", 350, 560, ["k"]),
    at("q", "Katakana", 850, 560, ["k"]),
    at("d", "Dashi", 1000, 420, ["c"]),
  ]);
  await named(page, "Cooking").click();
  await cut(page, "Kanji").click();
  await expect(dialog(page)).toContainText(/It also serves “Japan” and “Languages”\./);
  await expect(dialog(page)).toContainText("Its sub-goals will be kept.");
  await dialog(page).getByRole("button", { name: "Remove the link", exact: true }).click();
  await expect(named(page, "Cooking")).toHaveAccessibleName("Cooking, to do, 0 of 1");
  await expect(named(page, "Kanji")).toHaveAccessibleName("Kanji, done, 0 of 2");
  await expect(box(page, "Done")).not.toBeChecked();
  await expect(action(page, "Link an existing goal")).toBeFocused();
  await page.keyboard.press("Escape");

  await named(page, "Languages").click();
  await cut(page, "Kanji").click();
  await expect(dialog(page)).toContainText(/It also serves “Japan”\./);
  await page.keyboard.press("Escape");
  await expect(cut(page, "Kanji")).toBeFocused();
  await cut(page, "Kanji").click();
  await dialog(page).getByRole("button", { name: /^Delete the goal$/ }).click();
  await expect(shown(page, "Languages")).toBeVisible();
  await expect(action(page, "Link an existing goal")).toBeFocused();

  await page.reload();
  await expect(named(page, "Kanji")).toHaveCount(0);
  await expect(named(page, "Japan")).toHaveAccessibleName("Japan, to do");
  await expect(named(page, "Languages")).toHaveAccessibleName("Languages, to do");
  await expect(named(page, "Hiragana")).toHaveAccessibleName("Hiragana, to do");
  expect((await goals(page)).filter((g) => g.parentIds.length).map((g) => g.title)).toEqual(["Dashi"]);
});
