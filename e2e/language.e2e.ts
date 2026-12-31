import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, ink, inSky, kept, open, pickInMenu } from "./helpers";

const sky = [
  goal("m", "Marathon", { due: "2027-01-05" }),
  goal("r", "Run", { parentIds: ["m"] }),
  goal("p", "Piano", { done: true }),
];
const isIn = (page: Page, language: string) => expect(page.locator("html")).toHaveAttribute("lang", language);

test("the menu changes the language, keeps what is being written, and is remembered", async ({ page }) => {
  await open(page, sky);
  await isIn(page, "en");
  await inSky(page, "Marathon").click();
  await button(page, "Marathon").click();
  await ink(page, "Title").fill("Ultra");
  await pickInMenu(page, "Français");
  await isIn(page, "fr");
  await expect(inSky(page, "Ultra, à faire")).toBeVisible();
  expect(await kept(page)).toContain("Ultra");
  expect(await kept(page)).toContain('"language":"fr"');

  await page.evaluate(() => localStorage.removeItem("constellation:language")); // the sky is enough
  await page.reload();
  await isIn(page, "fr");
  await expect(button(page, "Commencer la visite")).toBeVisible();
  await pickInMenu(page, "English");
  await isIn(page, "en");
  await expect(begin(page)).toBeVisible();
});

test("a sky from elsewhere does not choose the language of who looks at it", async ({ page }) => {
  await page.route("/shared.json", (route) => route.fulfill({ json: { version: 1, goals: sky, language: "fr" } }));
  await page.goto("/?sky=/shared.json");
  await expect(inSky(page, "Marathon")).toBeVisible();
  await isIn(page, "en");
  await pickInMenu(page, "Français");
  await isIn(page, "fr");
  expect(await kept(page)).toBeNull();
  await page.reload();
  await isIn(page, "fr"); // this device remembers its own choice
});

test("the sky is told again in the other language", async ({ page }) => {
  await open(page, sky, "2026-12-01");
  await expect(page.getByText("You were last here on 1 December 2026. Six weeks have gone by.")).toBeVisible();
  await pickInMenu(page, "Français");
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
  test("the page opens in French", async ({ page }) => {
    await open(page);
    await isIn(page, "fr");
    await expect(page.getByText(/Ton ciel est vide\./)).toBeVisible();
  });

  test("the words at the top fit on the narrowest phones, even with one more", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, sky);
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
