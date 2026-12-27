import { expect, test } from "@playwright/test";
import { button, card, closeNotebook, doneBox, goal, open, select, star } from "./helpers";

const move = () => [
  goal("m", "Move house", 400, 120),
  goal("c", "Boxes", 280, 300, { parentIds: ["m"], done: true }),
  goal("v", "Van", 520, 300, { parentIds: ["m"] }),
];

test("syncs a goal with its sub-goals, both ways, and takes a bulk check back", async ({ page }) => {
  await open(page, move());
  await closeNotebook(page);
  await select(page, "Van");
  await expect(page.getByRole("radio")).toHaveCount(0);
  await select(page, "Move house");
  await expect(page.getByRole("radio", { name: "Free", exact: true })).toBeChecked();
  await page.getByRole("radio", { name: "Synced", exact: true }).check();
  await expect(star(page, "Move house")).toHaveAccessibleName("Move house, to do, 1 of 2, synced");

  await doneBox(page).check();
  await expect(star(page, "Van")).toHaveAccessibleName("Van, done");
  await expect(page.getByRole("status")).toHaveText("2 goals checked.");
  await button(page, "Undo").click();
  await expect(star(page, "Move house")).toBeFocused();
  await expect(star(page, "Van")).toHaveAccessibleName("Van, to do");
  await expect(star(page, "Boxes")).toHaveAccessibleName("Boxes, done");
  await expect(button(page, "Undo")).toHaveCount(0);

  await doneBox(page).check();
  await card(page, "Move house").getByRole("checkbox", { name: "Boxes" }).uncheck();
  await expect(doneBox(page)).not.toBeChecked();
  await expect(star(page, "Van")).toHaveAccessibleName("Van, done");

  await page.reload();
  await expect(star(page, "Move house")).toHaveAccessibleName("Move house, to do, 1 of 2, synced");
});
