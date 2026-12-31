import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  begin, button, EIGHT_WEEKS_AGO, goal, ink, inSky, kept, music, NOW, open, pickInMenu, press, seedRaw, seedVisit, sky,
  undo, VISITS,
} from "./helpers";

const unsaved = "What you change is not saved, and will be lost when you close this page.";
const importFile = async (page: Page, raw: string) => {
  const chooser = page.waitForEvent("filechooser");
  await pickInMenu(page, "Import");
  await (await chooser).setFiles({ name: "sky.json", mimeType: "application/json", buffer: Buffer.from(raw) });
};

test("a sky saved by an older version, with the places of its stars and its view, still opens and changes", async ({ page }) => {
  await seedRaw(page, `{"version":1,"goals":[
    {"id":"g","title":"Garden","due":"2027-06-01","done":false,"parentIds":[],"galaxyIds":["h"],"x":500,"y":150},
    {"id":"s","title":"Seedlings","due":null,"done":true,"doneOn":"2027-01-03","parentIds":["g"],"x":300.5,"y":350},
    {"id":"p","title":"Piano","due":null,"done":false,"parentIds":[],"x":0,"y":0}
  ],"galaxies":[{"id":"h","name":"House"}],"view":"h"}`);
  await open(page);
  await expect(inSky(page, "Garden, to do, 1 of 1")).toBeVisible();
  await expect(inSky(page, "Seedlings, done")).toBeVisible();
  await inSky(page, "Piano").click();
  await button(page, "Light it").click();
  await expect(inSky(page, "Piano, done")).toBeVisible();
  await page.reload();
  await expect(inSky(page, "Piano, done")).toBeVisible();
  await expect(inSky(page, "Garden, to do, 1 of 1")).toBeVisible();
});

test("a sky opened by its address touches neither the visits nor the sky of the browser", async ({ page }) => {
  await page.route((url) => url.pathname === "/shared.json", (route) =>
    route.fulfill({ json: { version: 1, goals: [goal("s", "Shared star")] } }));
  await page.clock.setFixedTime(NOW);
  await seedRaw(page, JSON.stringify({ version: 1, goals: sky }));
  await seedVisit(page, EIGHT_WEEKS_AGO);
  await page.goto("/?sky=/shared.json");
  const before = [await kept(page), await kept(page, VISITS)];
  await expect(begin(page)).toBeVisible();
  await expect(page.getByText(/last here|weeks have gone by/)).toHaveCount(0);
  await begin(page).click();
  await button(page, "light it").click();
  await expect(page.getByText("“Shared star” is lit.")).toBeVisible();
  await expect(page.getByText(unsaved)).toBeVisible();
  await expect(page.getByText("Piano")).toHaveCount(0);
  expect([await kept(page), await kept(page, VISITS)]).toEqual(before);
});

test("an exported sky, with what was being written, opens in an empty browser", async ({ page, browser }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("Piano for four hands");
  const download = page.waitForEvent("download");
  await pickInMenu(page, "Export");
  expect((await download).suggestedFilename()).toBe("constellation-2027-01-10.json");
  const raw = readFileSync(await (await download).path(), "utf8");
  expect(raw).toBe(await kept(page));
  expect(raw).toContain("Piano for four hands");

  const other = await browser.newPage();
  await open(other);
  await importFile(other, raw);
  await expect(inSky(other, "Piano for four hands")).toBeVisible();
  expect(await kept(other)).toBe(raw);
  await begin(other).click();
  await expect(button(other, "Leave the visit")).toBeVisible();
  await other.close();
});

test("an import replaces a sky only once it is asked twice, and can be undone", async ({ page }) => {
  await open(page, sky);
  await expect(inSky(page, "Piano")).toBeVisible();
  const before = await kept(page);
  const question = page.getByText("It has one star. Yours, which has three stars, will be deleted.");
  await importFile(page, music.replace("Piano", "Cello"));
  await expect(question).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(button(page, "Menu")).toBeFocused();
  expect(await kept(page)).toBe(before);

  await importFile(page, music.replace("Piano", "Cello"));
  await button(page, "Replace it").click();
  await expect(inSky(page, "Cello")).toBeVisible();
  await expect(inSky(page, "Piano")).toHaveCount(0);
  expect(await kept(page)).toContain("Cello");
  await undo(page).click();
  await expect(inSky(page, "Piano")).toBeVisible();
  expect(JSON.parse((await kept(page))!)).toMatchObject(JSON.parse(before!));
});

