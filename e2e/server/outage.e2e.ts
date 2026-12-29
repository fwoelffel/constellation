import { expect, test } from "@playwright/test";
import { button, card, doneBox, goal, select, star, titleField } from "../helpers";
import { API, comeBack, cut, onDisk, protect, repair, startEmpty, visit, write } from "./helpers";

startEmpty();
const offline = "Server unreachable: your sky cannot be changed for now.";

test("a cut keeps the sky and the typing, blocks changes, then ends by itself", async ({ page }) => {
  write([goal("p", "Piano", 200, 300), goal("v", "Cycling", 700, 300)]);
  await visit(page);
  await select(page, "Piano");
  await titleField(page).fill("Piano for four hands");
  await cut(page);
  await comeBack(page);
  await expect(page.getByText(offline)).toBeVisible();
  await expect(star(page, "Piano")).toBeVisible();
  await expect(page.locator(".panel")).toHaveAttribute("inert");
  await expect(button(page, "New goal")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await star(page, "Cycling").click(); // the typing would be lost
  await expect(page.locator('.panel input[name="title"]')).toHaveValue("Piano for four hands");

  await repair(page);
  await expect(page.getByText(offline)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator(".panel")).not.toHaveAttribute("inert");
  await titleField(page).press("Enter");
  await expect.poll(onDisk).toContain("Piano for four hands");
});

test("goals can still be read during a cut", async ({ page }) => {
  write([goal("p", "Piano", 200, 300), goal("v", "Cycling", 700, 300, { due: "2027-02-01" })]);
  await visit(page);
  await select(page, "Piano");
  await button(page, "Delete").click();
  await cut(page);
  await comeBack(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await star(page, "Cycling").click();
  await expect(card(page, "Cycling")).toContainText("Due: 1 February 2027");
  await expect(page.locator(".panel")).not.toHaveAttribute("inert");
  await expect(page.locator("input:enabled")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(card(page, "Cycling")).toHaveCount(0);
});

for (const [name, status] of [["a cut", null], ["the 502 of a proxy", 502]] as const) {
  test(`a change lost in ${name} leaves the screen`, async ({ page }) => {
    write([goal("p", "Piano", 200, 300)]);
    await visit(page);
    await select(page, "Piano");
    await page.route(API, (route) => (status ? route.fulfill({ status, body: "Bad Gateway" }) : route.abort()));
    await doneBox(page).click(); // not check(): it is soon undone
    await expect(page.getByText(offline)).toContainText("What you just changed was not saved.");
    await expect(star(page, "Piano")).toHaveAccessibleName("Piano, to do");
    expect(onDisk()).not.toContain('"done":true');
  });
}

test("a change the disk refuses leaves the screen", async ({ page }) => {
  write([goal("p", "Piano", 200, 300)]);
  await visit(page);
  await select(page, "Piano");
  protect(true);
  await doneBox(page).click(); // not check(): it is soon undone
  await expect(page.getByText("The server could not save what you just changed.")).toBeVisible();
  await expect(star(page, "Piano")).toHaveAccessibleName("Piano, to do");
  await expect(button(page, "New goal")).toBeEnabled();
});

test("a sky that cannot be read never looks empty", async ({ page }) => {
  write([goal("p", "Piano", 200, 300)]);
  await page.route(API, (route) => route.fulfill({ status: 404, body: "404 page not found" }));
  await visit(page);
  await expect(page.getByText("Your sky cannot be read from the server. Trying again…")).toBeVisible();
  await expect(page.getByText(/still empty/)).toHaveCount(0);
  await button(page, "Menu").click();
  await expect(button(page, "Export")).toBeDisabled();
  await repair(page);
  await expect(star(page, "Piano")).toBeVisible({ timeout: 10_000 });
});
