import { expect, test } from "@playwright/test";
import { button, card, create, doneBox, goal, KEY, pickInMenu, select, star } from "../helpers";
import { comeBack, onDisk, startEmpty, visit, write } from "./helpers";

startEmpty();
const outdated = "Your sky has changed on another device. What you just changed was not saved: do it again.";

test("the first goal creates the file, and another device finds it", async ({ page, browser }) => {
  await visit(page);
  await expect(page.getByText("Your sky is still empty.")).toBeVisible();
  expect(onDisk()).toBeNull();
  await create(page, "Piano");
  await expect.poll(onDisk).toContain("Piano");
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();

  const phone = await browser.newPage();
  await visit(phone);
  await expect(star(phone, "Piano")).toBeVisible();
  await create(phone, "Cycling");
  await expect.poll(onDisk).toContain("Cycling");
  await comeBack(page);
  await expect(star(page, "Cycling")).toBeVisible();
  await phone.close();
});

test("a change made on an old sky is refused, and overwrites nothing", async ({ page, browser }) => {
  write([goal("p", "Piano", 200, 300)]);
  await visit(page);
  const phone = await browser.newPage();
  await visit(phone);
  await create(phone, "Cycling");
  await expect.poll(onDisk).toContain("Cycling");
  const before = onDisk();

  await select(page, "Piano");
  await doneBox(page).click(); // not check(): it is soon undone
  await expect(page.getByText(outdated)).toBeVisible();
  await expect(star(page, "Cycling")).toBeVisible();
  await expect(star(page, "Piano")).toHaveAccessibleName("Piano, to do");
  expect(onDisk()).toBe(before);

  await doneBox(page).check(); // done again, as asked
  await expect(page.getByText(outdated)).toHaveCount(0);
  await expect.poll(onDisk).toContain('"done":true');
  expect(onDisk()).toContain("Cycling");
  await phone.close();
});

test("each device stays on its galaxy, and opening one writes nothing", async ({ page, browser }) => {
  const galaxies = [{ id: "g", name: "House" }, { id: "h", name: "Work" }];
  write([goal("a", "Garden", 200, 300, { galaxyIds: ["g"] }), goal("b", "Post office", 700, 300, { galaxyIds: ["h"] })], galaxies);
  const before = onDisk();
  await visit(page);
  const phone = await browser.newPage();
  await visit(phone);
  const shown = (on: typeof page) => on.getByRole("combobox", { name: "Galaxy shown" });
  await shown(page).selectOption("House");
  await shown(phone).selectOption("Work");
  await comeBack(page);
  await page.reload();
  await expect(shown(page)).toHaveValue("g");
  await expect(shown(phone)).toHaveValue("h");
  expect(onDisk()).toBe(before);

  await create(phone, "Report");
  await expect.poll(onDisk).toContain("Report");
  await comeBack(page);
  await expect(star(page, "Garden")).toBeVisible();
  await expect(shown(page)).toHaveValue("g");
  await phone.close();
});

test("the language chosen on one device is the one of the others", async ({ page, browser }) => {
  write([goal("p", "Piano", 200, 300)]);
  await visit(page);
  const phone = await browser.newPage();
  await phone.goto("/?tonight");
  await expect(button(phone, "Begin the visit")).toBeVisible();

  await pickInMenu(page, "Français");
  await expect.poll(onDisk).toContain('"language":"fr"');
  expect(onDisk()).toContain("Piano");
  await comeBack(phone);
  await expect(button(phone, "Commencer la visite")).toBeVisible();
  await expect(phone.locator("[data-speech]")).toHaveText("« Piano » n’a pas encore de date.");
  await phone.close();

  const other = await browser.newPage();
  await visit(other);
  await expect(button(other, "Nouvel objectif")).toBeVisible();
  await other.close();
});

test("changes made in a row all reach the file", async ({ page }) => {
  write(["a", "b", "c", "d"].map((id, i) => goal(id, `Goal ${id}`, 200 + 250 * i, 300)));
  await visit(page);
  for (const id of ["a", "b", "c", "d"]) {
    await select(page, `Goal ${id}`);
    await doneBox(page).check();
  }
  await expect.poll(() => onDisk()!.match(/"done":true/g)?.length).toBe(4);
  await expect(card(page, "Goal d")).toBeVisible();
  await expect(button(page, "New goal")).toBeEnabled();
});
