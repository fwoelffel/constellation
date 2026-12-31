import { expect, test } from "@playwright/test";
import { button, goal, kept, open } from "../helpers";
import { isLit, light, onDisk, startEmpty, write, writeRaw } from "./helpers";

startEmpty();

test("a star lit from the sentence is written to the file, and not in the browser", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await light(page);
  await expect(isLit(page)).toBeVisible();
  await expect.poll(onDisk).toContain('"done":true');
  expect(await kept(page)).toBeNull();
});

test("a file that cannot be read is left as it is, until it is asked twice", async ({ page }) => {
  writeRaw("certainly not a sky");
  await open(page);
  await expect(page.getByText("Your sky cannot be read")).toBeVisible();
  await expect(button(page, "New star")).toHaveCount(0);
  const start = button(page, "Start from an empty sky");
  await start.click();
  await expect(page.getByText("It will permanently replace the one that cannot be read.")).toBeVisible();
  expect(onDisk()).toBe("certainly not a sky");
  await start.click();
  await expect(page.getByText("Your sky is empty.")).toBeVisible();
  await expect.poll(onDisk).toBe('{"version":1,"goals":[]}');
});
