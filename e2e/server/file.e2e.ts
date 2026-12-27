import { expect, test } from "@playwright/test";
import { button, goal, star } from "../helpers";
import { comeBack, onDisk, startEmpty, visit, write, writeRaw } from "./helpers";

startEmpty();

test("shows the file changed by hand when the user comes back", async ({ page }) => {
  write([goal("p", "Piano", 200, 300)]);
  await visit(page);
  await expect(star(page, "Piano")).toBeVisible();
  write([goal("v", "Cycling", 200, 300)]);
  await comeBack(page);
  await expect(star(page, "Cycling")).toBeVisible();
  await expect(star(page, "Piano")).toHaveCount(0);
});

test("leaves an unreadable file as it is, until a confirmation", async ({ page }) => {
  writeRaw("certainly not a sky");
  await visit(page);
  await expect(page.getByText("Your saved goals cannot be read. They have not been changed.")).toBeVisible();
  await expect(button(page, "New goal")).toBeDisabled();
  await button(page, "Start from an empty sky").click();
  expect(onDisk()).toBe("certainly not a sky");
  await page.getByRole("dialog").getByRole("button", { name: "Start from an empty sky" }).click();
  await expect(page.getByText("Your sky is still empty.")).toBeVisible();
  await expect.poll(onDisk).toBe('{"version":1,"goals":[]}');
});
