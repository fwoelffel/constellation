import { expect, test, type Page } from "@playwright/test";
import { button, childField, goal, kept, open, openTonight, pickInMenu, select, star } from "./helpers";

const sky = [
  goal("m", "Marathon", 400, 150, { due: "2027-01-05" }),
  goal("r", "Run", 400, 300, { parentIds: ["m"] }),
  goal("p", "Piano", 700, 150, { done: true }),
];
const isIn = (page: Page, language: string) => expect(page.locator("html")).toHaveAttribute("lang", language);

test("the menu changes the language, keeps what is being written, and is remembered", async ({ page }) => {
  await open(page, sky);
  await isIn(page, "en");
  await select(page, "Marathon");
  await childField(page).fill("Stretch");
  await button(page, "Menu").click();
  await button(page, "Français").click();
  await isIn(page, "fr");
  await expect(page.getByRole("region", { name: "Objectif «\u00a0Marathon\u00a0»", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stretch, à faire", exact: true })).toBeVisible();
  expect(await kept(page)).toContain("Stretch");
  expect(await kept(page)).toContain('"language":"fr"');

  await page.evaluate(() => localStorage.removeItem("constellation:language")); // the sky is enough
  await page.reload();
  await isIn(page, "fr");
  await expect(button(page, "Nouvel objectif")).toBeVisible();
  await expect(page.getByRole("region", { name: "Carnet" })).toContainText("5 jours de retard");
  await button(page, "Menu").click();
  await button(page, "English").click();
  await isIn(page, "en");
  await expect(star(page, "Stretch")).toBeVisible();
});

test("a sky from elsewhere does not choose the language of who looks at it", async ({ page }) => {
  await page.route("/shared.json", (route) => route.fulfill({ json: { version: 1, goals: sky, language: "fr" } }));
  await page.goto("/?sky=/shared.json");
  await expect(star(page, "Marathon")).toBeVisible();
  await isIn(page, "en");
  await button(page, "Menu").click();
  await button(page, "Français").click();
  await isIn(page, "fr");
  expect(await kept(page)).toBeNull();
  await page.reload();
  await isIn(page, "fr"); // this device remembers its own choice
});

test("the next interface tells the sky again in the other language", async ({ page }) => {
  await openTonight(page, sky, "2026-12-01");
  await expect(page.getByText("You were last here on 1 December 2026. Six weeks have gone by.")).toBeVisible();
  await button(page, "Menu").click();
  await button(page, "Français").click();
  await isIn(page, "fr");
  await expect(page.locator("[data-speech]")).toHaveText(
    "Ta dernière visite remonte au 1er décembre 2026. Six semaines ont passé. La date de « Marathon » est passée.",
  );
  await expect(page.locator("[data-speech]")).toBeFocused();
  await button(page, "Commencer la visite").click();
  await expect(page.locator("[data-speech]")).toContainText("n’attend plus qu’une étoile pour s’allumer.");
  await button(page, "Nouvelle étoile").click();
  await expect(page.getByRole("textbox", { name: "Nouvelle étoile" })).toBeFocused();
});

test.describe("in a French browser", () => {
  test.use({ locale: "fr-FR" });
  test("both interfaces open in French", async ({ page }) => {
    await open(page);
    await isIn(page, "fr");
    await expect(page.getByText("Ton ciel est encore vide. Pose ta première étoile.")).toBeVisible();
    await page.goto("/?tonight");
    await expect(page.getByText(/Voici ton ciel, encore sombre\./)).toBeVisible();
  });

  test("the words at the top fit on the narrowest phones, even with one more", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openTonight(page, sky);
    await button(page, "Commencer la visite").click();
    await button(page, "Allume-la").click();
    await button(page, "Étoiles").click(); // looking elsewhere leaves the way back at the top
    await button(page, "Retour au ciel").click();
    await expect(page.locator(".tn-undo")).toBeVisible();
    for (const word of await page.locator(".tn-edge button:visible").all()) {
      await expect(word).toBeInViewport({ ratio: 1 });
    }
  });
});

test("the language stays from one interface to the other", async ({ page }) => {
  await open(page, sky);
  await pickInMenu(page, "Français");
  await pickInMenu(page, "Vue de ce soir");
  await expect(button(page, "Commencer la visite")).toBeVisible();
  await pickInMenu(page, "English");
  await expect(button(page, "Begin the visit")).toBeVisible();
  await pickInMenu(page, "Classic view");
  await expect(button(page, "New goal")).toBeVisible();
  await isIn(page, "en");
});
