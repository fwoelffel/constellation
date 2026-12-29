import { expect, test, type Locator, type Page } from "@playwright/test";
import { button, card, childField, doneBox, goal, open, star, titleField, pickInMenu } from "./helpers";

/** Reaches a control with Tab only, and checks that its focus is visible. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 120; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return expectFocusRing(target);
    // Without its toolbars, Firefox goes round the end of the page: the other way reaches the rest.
    await page.keyboard.press(i < 60 ? "Tab" : "Shift+Tab");
  }
  throw new Error(`not reachable with Tab: ${target}`);
}

async function expectFocusRing(target: Locator) {
  const ringed = await target.evaluate((e) =>
    [e, ...e.querySelectorAll("*")].some((el) => {
      const style = getComputedStyle(el);
      return style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
    }));
  expect(ringed, "a 2 px focus outline").toBe(true);
}

async function activate(page: Page, target: Locator, key = "Enter") {
  await tabTo(page, target);
  await page.keyboard.press(key);
}

test("creates, completes, links and deletes with the keyboard only", async ({ page }) => {
  await open(page);
  await activate(page, button(page, "New goal"));
  await expect(titleField(page)).toBeFocused();
  await page.keyboard.type("Garden");
  await page.keyboard.press("Enter");
  await expect(childField(page)).toBeFocused();

  await activate(page, button(page, "New goal"), "Space");
  await page.keyboard.type("Compost");
  await page.keyboard.press("Enter");
  await expect(childField(page)).toBeFocused();

  await activate(page, doneBox(page), "Space");
  await expect(star(page, "Compost")).toHaveAccessibleName("Compost, done");
  await page.keyboard.press("Escape");
  await expect(star(page, "Compost")).toBeFocused();

  await activate(page, star(page, "Garden"), "Space");
  await tabTo(page, childField(page));
  await page.keyboard.type("Seedlings");
  await page.keyboard.press("Enter");
  await expect(star(page, "Seedlings")).toBeVisible();
  await expect(childField(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(star(page, "Garden")).toBeFocused();

  await activate(page, star(page, "Garden"));
  await activate(page, button(page, "Link an existing goal"));
  await activate(page, star(page, "Compost"));
  await expect(star(page, "Garden")).toHaveAccessibleName("Garden, to do, 1 of 2");

  await page.keyboard.press("Escape");
  await activate(page, star(page, "Seedlings"));
  await activate(page, page.getByRole("button", { name: /Remove the link/ }));
  await expect(star(page, "Garden")).toHaveAccessibleName("Garden, to do, 1 of 1");

  await page.keyboard.press("Escape");
  await activate(page, star(page, "Seedlings"));
  await activate(page, button(page, "Delete"));
  const dialog = page.getByRole("dialog").filter({ hasText: "will be kept" }).last();
  await activate(page, dialog.getByRole("button", { name: /^Delete$/ }));
  await expect(star(page, "Seedlings")).toHaveCount(0);
  await expect(button(page, "New goal")).toBeFocused();

  await activate(page, button(page, "Menu"));
  await activate(page, button(page, "Tidy the sky"));
  await expect(button(page, "Menu")).toBeFocused();
});

test("gives the focus back to the star when its card closes", async ({ page }) => {
  await open(page, [goal("a", "Archives", 420, 300)]);
  await activate(page, star(page, "Archives"));
  await page.keyboard.press("Escape");
  await expect(star(page, "Archives")).toBeFocused();
});

test("adds, checks, opens and removes sub-goals from the card with the keyboard only", async ({ page }) => {
  await open(page, [goal("h", "Cooking", 500, 260)]);
  await activate(page, star(page, "Cooking"));

  await tabTo(page, childField(page));
  await page.keyboard.type("Sourdough bread");
  await page.keyboard.press("Enter");
  await expect(childField(page)).toBeFocused();
  await expectFocusRing(childField(page));
  await page.keyboard.type("Broth");
  await activate(page, button(page, "Add"), "Space");
  await expect(childField(page)).toBeFocused();
  await expectFocusRing(childField(page));
  await expect(star(page, "Cooking")).toHaveAccessibleName("Cooking, to do, 0 of 2");

  const bread = page.getByRole("checkbox", { name: "Sourdough bread", exact: true });
  await activate(page, bread, "Space");
  await expect(bread).toBeChecked();
  await expect(bread).toBeFocused();
  await expectFocusRing(bread);

  await activate(page, button(page, "Open “Broth”"));
  await expect(card(page, "Broth")).toBeVisible();
  await expect(titleField(page)).toBeFocused();
  await expectFocusRing(titleField(page));
  await activate(page, button(page, "Open “Cooking”"), "Space");
  await expect(card(page, "Cooking")).toBeVisible();
  await expect(titleField(page)).toBeFocused();

  const remove = button(page, "Remove the link with “Broth”");
  const dialog = page.getByRole("dialog");
  await activate(page, remove);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await expectFocusRing(remove);

  await page.keyboard.press("Enter");
  await activate(page, dialog.getByRole("button", { name: "Cancel", exact: true }));
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();

  await page.keyboard.press("Space");
  await activate(page, dialog.getByRole("button", { name: "Remove the link", exact: true }));
  await expect(remove).toHaveCount(0);
  await expect(button(page, "Link an existing goal")).toBeFocused();
  await expectFocusRing(button(page, "Link an existing goal"));

  await activate(page, button(page, "Remove the link with “Sourdough bread”"));
  await activate(page, dialog.getByRole("button", { name: /^Delete the goal$/ }), "Space");
  await expect(star(page, "Sourdough bread")).toHaveCount(0);
  await expect(button(page, "Link an existing goal")).toBeFocused();
  await expect(card(page, "Cooking")).toBeVisible();
});

const moving = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("*")].flatMap((e) =>
      ["", "::before", "::after"].flatMap((pseudo) => {
        const s = getComputedStyle(e, pseudo || undefined);
        const animated = s.animationName !== "none" && parseFloat(s.animationDuration) > 0.01;
        const eased = s.transitionDuration.split(",").some((d) => parseFloat(d) > 0.01);
        return animated || eased ? [`${e.tagName}${pseudo}`] : [];
      })).length + document.getAnimations().length);

const pile = () => [
  goal("a", "Light up", 200, 200),
  goal("b", "Move", 600, 300),
  goal("c", "Tidy up", 900, 500, { parentIds: ["a"] }),
];

test("animates the lighting of a star", async ({ page }) => {
  await open(page, [goal("a", "Light up", 600, 300)]);
  await star(page, "Light up").click();
  await doneBox(page).check();
  await expect.poll(() => page.evaluate(() => document.getAnimations().length), { intervals: [20] }).toBeGreaterThan(0);
});

test("does not move anything when the system asks to reduce motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, pile());
  await star(page, "Move").click();
  await doneBox(page).check();
  expect(await moving(page)).toBe(0);
  await page.keyboard.press("Escape");
  await pickInMenu(page, "Tidy the sky");
  expect(await moving(page)).toBe(0);
  const first = await star(page, "Move").boundingBox();
  await page.waitForTimeout(700);
  expect(await star(page, "Move").boundingBox()).toEqual(first);
});