test("Escape closes the question of an import from the moment it is asked", async ({ page }) => {
  await open(page, sky);
  await expect(inSky(page, "Piano")).toBeVisible();
  // From the page itself: a key sent by the test arrives too late to show it.
  await page.evaluate(() => {
    document.addEventListener("focusin", ({ target }) => {
      const { dataset } = document.documentElement;
      if ("asked" in dataset || !(target as Element).matches("[data-speech]")) return;
      dataset["asked"] = "";
      target!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
  });
  await importFile(page, music);
  await expect(page.locator("html[data-asked]")).toBeAttached();
  await expect(begin(page)).toBeVisible();
  await expect(button(page, "Replace it")).toHaveCount(0);
});

test("a wrong file changes nothing", async ({ page }) => {
  await open(page, sky);
  await expect(inSky(page, "Piano")).toBeVisible();
  const before = await kept(page);
  await importFile(page, '{"version":1}');
  await expect(page.getByText("This file is not a sky exported from Constellation: nothing has changed.")).toBeFocused();
  await expect(button(page, "Replace it")).toHaveCount(0);
  await button(page, "Back to the sky").click();
  await expect(begin(page)).toBeVisible();
  expect(await kept(page)).toBe(before);
});

test("a sky that cannot be read can be replaced by its copy, and a shared one only exported", async ({ page }) => {
  await seedRaw(page, "{broken");
  await open(page);
  await expect(page.getByText("Your sky cannot be read")).toBeVisible();
  await button(page, "Menu").click();
  await expect(button(page, "Export")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await importFile(page, music);
  await expect(page.getByText("Yours, which cannot be read, will be permanently deleted.")).toBeVisible();
  expect(await kept(page)).toBe("{broken");
  await button(page, "Replace it").click();
  await expect(inSky(page, "Piano")).toBeVisible();
  expect(await kept(page)).toContain("Piano");

  await page.route("/music.json", (route) => route.fulfill({ body: music }));
  await page.goto("/?sky=/music.json");
  await button(page, "Menu").click();
  await expect(button(page, "Export")).toBeVisible();
  await expect(button(page, "Import")).toHaveCount(0);
});

test("a sky that cannot be read is only left behind once it is asked twice", async ({ page }) => {
  await seedRaw(page, "certainly not a sky");
  await open(page);
  await expect(page.getByText("Your sky cannot be read, so it cannot be shown. Nothing in it was changed.")).toBeVisible();
  for (const name of ["New star", "Every star"]) await expect(button(page, name)).toHaveCount(0);
  const [question, start] = [page.getByText("It will permanently replace the one that cannot be read."), button(page, "Start from an empty sky")];
  await press(page, start);
  await expect(question).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await press(page, start);
  await expect(question).toBeFocused();
  expect(await kept(page)).toBe("certainly not a sky");

  await press(page, start);
  await expect(page.getByText("Your sky is empty.")).toBeVisible();
  expect(await kept(page)).toBe('{"version":1,"goals":[]}');
  await expect(ink(page, "New star")).toBeFocused();
  await page.keyboard.type("Start again");
  await page.keyboard.press("Enter");
  await expect(page.getByText("“Start again” is in the sky.")).toBeVisible();
});

test("what a full storage does not keep is told, and can be taken away in a copy", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (this === window.localStorage) throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await open(page);
  await ink(page, "New star").fill("Never kept");
  await page.keyboard.press("Enter");
  await expect(page.getByText(unsaved)).toBeVisible();
  const download = page.waitForEvent("download");
  await button(page, "Take a copy").click();
  expect((await download).suggestedFilename()).toBe("constellation-2027-01-10.json");
  expect(readFileSync(await (await download).path(), "utf8")).toContain("Never kept");
});

test("without any storage, the page opens, says so, and still takes a star", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await open(page);
  await expect(page.getByText(unsaved)).toBeVisible();
  await ink(page, "New star").fill("In memory only");
  await page.keyboard.press("Enter");
  await expect(inSky(page, "In memory only")).toBeVisible();
  await expect(page.getByText(unsaved)).toBeVisible();
});

test("the address of a file that cannot be opened is told, and offers nothing in its place", async ({ page }) => {
  await open(page);
  await page.goto("/?sky=/nowhere.json");
  await expect(page.getByText(/^This sky cannot be opened/)).toBeVisible();
  await expect(button(page, "Start from an empty sky")).toHaveCount(0);
  await button(page, "Menu").click();
  await expect(page.getByRole("group", { name: "Season" })).toBeVisible();
  for (const name of ["Export", "Import"]) await expect(button(page, name)).toHaveCount(0);
});

test("the menu says which build this is and where its code lives, and Escape closes only that", async ({ page }) => {
  await open(page, sky);
  await button(page, "New star").click();
  await press(page, button(page, "Menu")); // by keyboard: Safari gives no focus to a button that is clicked
  await press(page, button(page, "About"));
  const about = page.getByRole("dialog", { name: "Constellation" });
  const source = about.getByRole("link", { name: "Source code on GitHub" });
  await expect(about).toContainText(/(Build \S+, of|Built outside the CI, on) \d+ \w+ \d{4}\./);
  await expect(source).toHaveAttribute("href", "https://github.com/fwoelffel/constellation");
  await expect(source).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(about).toBeHidden();
  await expect(button(page, "Menu")).toBeFocused();
  await expect(ink(page, "New star")).toBeVisible(); // the page behind stays

  await pickInMenu(page, "About");
  await about.getByRole("button", { name: "Close" }).click();
  await expect(about).toBeHidden();
});
