import { expect, test, type Page } from "@playwright/test";
import { alert, button, create, goal, ink, inSky, kept, openTonight } from "../helpers";
import { API, comeBack, cut, onDisk, repair, startEmpty, visit, write } from "./helpers";

startEmpty();
const outdated = "Your sky has changed on another device. What you just changed was not saved: do it again.";
const offline = "The server is out of reach: your sky cannot be changed for now.";
const isLit = (page: Page) => page.getByText("“Piano” is lit.");

/** Another device writes a star; what the file holds then. */
async function addElsewhere(page: Page, title: string) {
  const phone = await page.context().browser()!.newPage();
  await visit(phone);
  await create(phone, title);
  await expect.poll(onDisk).toContain(title);
  await phone.close();
  return onDisk();
}

async function light(page: Page) {
  await button(page, "Begin the visit").click();
  await button(page, "light it").click();
}

test("a star lit from the sentence is written to the file, and not in the browser", async ({ page }) => {
  write([goal("p", "Piano", 200, 300)]);
  await openTonight(page);
  await light(page);
  await expect(isLit(page)).toBeVisible();
  await expect.poll(onDisk).toContain('"done":true');
  expect(await kept(page)).toBeNull();
});

test("a change made on an old sky is refused, told, and overwrites nothing", async ({ page }) => {
  write([goal("p", "Piano", 200, 300)]);
  await openTonight(page);
  await expect(button(page, "Begin the visit")).toBeVisible();
  const before = await addElsewhere(page, "Cycling");

  await light(page);
  await expect(page.getByText(outdated)).toBeVisible();
  await expect(isLit(page)).toHaveCount(0);
  await expect(button(page, "Undo")).toHaveCount(0);
  await expect(inSky(page, "Piano, to do")).toBeVisible();
  expect(onDisk()).toBe(before);
});

test("undo does not overwrite what another device wrote meanwhile", async ({ page }) => {
  write([goal("p", "Piano", 200, 300)]);
  await openTonight(page);
  await light(page);
  await expect(isLit(page)).toBeVisible();
  await expect.poll(onDisk).toContain('"done":true');
  const before = await addElsewhere(page, "Cycling");

  await button(page, "Undo").click();
  await expect(page.getByText(outdated)).toBeVisible();
  await expect(page.getByText("is as it was.")).toHaveCount(0);
  await expect(inSky(page, "Piano, done")).toBeVisible();
  expect(onDisk()).toBe(before);
});

test("a cut keeps the sky and the title being written, which is saved once the server is back", async ({ page }) => {
  write([goal("p", "Piano", 200, 300)]);
  await openTonight(page);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("Piano for four hands");
  const before = onDisk();
  await cut(page);
  await comeBack(page);
  await expect(page.getByText(offline)).toBeVisible();
  await expect(inSky(page, "Piano, to do")).toBeVisible();
  await ink(page, "Title").press("Enter");
  await expect(alert(page, "The server is out of reach, so nothing has changed.")).toBeVisible();
  await expect(ink(page, "Title")).toHaveText("Piano for four hands");
  expect(onDisk()).toBe(before);

  await repair(page);
  await expect(page.getByText(offline)).toHaveCount(0, { timeout: 10_000 });
  await expect(ink(page, "Title")).toHaveText("Piano for four hands");
  await ink(page, "Title").press("Enter");
  await expect(page.getByRole("heading")).toContainText("“Piano for four hands” has no date");
  await expect.poll(onDisk).toContain("Piano for four hands");
});

const titles = () => JSON.parse(onDisk() ?? '{"goals":[]}').goals.map((g: { title: string }) => g.title);
const joined = (page: Page, title: string) => expect(page.getByText(`“${title}” has joined the sky.`)).toBeVisible();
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
  write([goal("p", "Piano", 200, 300)]);
  await openTonight(page);
  await button(page, "New star").click();
  const refuse = await hold(page);
  for (const title of ["First idea", "Second idea"]) {
    await writeStar(page, title);
    await joined(page, title);
  }
  await ink(page, "New star").fill("Third idea");
  refuse();
  await expect(page.getByText("Still to be written again, in New star: “First idea” and “Second idea”.")).toBeVisible();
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
  write([goal("p", "Piano", 200, 300)]);
  await openTonight(page);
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
  write([goal("p", "Piano", 200, 300)]);
  await openTonight(page);
  await inSky(page, "Piano").click();
  await button(page, "add a star that helps it").click();
  await page.route(API, (route) => route.fulfill({ status: 500, headers: { "Sky-Version": "x" } }), { times: 1 });
  await ink(page, "A star that helps it").fill("Find a teacher");
  await ink(page, "A star that helps it").press("Enter");
  await expect(page.getByText("Still to be written again, in New star: “Find a teacher”.")).toBeVisible();
  await button(page, "New star").click();
  await ink(page, "New star").press("Enter");
  await joined(page, "Find a teacher");
  await expect.poll(() => JSON.parse(onDisk()!).goals[1]?.parentIds).toEqual(["p"]);
});
