import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, ink, inSky, kept, open, pickInMenu } from "../helpers";
import { comeBack, isLit, light, onDisk, startEmpty, write } from "./helpers";

startEmpty();
const outdated = "Your sky has changed on another device. What you just changed was not saved: do it again.";

/** Another device writes a star; what the file holds then. */
async function addElsewhere(page: Page, title: string) {
  const phone = await page.context().browser()!.newPage();
  await open(phone);
  await button(phone, "New star").click();
  await ink(phone, "New star").fill(title);
  await ink(phone, "New star").press("Enter");
  await expect.poll(onDisk).toContain(title);
  await phone.close();
  return onDisk();
}

test("the first star creates the file, and another device finds it", async ({ page }) => {
  await open(page);
  await expect(page.getByText("Your sky is empty.")).toBeVisible();
  expect(onDisk()).toBeNull();
  await ink(page, "New star").fill("Piano");
  await ink(page, "New star").press("Enter");
  await expect.poll(onDisk).toContain("Piano");
  expect(await kept(page)).toBeNull();

  await addElsewhere(page, "Cycling");
  expect(onDisk()).toContain("Piano");
  await comeBack(page);
  await expect(inSky(page, "Cycling")).toBeVisible();
});

test("a change made on an old sky is refused, told, and overwrites nothing", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await expect(button(page, "Begin the visit")).toBeVisible();
  const before = await addElsewhere(page, "Cycling");

  await light(page);
  await expect(page.getByText(outdated)).toBeVisible();
  await expect(isLit(page)).toHaveCount(0);
  await expect(button(page, "Undo")).toHaveCount(0);
  await expect(inSky(page, "Piano, to do")).toBeVisible();
  expect(onDisk()).toBe(before);
});

test("undo does not overwrite what another device wrote meanwhile", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await light(page);
  await expect(isLit(page)).toBeVisible();
  await expect.poll(onDisk).toContain('"done":true');
  const before = await addElsewhere(page, "Cycling");

  await button(page, "Undo").click();
  await expect(page.getByText(outdated)).toBeVisible();
  await expect(page.getByText("is as it was.")).toHaveCount(0);
  await expect(inSky(page, "Piano, done")).toBeVisible();
  expect(onDisk()).toBe(before);
});

test("the language chosen on one device is the one of the others", async ({ page, browser }) => {
  write([goal("p", "Piano")]);
  await open(page);
  const phone = await browser.newPage();
  await open(phone);
  await expect(begin(phone)).toBeVisible();

  await pickInMenu(page, "Français");
  await expect.poll(onDisk).toContain('"language":"fr"');
  expect(onDisk()).toContain("Piano");
  await comeBack(phone);
  await expect(button(phone, "Commencer la visite")).toBeVisible();
  await expect(phone.locator("[data-speech]")).toHaveText("« Piano » n’a pas encore de date.");
  await phone.close();

  const other = await browser.newPage();
  await open(other);
  await expect(button(other, "Commencer la visite")).toBeVisible();
  await other.close();
});
