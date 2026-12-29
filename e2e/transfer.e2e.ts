import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { alert, button, card, doneBox, goal, KEY, open, select, star, titleField, pickInMenu } from "./helpers";

const file = (raw: string) => ({ name: "sky.json", mimeType: "application/json", buffer: Buffer.from(raw) });
const garden = JSON.stringify({
  version: 1,
  galaxies: [{ id: "g", name: "House" }],
  goals: [
    goal("j", "Garden", 500, 150, { galaxyIds: ["g"], due: "2027-01-04" }),
    goal("s", "Seedlings", 300, 350, { parentIds: ["j"], done: true, doneOn: "2027-01-03" }),
    goal("r", "Harvest", 700, 350, { parentIds: ["j"], checkOn: "2027-03-14" }),
  ],
});
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);
const pick = async (page: Page, raw: string) => {
  const chooser = page.waitForEvent("filechooser");
  await pickInMenu(page, "Import");
  await (await chooser).setFiles(file(raw));
};
const confirm = (page: Page) => page.getByRole("dialog").getByRole("button", { name: "Import" });
const lock = (page: Page) => button(page, "Read only");

test("an exported sky can be imported in an empty browser", async ({ page, browser }) => {
  await open(page, [goal("a", "Write", 500, 300), goal("b", "Plan", 300, 450, { parentIds: ["a"], done: true })]);
  await select(page, "Write");
  await titleField(page).fill("Write a novel"); // typed, not saved yet
  const download = page.waitForEvent("download");
  await pickInMenu(page, "Export");
  expect((await download).suggestedFilename()).toBe("constellation-2027-01-10.json");
  const raw = await readFile(await (await download).path(), "utf8");
  expect(raw).toBe(await stored(page));

  const other = await browser.newPage();
  await open(other);
  await pick(other, raw);
  await expect(star(other, "Write a novel")).toBeVisible();
  expect(await stored(other)).toBe(raw);
  await other.close();
});

test("an import replaces a sky only after a confirmation", async ({ page }) => {
  await open(page, [goal("p", "Piano", 200, 300)]);
  const before = await stored(page);
  await pick(page, garden);
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  expect(await stored(page)).toBe(before);

  await pick(page, garden);
  await confirm(page).click();
  await expect(star(page, "Garden")).toBeVisible();
  await expect(star(page, "Piano")).toHaveCount(0);
  await page.reload();
  await expect(star(page, "Garden")).toBeVisible();
});

test("a wrong file changes nothing", async ({ page }) => {
  await open(page, [goal("p", "Piano", 200, 300)]);
  const before = await stored(page);
  await pick(page, '{"version":1}');
  await expect(alert(page, "This file is not a sky exported from Constellation.")).toBeVisible();
  expect(await stored(page)).toBe(before);
});

test("shows the sky of another site without touching the one of this browser", async ({ page }) => {
  await page.route("https://example.com/sky.json", (route) =>
    route.fulfill({ body: garden, headers: { "access-control-allow-origin": "*" } }));
  await open(page, [goal("p", "Piano", 200, 300)]);
  const before = await stored(page);
  await page.goto("/?sky=https://example.com/sky.json");
  await expect(star(page, "Garden")).toBeVisible();
  await button(page, "Menu").click();
  await expect(button(page, "Export")).toBeVisible();
  await expect(button(page, "Import")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await select(page, "Garden");
  await doneBox(page).check();
  await expect(page.getByText(/^Your changes are not saved/)).toBeVisible();
  expect(await stored(page)).toBe(before);
});

test("says when the file of the address cannot be read", async ({ page }) => {
  await open(page);
  await page.goto("/?sky=/nowhere.json");
  await expect(page.getByText(/^This sky cannot be opened/)).toBeVisible();
  await expect(button(page, "Start from an empty sky")).toHaveCount(0);
});

test("a read-only sky can be explored, not changed", async ({ page }) => {
  await page.route("**/garden.json", (route) => route.fulfill({ body: garden }));
  await page.goto("/?sky=/garden.json&readonly=true");
  await button(page, "Menu").click();
  await expect(lock(page)).toHaveAttribute("aria-pressed", "true");
  for (const name of ["New goal", "Tidy the sky", "Galaxies", "Import"]) {
    await expect(button(page, name)).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("input:enabled")).toHaveCount(0); // the notebook
  await star(page, "Garden").click();
  await expect(card(page, "Garden")).toContainText("4 January 2027");
  await expect(card(page, "Garden")).toContainText("House");
  await expect(page.locator("input:enabled")).toHaveCount(0); // the card
  await button(page, "Open “Seedlings”").click();
  await expect(card(page, "Seedlings")).toContainText("Done on 3 January 2027");
  await star(page, "Harvest").click();
  await expect(card(page, "Harvest")).toContainText("Will be checked on 14 March 2027.");
});

test("the lock turns read-only on and off, through a reload", async ({ page }) => {
  await open(page, [goal("p", "Piano", 200, 300)]);
  await select(page, "Piano");
  await titleField(page).fill("Violin"); // typed, not saved yet
  await pickInMenu(page, "Read only");
  await expect(card(page, "Violin")).toBeVisible();
  await expect(titleField(page)).toHaveCount(0);
  await page.reload();
  await expect(button(page, "New goal")).toHaveCount(0);
  await pickInMenu(page, "Read only");
  await expect(button(page, "New goal")).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
});
