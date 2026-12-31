import { expect, test, type Page } from "@playwright/test";
import { alert, begin, button, goal, heading, ink, inSky, open } from "../helpers";
import { API, comeBack, cut, isLit, light, onDisk, protect, repair, startEmpty, write } from "./helpers";

startEmpty();
const offline = "The server does not answer: your sky cannot be changed for now.";

test("a cut keeps the sky and the title being written, which is saved once the server is back", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("Piano for four hands");
  const before = onDisk();
  await cut(page);
  await comeBack(page);
  await expect(page.getByText(offline)).toBeVisible();
  await expect(inSky(page, "Piano, to do")).toBeVisible();
  await ink(page, "Title").press("Enter");
  await expect(alert(page, "The server does not answer: nothing has changed.")).toBeVisible();
  await expect(ink(page, "Title")).toHaveText("Piano for four hands");
  expect(onDisk()).toBe(before);

  await repair(page);
  await expect(page.getByText(offline)).toHaveCount(0, { timeout: 10_000 });
  await expect(ink(page, "Title")).toHaveText("Piano for four hands");
  await ink(page, "Title").press("Enter");
  await expect(heading(page)).toContainText("“Piano for four hands” has no date");
  await expect.poll(onDisk).toContain("Piano for four hands");
});

test("during a cut, a star can still be read, and is not lit", async ({ page }) => {
  write([goal("p", "Piano"), goal("c", "Cycling", { due: "2027-02-01" })]);
  await open(page);
  await expect(inSky(page, "Cycling, to do")).toBeVisible();
  const before = onDisk();
  await cut(page);
  await comeBack(page);
  await expect(page.getByText(offline)).toBeVisible();
  await inSky(page, "Cycling").click();
  await expect(heading(page)).toContainText("“Cycling” is for 1 February");
  await button(page, "Light it").click();
  await expect(alert(page, "The server does not answer: nothing has changed.")).toBeVisible();
  await expect(inSky(page, "Cycling, to do")).toBeVisible();
  expect(onDisk()).toBe(before);
});

test("a change the disk refuses leaves the screen", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await expect(begin(page)).toBeVisible();
  protect(true);
  await light(page);
  await expect(page.getByText("The server could not save what you just changed.")).toBeVisible();
  await expect(isLit(page)).toHaveCount(0);
  await expect(inSky(page, "Piano, to do")).toBeVisible();
});

test("a sky the server does not give never looks empty", async ({ page }) => {
  write([goal("p", "Piano")]);
  await page.route(API, (route) => route.fulfill({ status: 404, body: "404 page not found" }));
  await open(page);
  await expect(page.getByText("The server does not answer: your sky cannot be shown. Nothing in it was changed.")).toBeVisible();
  await expect(page.getByText("Your sky is empty")).toHaveCount(0);
  await expect(button(page, "Start from an empty sky")).toHaveCount(0);
  await button(page, "Menu").click();
  await expect(page.getByRole("group", { name: "Season" })).toBeVisible();
  for (const name of ["Export", "Import"]) await expect(button(page, name)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await repair(page);
  await expect(inSky(page, "Piano")).toBeVisible({ timeout: 10_000 });
});

const titles = () => JSON.parse(onDisk() ?? '{"goals":[]}').goals.map((g: { title: string }) => g.title);
const joined = (page: Page, title: string) => expect(page.getByText(`“${title}” is in the sky.`)).toBeVisible();
/** Requests wait until they are all refused. */
async function hold(page: Page) {
  let refuse = () => {};
  const held = new Promise<void>((done) => (refuse = done));
  await page.route(API, async (route) => {
    await held;
    await route.abort();
  });
  return refuse;
}
async function writeStar(page: Page, title: string) {
  await ink(page, "New star").fill(title);
  await ink(page, "New star").press("Enter");
}

test("stars the server did not keep come back one after the other, around the one being written", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await button(page, "New star").click();
  const refuse = await hold(page);
  for (const title of ["First idea", "Second idea"]) {
    await writeStar(page, title);
    await joined(page, title);
  }
  await ink(page, "New star").fill("Third idea");
  refuse();
  await expect(page.getByText("To write again in New star: “First idea” and “Second idea”.")).toBeVisible();
  await expect(ink(page, "New star")).toHaveText("Third idea");

  await repair(page);
  await expect(page.getByText(offline)).toHaveCount(0, { timeout: 10_000 });
  for (const [title, next] of [["Third idea", "First idea"], ["First idea", "Second idea"], ["Second idea", ""]] as const) {
    await expect(ink(page, "New star")).toHaveText(title);
    await ink(page, "New star").press("Enter");
    await joined(page, title);
    await expect(ink(page, "New star")).toHaveText(next);
  }
  await expect(page.getByText("Still to be written again")).toHaveCount(0);
  await expect.poll(titles).toEqual(["Piano", "Third idea", "First idea", "Second idea"]);
});

test("a star that was saved, though the answer got lost, is not written twice", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await button(page, "New star").click();
  await page.route(API, async (route) => {
    if (route.request().method() === "PUT") await route.fetch();
    await route.abort();
  });
  await writeStar(page, "Learn to sail");
  await expect(page.getByText(offline)).toBeVisible();
  await expect(ink(page, "New star")).toHaveText("Learn to sail");
  await repair(page);
  await expect(page.getByText(offline)).toHaveCount(0, { timeout: 10_000 });
  await expect(ink(page, "New star")).toHaveText("");
  await button(page, "Back to the sky").click();
  await expect(inSky(page, "Learn to sail")).toBeVisible();
  expect(titles()).toEqual(["Piano", "Learn to sail"]);
});

test("a star written on the page of another one also comes back, still helping it", async ({ page }) => {
  write([goal("p", "Piano")]);
  await open(page);
  await inSky(page, "Piano").click();
  await button(page, "add a star that helps it").click();
  await page.route(API, (route) => route.fulfill({ status: 500, headers: { "Sky-Version": "x" } }), { times: 1 });
  await ink(page, "A star that helps it").fill("Find a teacher");
  await ink(page, "A star that helps it").press("Enter");
  await expect(page.getByText("To write again in New star: “Find a teacher”.")).toBeVisible();
  await button(page, "New star").click();
  await ink(page, "New star").press("Enter");
  await joined(page, "Find a teacher");
  await expect.poll(() => JSON.parse(onDisk()!).goals[1]?.parentIds).toEqual(["p"]);
});
