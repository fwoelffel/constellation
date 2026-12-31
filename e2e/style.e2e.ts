import { expect, test, type Page, type Route } from "@playwright/test";
import { begin, button, kept, open, sky } from "./helpers";

/** Another style, which only this test has: the first one with words of another colour. `answer`: how its file is downloaded. */
async function addTwin(page: Page, answer: (route: Route, send: () => Promise<void>) => Promise<void> = (_, send) => send()) {
  await page.route("**/src/ui/styles/index.ts*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/const STYLES = \{/, '$& twin: () => import("/twin.js"),');
    expect(body).toContain("twin.js");
    await route.fulfill({ response, body });
  });
  await page.route("**/twin.js*", (route) =>
    answer(route, () =>
      route.fulfill({
        contentType: "text/javascript",
        body: `import { style as first } from "/src/ui/styles/classic/index.ts";
          const { Land } = first;
          export const style = { ...first, Land: (props) => Land.type(props), css: ".tn-app { --tn-speech: rgb(1, 2, 3) }" };`,
      }),
    ),
  );
}
const style = (page: Page, name: string) => page.getByRole("group", { name: "Style" }).getByRole("radio", { name });
const words = (page: Page) => page.locator(".tn-voice .tn-say").first();
const TWIN = "rgb(1, 2, 3)";

for (const name of ["Paper", "Diorama"])
  test(`the ${name} style is chosen in the menu, by day and by night, and stays`, async ({ page }) => {
    const color = () => page.locator(".tn-menu").evaluate((menu) => getComputedStyle(menu).backgroundColor);
    await open(page, sky, "2027-01-09");
    await button(page, "Menu").click();
    await expect(style(page, "Classic")).toBeChecked();
    const before = await color();
    await style(page, name).click();
    await expect.poll(color).not.toBe(before);
    const night = await color();
    await expect(page.locator(".tn-scene:not([inert]) .tn-find")).not.toHaveCount(0);

    await page.reload();
    await button(page, "Menu").click();
    await expect(style(page, name)).toBeChecked();
    expect(await color()).toBe(night);
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(color).not.toBe(night);
    await expect(page.locator(".tn-scene:not([inert]) .tn-sketch")).not.toHaveCount(0); // what waits for its star, in pencil
  });

test("a style is downloaded once chosen, takes the place of the other without a reload, and stays", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(new URL(request.url()).pathname));
  await addTwin(page);
  await open(page, sky, "2027-01-09");
  await expect(begin(page)).toBeVisible();
  const before = await words(page).evaluate((el) => getComputedStyle(el).color);
  expect(asked).not.toContain("/twin.js");

  await button(page, "Menu").click();
  await expect(style(page, "Classic")).toBeChecked();
  await page.evaluate(() => Object.assign(window, { isSame: true }));
  await style(page, "twin").click();
  await expect(words(page)).toHaveCSS("color", TWIN);
  await expect(style(page, "twin")).toBeChecked(); // the menu is still open
  expect(await page.evaluate(() => [...document.querySelectorAll("style")].filter((sheet) => sheet.textContent.includes("--tn-ivory:")).length)).toBe(0); // the other sheet is gone
  expect(await page.evaluate(() => "isSame" in window)).toBe(true);
  await expect(page.locator(".tn-scene:not([inert]) .tn-mirror[data-moves='resting']")).not.toHaveCount(0); // what moves on the ground is awake

  await page.reload();
  await expect(words(page)).toHaveCSS("color", TWIN);
  await button(page, "Menu").click();
  await style(page, "Classic").click();
  await expect(words(page)).toHaveCSS("color", before);
  await expect.poll(() => kept(page, "constellation:style")).toBe("classic");
});

test("a style that cannot be downloaded leaves the other in place, and says so", async ({ page }) => {
  let isOnline = false;
  await addTwin(page, (route, send) => (isOnline ? send() : route.abort()));
  await open(page, sky, "2027-01-09");
  await button(page, "Menu").click();
  await style(page, "twin").click();
  await expect(page.getByRole("alert").filter({ hasText: "could not be downloaded" })).toBeVisible();
  await expect(style(page, "Classic")).toBeChecked();
  expect(await kept(page, "constellation:style")).toBeNull();

  isOnline = true;
  await page.keyboard.press("Escape");
  await button(page, "Menu").click();
  await style(page, "twin").click();
  await expect(words(page)).toHaveCSS("color", TWIN);
  await expect(page.getByRole("alert")).toHaveCount(0);

  isOnline = false;
  // Remembered from before, it does not keep the app from opening either.
  await page.reload();
  await expect(begin(page)).toBeVisible();
});

test("the last style asked for wins, whatever arrives first", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await addTwin(page, async (_, send) => {
    await held;
    await send();
  });
  await open(page, sky, "2027-01-09");
  await button(page, "Menu").click();
  await style(page, "twin").click();
  await expect(style(page, "twin")).toBeChecked(); // on its way
  await expect(words(page)).not.toHaveCSS("color", TWIN);
  await style(page, "Classic").click();
  await expect.poll(() => kept(page, "constellation:style")).toBe("classic");
  const arrived = page.waitForResponse("**/twin.js*");
  release();
  await arrived;
  await page.evaluate(() => import("/twin.js" as string)); // it has been read
  await expect(style(page, "Classic")).toBeChecked();
  await expect(words(page)).not.toHaveCSS("color", TWIN);
});
