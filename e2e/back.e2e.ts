// The Back button of the browser, and what is being written when the page goes.
import { expect, test, type Page } from "@playwright/test";
import { alert, begin, button, goal, heading, ink, inSky, kept, line, named, open, pickInMenu, sky, trip } from "./helpers";

// Where the app was opened from: Firefox has no step for the blank page it starts with.
const BEFORE = "/icon.svg";
test.beforeEach(async ({ page }) => void (await page.goto(BEFORE)));
/** With nothing left open, Back leaves the app as on any site. */
const expectToLeave = async (page: Page) => {
  await page.goBack();
  await expect(page).toHaveURL(BEFORE);
};
const again = (page: Page, title: string) => page.getByText(`To write again in New star: “${title}”.`);

test("Back closes the open star, then leaves the app", async ({ page }) => {
  await open(page, sky);
  await begin(page).click();
  await named(page, "Send the tax return").click();
  await expect(heading(page)).toBeFocused();
  await page.goBack();
  await expect(heading(page)).toHaveCount(0);
  await expect(named(page, "Send the tax return")).toBeFocused();
  await expectToLeave(page);
});

test("a star closed by its own words leaves no step behind", async ({ page }) => {
  await open(page, sky);
  for (const way of ["button", "Escape"]) {
    await inSky(page, "Piano").click();
    await expect(heading(page)).toBeVisible();
    if (way === "button") await button(page, "Back to the sky").click();
    else await page.keyboard.press("Escape");
    await expect(heading(page)).toHaveCount(0);
  }
  await expectToLeave(page);
});

test("a star opened as soon as another is closed stays open", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await expect(heading(page)).toBeVisible();
  // In the same breath, before the browser has gone back: a click of the test would come later.
  await page.evaluate(() => {
    const press = (place: string) => document.querySelector<HTMLElement>(place)!.click();
    press(".tn-voice .tn-path");
    return Promise.resolve().then(() => press("#tn-star-n-t"));
  });
  await expect(heading(page)).toContainText("Send the tax return");
  await page.waitForTimeout(300); // it stays
  await expect(heading(page)).toContainText("Send the tax return");
  await page.goBack();
  await expect(heading(page)).toHaveCount(0);
  await expect(inSky(page, "Piano")).toBeVisible();
  await expectToLeave(page);
});

test("Back goes from a star to the writing it was opened from, then to the sky", async ({ page }) => {
  await open(page, sky);
  await button(page, "New star").click();
  await ink(page, "New star").fill("Garden");
  await page.keyboard.press("Enter");
  await named(page, "Garden").click();
  await expect(heading(page)).toContainText("Garden");
  await page.goBack();
  await expect(ink(page, "New star")).toBeVisible();
  await page.goBack();
  await expect(ink(page, "New star")).toHaveCount(0);
  await expect(inSky(page, "Garden")).toBeVisible();
  await expectToLeave(page);
});

test("the first evening begins with writing: Back leaves the app, and the first star waits", async ({ page }) => {
  await open(page, []);
  await ink(page, "New star").fill("Learn to sail");
  await expectToLeave(page);
  await page.goForward();
  await expect(ink(page, "New star")).toHaveText("Learn to sail");
});

test("the button that goes forward opens nothing again, and Back still leaves", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await expect(heading(page)).toBeVisible();
  await page.goBack();
  await expect(heading(page)).toHaveCount(0);
  await page.evaluate(() => new Promise((done) => {
    let steps = 0; // forward, then back by itself
    addEventListener("popstate", () => ++steps === 2 && done(steps));
    history.forward();
  }));
  await expect(heading(page)).toHaveCount(0);
  await expect(inSky(page, "Piano")).toBeVisible();
  await expectToLeave(page);
});

test("on a phone, Back closes the page of every star", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, trip);
  await button(page, "Every star").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "Every star")).toBeFocused();
  await expectToLeave(page);
});

test("Back keeps what is written, and a refusal holds the page", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("");
  await page.goBack();
  await expect(alert(page, "Give your goal a title.")).toBeVisible();
  await expect(ink(page, "Title")).toBeFocused();
  await ink(page, "Title").fill("Piano for four hands");
  await page.goBack();
  await expect(ink(page, "Title")).toHaveCount(0);
  await expect(inSky(page, "Piano for four hands")).toBeVisible();
  await expectToLeave(page);
});

test("Back still works once the evening, or the page, has started again with a star open", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await expect(heading(page)).toBeVisible();
  await pickInMenu(page, "Français"); // the evening starts again
  await expect(button(page, "Commencer la visite")).toBeVisible();
  await inSky(page, "Piano").click();
  await expect(heading(page)).toBeVisible();
  await page.reload();
  await expect(button(page, "Commencer la visite")).toBeVisible();
  await inSky(page, "Piano").click();
  await expect(heading(page)).toBeVisible();
  await page.goBack();
  await expect(heading(page)).toHaveCount(0);
  await expect(inSky(page, "Piano")).toBeVisible();
  await expectToLeave(page);
});

test("a new star being written survives the page, as often as it goes, until it is in the sky", async ({ page }) => {
  await open(page, sky);
  await button(page, "New star").click();
  await ink(page, "New star").fill("Learn to sail");
  await page.reload();
  await expect(again(page, "Learn to sail")).toBeVisible();
  await button(page, "New star").click();
  await expect(ink(page, "New star")).toHaveText("Learn to sail");
  await ink(page, "New star").fill("Learn to sail alone");
  await page.reload();
  await expect(again(page, "Learn to sail alone")).toBeVisible();
  await button(page, "New star").click();
  await ink(page, "New star").press("Enter");
  await expect(page.getByText("“Learn to sail alone” is in the sky.")).toBeVisible();
  expect(await kept(page)).toContain("Learn to sail alone");
  await page.reload();
  await expect(begin(page)).toBeVisible();
  await expect(page.getByText("To write again")).toHaveCount(0);
});

test("so does a star written in the list, with its day, and one that helps another", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, [goal("p", "Piano")]);
  await button(page, "Every star").click();
  await ink(page, "New star").fill("Learn to sail by 20 August");
  await page.reload();
  await expect(again(page, "Learn to sail")).toBeVisible();
  await button(page, "Every star").click();
  await line(page, "Piano").click();
  await button(page, "add a star that helps it").click();
  await ink(page, "A star that helps it").fill("Find a teacher");
  await page.reload();
  await expect(page.getByText("To write again in New star: “Learn to sail” and “Find a teacher”.")).toBeVisible();
});

test("a star that was given up does not come back", async ({ page }) => {
  await open(page, sky);
  await button(page, "New star").click();
  await ink(page, "New star").fill("Learn to sail");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(begin(page)).toBeVisible();
  await expect(page.getByText("To write again")).toHaveCount(0);
});

test("with a sky from elsewhere, no star being written is kept", async ({ page }) => {
  await page.route((url) => url.pathname === "/shared.json", (route) => route.fulfill({ json: { version: 1, goals: sky } }));
  await page.goto("/?sky=/shared.json");
  await button(page, "New star").click();
  await ink(page, "New star").fill("Learn to sail");
  await page.reload();
  await expect(begin(page)).toBeVisible();
  await expect(page.getByText("To write again")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});
