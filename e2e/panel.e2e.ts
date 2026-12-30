import { expect, test, type Page } from "@playwright/test";
import {
  alert, button, card, childField, clickFocuses, doneBox, dueField, goal, open, seedRaw, select, star, titleField, pickInMenu } from "./helpers";

const notebook = (page: Page) => page.getByRole("region", { name: "Notebook" });

const garden = () => [
  goal("j", "Garden", 500, 150),
  goal("s", "Seedlings", 300, 350, { parentIds: ["j"], due: "2027-01-04" }),
  goal("c", "Compost", 700, 350, { parentIds: ["j"], due: "2027-01-22" }),
  goal("p", "Piano", 200, 550),
];

test("saves a field when leaving it, with no save button", async ({ page }) => {
  await open(page, garden());
  await select(page, "Piano");
  await titleField(page).fill("Violin");
  await dueField(page).focus();
  await expect(star(page, "Violin")).toBeVisible();
  await expect(button(page, "Save")).toHaveCount(0);
});

test("a click lands while the message of the field just left appears or goes away", async ({ page }) => {
  await open(page, garden());
  await select(page, "Compost");
  await titleField(page).fill("");
  await doneBox(page).click();
  await expect(doneBox(page)).toBeChecked();
  await expect(alert(page, "Give your goal a title.")).toBeVisible();
  await titleField(page).fill("Potting soil");
  await button(page, "Open “Garden”").click();
  await expect(card(page, "Garden")).toBeVisible();
  await expect(star(page, "Potting soil")).toHaveAccessibleName("Potting soil, done");
});

for (const [way, leave] of [
  ["another star", (page: Page) => star(page, "Compost").click()],
  ["the close button", (page: Page) => button(page, "Close").click()],
  ["New goal", (page: Page) => button(page, "New goal").click()],
  ["Notebook", (page: Page) => button(page, /^Notebook/).click()],
  ["Tidy the sky", (page: Page) => pickInMenu(page, "Tidy the sky")],
] as const) {
  test(`keeps what is typed when leaving through ${way}, and stays if it is refused`, async ({ page }) => {
    await open(page, garden());
    await select(page, "Piano");
    await titleField(page).fill("");
    await childField(page).fill("Scales");
    await leave(page);
    await expect(alert(page, "Give your goal a title.")).toBeVisible();
    await expect(card(page, "Piano")).toBeVisible();
    await titleField(page).fill("Violin");
    await childField(page).fill("Bow");
    await leave(page);
    await expect(card(page, "Violin")).toHaveCount(0);
    await expect(star(page, "Violin")).toHaveAccessibleName("Violin, to do, 0 of 2");
  });
}

test("creates the goal being typed when a star is clicked", async ({ page }) => {
  await open(page, garden());
  await button(page, "New goal").click();
  await titleField(page).fill("Watercolour");
  await star(page, "Piano").click();
  await expect(card(page, "Piano")).toBeVisible();
  await expect(star(page, "Watercolour")).toBeVisible();
});

test("gives up the typing with a first Escape, and closes with the next", async ({ page }) => {
  await open(page, garden());
  await select(page, "Piano");
  await titleField(page).fill("Mistake");
  await page.keyboard.press("Escape");
  await expect(titleField(page)).toHaveValue("Piano");
  await page.keyboard.press("Escape");
  await expect(card(page, "Piano")).toHaveCount(0);
  await expect(star(page, "Piano")).toBeFocused();
});

test("puts the stars back after a tidy, until a goal is added", async ({ page }) => {
  const place = async () => (await star(page, "Piano").boundingBox())!;
  const undo = button(page, "Put it back");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, garden());
  const before = await place();
  await pickInMenu(page, "Tidy the sky");
  expect(await place()).not.toEqual(before);
  await undo.click();
  await expect(button(page, "Menu")).toBeFocused();
  expect(await place()).toEqual(before);
  await expect(undo).toHaveCount(0);

  await pickInMenu(page, "Tidy the sky");
  await select(page, "Piano");
  await childField(page).fill("Scales");
  await childField(page).press("Enter");
  await expect(undo).toHaveCount(0);
});

test("lists what to look at, and checks it without opening it", async ({ page, browserName }) => {
  await open(page, garden());
  await expect(notebook(page).getByRole("heading")).toHaveText(["Notebook", "Overdue", "Soon", "Next steps"]);
  await expect(notebook(page)).toContainText("6 days overdue");
  await expect(notebook(page)).toContainText("In 12 days");
  await expect(button(page, /^Notebook/)).toContainText("1 overdue");
  // Garden waits for its sub-goals.
  await expect(notebook(page).getByRole("checkbox")).toHaveCount(3);

  const seeds = notebook(page).getByRole("checkbox", { name: "Seedlings" });
  await seeds.check();
  await expect(star(page, "Seedlings")).toHaveAccessibleName("Seedlings, done");
  await expect(seeds).toBeChecked();
  if (clickFocuses(browserName)) await expect(seeds).toBeFocused();
  await seeds.uncheck();
  await expect(star(page, "Seedlings")).toHaveAccessibleName(/^Seedlings, to do/);

  await notebook(page).getByRole("button", { name: "Open “Compost”" }).click();
  await expect(card(page, "Compost")).toBeVisible();
  await expect(star(page, "Compost")).toHaveAttribute("aria-expanded", "true");
  await button(page, "Close").click();
  await expect(notebook(page)).toBeVisible();
  await notebook(page).getByRole("button", { name: "Close" }).click();
  await expect(notebook(page)).toHaveCount(0);
  await button(page, /^Notebook/).click();
  await expect(notebook(page)).toBeVisible();
});

// 1280 x 800 zoomed in at 400 %, at 200 %, and a very low window.
for (const [width, height] of [[320, 200], [640, 400], [1000, 240]] as const) {
  test(`keeps the bar, the sky and the panel within reach in ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, [goal("a", "Orchard", 640, 200)]);
    await star(page, "Orchard").focus();
    await page.keyboard.press("Enter");
    await expect(titleField(page)).toBeFocused();
    await expect(titleField(page)).toBeInViewport({ ratio: 1 });
    expect((await page.locator(".night").boundingBox())!.height).toBeGreaterThanOrEqual(140);
    const last = button(page, "Delete");
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(star(page, "Orchard")).toBeFocused();
    await expect(star(page, "Orchard")).toBeInViewport();
  });
}

test("keeps the top bar short on a phone, and its buttons named", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await seedRaw(page, JSON.stringify({ version: 1, goals: garden(), galaxies: [{ id: "g", name: "House" }] }));
  await open(page);
  await expect(button(page, /^Notebook\s*1 overdue$/)).toBeVisible();
  for (const width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: 812 });
    expect((await page.locator(".top-bar").boundingBox())!.height).toBeLessThanOrEqual(64);
  }
  await expect(button(page, "Galaxies")).toBeHidden();
  await star(page, "Piano").click();
  await button(page, "Menu").click();
  for (const name of ["Galaxies", "Tidy the sky", "Import", "Export", "Read only", "Tonight view"]) await expect(button(page, name)).toBeVisible();
  // Escape closes the menu alone, and the focus finds its way back from what the menu opened.
  await page.keyboard.press("Escape");
  await expect(button(page, "Galaxies")).toBeHidden();
  await expect(card(page, "Piano")).toBeVisible();
  // With more room, "Galaxies" goes back to the bar, alone.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(button(page, "Galaxies")).toBeVisible();
  await expect(button(page, "Export")).toBeHidden();
  await button(page, "Menu").click();
  await expect(button(page, "Export")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Galaxies")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 812 });
  await pickInMenu(page, "Galaxies");
  await expect(button(page, "Export")).toBeHidden();
  await page.getByRole("region", { name: "Galaxies" }).getByRole("button", { name: "Close" }).click();
  await expect(button(page, "Menu")).toBeFocused();
});

for (const galaxies of [[], [{ id: "g", name: "House" }]]) {
  test(`keeps the menu at the right end of the bar, with ${galaxies.length} galaxies`, async ({ page }) => {
    await seedRaw(page, JSON.stringify({ version: 1, goals: garden(), galaxies }));
    await open(page);
    // Then with the wider letters of another system, which may take a second row.
    for (const spacing of ["normal", "0.08em"]) {
      await page.addStyleTag({ content: `.top-bar * { letter-spacing: ${spacing} !important }` });
      for (const width of [375, 600, 770, 800, 1000, 1180, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const { x, width: size } = (await button(page, "Menu").boundingBox())!;
        expect(width - x - size, `${width} px wide, spacing ${spacing}`).toBeLessThanOrEqual(20);
      }
    }
  });
}

test("keeps one row on the narrowest phone, even with ten goals overdue", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 812 });
  const goals = Array.from({ length: 10 }, (_, i) => goal(`g${i}`, `Goal ${i}`, 100 * i, 200, { due: "2027-01-02" }));
  await seedRaw(page, JSON.stringify({ version: 1, goals, galaxies: [{ id: "g", name: "House" }] }));
  await open(page);
  await expect(button(page, /^Notebook\s*10 overdue$/)).toBeVisible();
  expect((await page.locator(".top-bar").boundingBox())!.height).toBeLessThanOrEqual(64);
});

test("ties a refusal to its field, and goes there", async ({ page }) => {
  await open(page);
  await button(page, "New goal").click();
  await button(page, "Create").click();
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(titleField(page)).toHaveAccessibleDescription("Give your goal a title.");
  await titleField(page).fill("Orchard");
  await button(page, "Create").click();
  await childField(page).press("Enter");
  await expect(childField(page)).toHaveAccessibleDescription("Give your goal a title.");
  await titleField(page).fill("");
  await dueField(page).focus();
  await expect(titleField(page)).toHaveAccessibleDescription("Give your goal a title.");
  await expect(dueField(page)).not.toHaveAttribute("aria-invalid");
  await titleField(page).fill("Orchard");
  await button(page, "Galaxies").click();
  const [added, renamed] = [page.getByRole("textbox", { name: "New galaxy" }), page.getByRole("textbox", { name: "Name of the galaxy “House”" })];
  await button(page, "Add").click();
  await expect(added).toBeFocused();
  await expect(added).toHaveAccessibleDescription("Give your galaxy a name.");
  await added.fill("House");
  await added.press("Enter");
  await expect(added).not.toHaveAttribute("aria-invalid");
  await renamed.fill("");
  await renamed.press("Enter");
  await expect(renamed).toHaveAccessibleDescription("Give your galaxy a name.");
  await expect(added).not.toHaveAttribute("aria-invalid");
});
