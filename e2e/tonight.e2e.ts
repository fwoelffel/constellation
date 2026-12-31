import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  alert, button, goal, ink, inSky, KEY, kept, named, NOW, open, openTonight, seedRaw, seedVisit, star, titleField, VISITS,
  type StoredGoal,
} from "./helpers";

const EIGHT_WEEKS_AGO = "2026-11-15";
const NEXT_DAY = new Date("2027-01-11T08:00:00+01:00");
const sky = [
  goal("b", "Finish the book", 200, 300, { done: true, doneOn: "2026-12-20", markedOn: "2026-12-20" }),
  goal("t", "Send the tax return", 600, 300, { due: "2026-12-15" }),
  goal("p", "Piano", 1000, 300),
];
const absence = "You were last here on 15 November 2026. Eight weeks have gone by.";
const theReturn =
  `${absence} “Finish the book” lit up on 20 December 2026, while you were away. The date of “Send the tax return” has passed.`;
const yesterday = (page: Page) => page.getByText("You were here yesterday.");
const begin = (page: Page) => button(page, "Begin the visit");
const undo = (page: Page) => button(page, "Undo").first();

/** Every star, beside the sky on a wide window. */
const index = (page: Page) => page.getByRole("region", { name: /^Every star/ });

/** The page is seen again, as when an installed app is brought back. */
const seeAgain = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));

test("the return tells the absence, what lit up and what passed, all day long", async ({ page }) => {
  await openTonight(page, sky, EIGHT_WEEKS_AGO);
  await expect(page.getByText("The nights go by:")).toBeVisible();
  await expect(page.getByText(theReturn)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("The nights go by:")).toHaveCount(0);

  await page.reload();
  await expect(page.getByText(theReturn)).toBeVisible();
  await page.clock.setFixedTime(NEXT_DAY);
  await page.reload();
  await expect(yesterday(page)).toBeVisible();
  await expect(page.getByText("while you were away")).toHaveCount(0);
});

test("a visit where nothing is changed leaves the saved sky as it was, to the byte", async ({ page }) => {
  await openTonight(page, sky, EIGHT_WEEKS_AGO);
  const before = await kept(page);
  await begin(page).click();
  await named(page, "Finish the book").click();
  await button(page, "Back to the sky").click();
  await button(page, "Next: Send the tax return").click();
  await expect(page.locator("[data-speech]")).toBeFocused(); // or it would take the focus back before the key
  await button(page, "another day").press("Enter"); // a click would open the calendar of the browser, which takes Escape
  await page.keyboard.press("Escape");
  await button(page, "Back to the sky").click();
  await button(page, "Every star").click();
  await backToTheSky(page).click();
  await button(page, "And the last one").click();
  await button(page, "End the visit").click();
  await expect(page.getByText("One star shines, one more than on your last visit.")).toBeVisible();
  expect(await kept(page)).toBe(before);
});

test("a sky opened by its address touches neither the visits nor the sky of the browser", async ({ page }) => {
  await page.route((url) => url.pathname === "/shared.json", (route) =>
    route.fulfill({ json: { version: 1, goals: [goal("s", "Shared star", 200, 300)] } }));
  await page.clock.setFixedTime(NOW);
  await seedRaw(page, JSON.stringify({ version: 1, goals: sky }));
  await seedVisit(page, EIGHT_WEEKS_AGO);
  await page.goto("/?tonight&sky=/shared.json");
  const before = [await kept(page), await kept(page, VISITS)];
  await expect(begin(page)).toBeVisible();
  await expect(page.getByText(/last here|weeks have gone by/)).toHaveCount(0);
  await begin(page).click();
  await button(page, "light it").click();
  await expect(page.getByText("“Shared star” is lit.")).toBeVisible();
  await expect(page.getByText("Piano")).toHaveCount(0);
  expect([await kept(page), await kept(page, VISITS)]).toEqual(before);
});

test("without ?tonight, or read only, the current interface answers and notes the visit", async ({ page }) => {
  await seedVisit(page, EIGHT_WEEKS_AGO);
  await open(page, sky);
  await expect(button(page, "New goal")).toBeVisible();
  await expect(star(page, "Piano")).toBeVisible();
  expect(JSON.parse((await kept(page, VISITS))!)).toEqual({ day: "2027-01-10", before: EIGHT_WEEKS_AGO });

  await page.goto("/?tonight&readonly=true");
  await expect(star(page, "Piano")).toBeVisible();
  await expect(button(page, "New goal")).toHaveCount(0);
  await expect(begin(page)).toHaveCount(0);
});

test("left open until another day, it tells the return again and keeps what is being written", async ({ page }) => {
  await openTonight(page, sky);
  await button(page, "New star").click();
  await ink(page, "New star").fill("Written late");
  await page.clock.setFixedTime(NEXT_DAY);
  await seeAgain(page);
  await expect(yesterday(page)).toBeVisible();
  expect((await kept(page))!.match(/"title":"Written late"/g)).toHaveLength(1);
  expect(JSON.parse((await kept(page, VISITS))!)).toEqual({ day: "2027-01-11", before: "2027-01-10" });

  // What cannot be kept holds the page where it is.
  await button(page, "New star").click();
  await expect(ink(page, "New star")).toHaveText("");
  await ink(page, "New star").fill("x".repeat(300));
  await page.clock.setFixedTime(new Date("2027-01-12T08:00:00+01:00"));
  await seeAgain(page);
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await expect(ink(page, "New star")).toHaveText("x".repeat(300));
});

test("a star is lit from the sentence, and undone with its journal", async ({ page }) => {
  await openTonight(page, [goal("c", "Give a concert", 200, 300), goal("l", "Learn a piece", 200, 500, { parentIds: ["c"] })]);
  // A first change, so that the saved sky has a journal, in the words of the app.
  await button(page, "New star").click();
  await ink(page, "New star").fill("Garden");
  await page.keyboard.press("Enter");
  await expect(page.getByText("“Garden” is in the sky.")).toBeVisible();
  await button(page, "Back to the sky").click();
  const before = await kept(page);
  expect(JSON.parse(before!).journal).not.toHaveLength(0);

  await begin(page).click();
  await expect(page.getByText("“Give a concert” is one star away from lighting up.")).toBeVisible();
  await button(page, "Light it").click();
  await expect(page.getByText("“Learn a piece” is lit. The light climbs to “Give a concert”, and it lights up too.")).toBeVisible();
  await expect(inSky(page, "Give a concert, done")).toBeVisible();
  expect(JSON.parse((await kept(page))!).goals.filter((g: { done: boolean }) => g.done)).toHaveLength(2);

  // Later, the journal would note the way back as one more change.
  await page.clock.setFixedTime(new Date(NOW.getTime() + 30 * 60_000));
  await undo(page).click();
  await expect(page.getByText("Undone: “Learn a piece” is as it was.")).toBeVisible();
  expect(await kept(page)).toBe(before);
});

test("the first evening writes star after star, found again later", async ({ page }) => {
  await openTonight(page);
  await expect(page.getByText("Your sky is empty.")).toBeVisible();
  await expect(ink(page, "New star")).toBeFocused();
  await page.keyboard.type("Learn the piano");
  await page.keyboard.press("Enter");
  await expect(page.getByText("“Learn the piano” is in the sky.")).toBeVisible();
  await expect(ink(page, "New star")).toBeFocused();
  await expect(ink(page, "New star")).toHaveText("");
  await page.keyboard.type("Run ten kilometres");
  await button(page, "some day").click();
  await page.getByLabel("Its day", { exact: true }).fill("2027-04-02");
  await button(page, "Keep this day").click();
  await button(page, "Put it in the sky").click();
  await expect(page.getByText("“Run ten kilometres” is in the sky.")).toBeVisible();
  await button(page, "That is all for tonight").click();
  await expect(page.getByText("“Learn the piano” and “Run ten kilometres” are new in the sky.")).toBeVisible();

  await page.reload();
  await button(page, "Every star").click();
  const list = page.getByRole("region", { name: "Every star, 0 of 2 lit" });
  await expect(list.getByRole("button", { name: /^Learn the piano/ })).toBeVisible();
  await expect(list.getByRole("button", { name: /^Run ten kilometres.*2 April/ })).toBeVisible();
});

test("a star page changes its title and its day; a refusal keeps the text, and Escape gives it up", async ({ page }) => {
  await openTonight(page, sky);
  await inSky(page, "Piano").click();
  const heading = page.getByRole("heading", { level: 2 });
  await button(page, "Piano").click();
  await ink(page, "Title").fill("Piano for four hands");
  await page.keyboard.press("Enter");
  await expect(heading).toContainText("“Piano for four hands” has no date");
  await button(page, "no date").click();
  await page.getByLabel("Its day", { exact: true }).fill("2027-04-02");
  await button(page, "Keep this day").click();
  await expect(heading).toContainText("“Piano for four hands” is for 2 April");
  const saved = await kept(page);
  expect(saved).toContain('"title":"Piano for four hands","due":"2027-04-02"');

  await button(page, "Piano for four hands").click();
  await ink(page, "Title").fill("y".repeat(300));
  await page.keyboard.press("Enter");
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await expect(ink(page, "Title")).toHaveText("y".repeat(300));
  await expect(ink(page, "Title")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(alert(page, /./)).toHaveCount(0);
  await expect(button(page, "Piano for four hands")).toBeFocused();
  expect(await kept(page)).toBe(saved);
});

/** Reaches a control with Tab only. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    // Without its toolbars, Firefox goes round the end of the page: the other way reaches the rest.
    await page.keyboard.press(i < 30 ? "Tab" : "Shift+Tab");
  }
  throw new Error(`not reachable with Tab: ${target}`);
}

test("the visit goes from start to end with the keyboard only", async ({ page }) => {
  await openTonight(page, sky, EIGHT_WEEKS_AGO);
  await tabTo(page, begin(page));
  await page.keyboard.press("Enter");
  const news = page.getByText("“Finish the book” lit up on 20 December 2026, while you were away.");
  await expect(news).toBeFocused(); // screen readers go on from there
  await page.keyboard.press("ArrowRight");
  const late = page.getByText("“Send the tax return” was for 15 December 2026.");
  await expect(late).toBeFocused();

  await tabTo(page, button(page, "Light it"));
  await page.keyboard.press("Space");
  await expect(page.getByText("“Send the tax return” is lit.")).toBeFocused();
  await tabTo(page, named(page, "Send the tax return"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 2 })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(named(page, "Send the tax return")).toBeFocused();

  await page.keyboard.press("i");
  await expect(page.getByRole("region", { name: "Every star, 2 of 3 lit" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(index(page)).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("“Piano” has no date.")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("“Send the tax return” is lit. In the valley, you can now see")).toBeFocused();
});

test("“Reduce motion” shows no night going by, and everything at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const seen = window as unknown as { nights: boolean };
    seen.nights = false;
    new MutationObserver(() => {
      seen.nights ||= document.body?.textContent.includes("The nights go by") ?? false;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  /** Nothing moves, and no words are still on their way. */
  const expectStill = async () => {
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    const pale = await page.locator("main p, main nav button").evaluateAll((all) =>
      all.filter((e) => getComputedStyle(e).visibility !== "visible" || getComputedStyle(e).opacity !== "1").map((e) => e.textContent));
    expect(pale).toEqual([]);
  };
  await openTonight(page, sky, EIGHT_WEEKS_AGO);
  await expect(page.getByText(theReturn)).toBeVisible();
  await expectStill();
  await begin(page).click();
  await button(page, "Next: Send the tax return").click();
  await button(page, "Light it").click();
  await expect(page.getByText("“Send the tax return” is lit.")).toBeVisible();
  await expectStill();
  expect(await page.evaluate(() => (window as unknown as { nights: boolean }).nights)).toBe(false);
});

test("nothing is asked of another site, not even the typeface", async ({ page, baseURL }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  await openTonight(page, sky);
  await begin(page).click();
  await button(page, "Every star").click();
  await expect(index(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(asked.filter((url) => /averia.*woff2/.test(url))).not.toHaveLength(0);
  expect(asked.filter((url) => !/^(data|blob):/.test(url) && new URL(url).origin !== baseURL)).toEqual([]);
});

/** Another tab rewrites the stored sky. */
async function elsewhere(page: Page, rewrite: (sky: string) => string) {
  const tab = await page.context().newPage();
  await tab.goto("/icon.svg");
  const next = rewrite((await kept(tab))!);
  await tab.evaluate(([key, value]) => localStorage.setItem(key!, value!), [KEY, next]);
  await tab.close();
}
const music = JSON.stringify({ version: 1, goals: [goal("p", "Piano", 200, 300, { due: "2027-06-01" })], galaxies: [{ id: "m", name: "Music" }] });
const backToTheSky = (page: Page) => index(page).getByRole("button", { name: "Back to the sky" });

test("words opened and left as they were do not undo a change made in another tab", async ({ page }) => {
  await seedRaw(page, music);
  await openTonight(page);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await expect(ink(page, "Title")).toBeFocused();
  await elsewhere(page, (sky) => sky.replace("Piano", "Cello"));
  await expect(inSky(page, "Cello")).toBeVisible();
  await button(page, "Every star").click();
  await expect(index(page).getByRole("button", { name: /^Cello/ })).toBeVisible();
  expect(await kept(page)).toContain("Cello");

  await button(page, "Music").click();
  await elsewhere(page, (sky) => sky.replace("Music", "Songs"));
  await expect(page.getByText("Songs")).toHaveCount(0); // its field is open
  await backToTheSky(page).click();
  await expect(index(page)).toHaveCount(0);
  expect(await kept(page)).toContain("Songs");

  await inSky(page, "Cello").click();
  await button(page, "1 June").press("Enter");
  await elsewhere(page, (sky) => sky.replace("2027-06-01", "2027-08-01"));
  await button(page, "Every star").click();
  await expect(index(page).getByRole("button", { name: /^Cello.*1 August/ })).toBeVisible();
  expect(await kept(page)).toContain("2027-08-01");
});

test("a galaxy removed in another tab while it is being renamed does not hold the page", async ({ page }) => {
  await seedRaw(page, music);
  await openTonight(page);
  await button(page, "Every star").click();
  await button(page, "Music").click();
  await ink(page, "Name of the galaxy").fill("Music and dance");
  await elsewhere(page, (sky) => sky.replace(/"galaxies":\[.*?\]/, '"galaxies":[]'));
  await expect(ink(page, "Name of the galaxy")).toHaveCount(0);
  await backToTheSky(page).click();
  await expect(index(page)).toHaveCount(0);
});

test("words being written survive the star or the sky they were written on", async ({ page }) => {
  await openTonight(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "add one that helps it").click();
  await ink(page, "A star that helps it").fill("Find a teacher");
  await elsewhere(page, (raw) => JSON.stringify({ version: 1, goals: JSON.parse(raw).goals.slice(0, 2) }));
  await expect(page.getByText("To write again in New star: “Find a teacher”.")).toBeVisible();
  await button(page, "New star").click();
  await expect(ink(page, "New star")).toHaveText("Find a teacher");

  await ink(page, "New star").press("Enter");
  await expect(page.getByText("“Find a teacher” is in the sky.")).toBeVisible();
  await ink(page, "New star").fill("Tune it");
  const good = (await kept(page))!;
  await elsewhere(page, () => "{");
  await expect(page.getByText("Your sky cannot be read")).toBeVisible();
  await elsewhere(page, () => good);
  await button(page, "New star").click();
  await expect(ink(page, "New star")).toHaveText("Tune it");
});

test("a title being written is kept when the page is hidden, as a phone may then close it", async ({ page }) => {
  await openTonight(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("Piano for four hands");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(ink(page, "Title")).toHaveText("Piano for four hands"); // still open
  expect(await kept(page)).toContain("Piano for four hands");
});

async function openLightUpDay(page: Page) {
  await button(page, "Details").click();
  await expect(page.locator("[data-rest]")).toBeFocused();
  await button(page, "on a day to come").press("Enter");
}

test("a refused entry can be given up without a keyboard", async ({ page }) => {
  await openTonight(page, sky);
  const tooLong = "y".repeat(300);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill(tooLong);
  await button(page, "Every star").click();
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await button(page, "Leave it as it was").click();
  await expect(alert(page, /./)).toHaveCount(0);
  await expect(button(page, "Piano")).toBeFocused();

  await button(page, "New star").click();
  await ink(page, "New star").fill(tooLong);
  await button(page, "Back to the sky").click();
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await button(page, "Give it up").click();
  await expect(alert(page, /./)).toHaveCount(0);
  await expect(ink(page, "New star")).toHaveText("");
  await button(page, "Back to the sky").click();
  await expect(ink(page, "New star")).toHaveCount(0);
});

test("a link of a refusal does what it says, and keeps once the star being written", async ({ page }) => {
  await openTonight(page, [
    goal("p", "Parent", 200, 300, { synced: true }),
    goal("k", "Kid", 200, 500, { parentIds: ["p"], failed: true }),
    goal("l", "Lad", 400, 500, { parentIds: ["p"] }),
  ]);
  await inSky(page, "Parent").click();
  await openLightUpDay(page);
  await page.getByLabel("The day it lights up").fill("2027-01-10");
  await button(page, "Keep this day").click();
  await expect(alert(page, "“Parent” cannot be lit while “Kid” has failed.")).toBeVisible();
  await button(page, "Try it again").click();
  await expect(page.getByText("“Kid” is to do again.")).toBeVisible();
  await expect(alert(page, /./)).toHaveCount(0);

  await button(page, "Every star").click();
  await index(page).getByRole("button", { name: /^Kid/ }).click();
  await button(page, "Add a star that helps it").click();
  await ink(page, "A star that helps it").fill("Extra");
  await page.getByLabel("a star already there").selectOption("p");
  await button(page, "Unlink them").click();
  await expect(page.getByText("“Kid” no longer helps “Parent”.")).toBeVisible();
  expect(JSON.parse((await kept(page))!).goals.map((g: { title: string }) => g.title)).toEqual(["Parent", "Kid", "Lad", "Extra"]);
});

test("a past day kept for a dark star lights it, even the one it had before", async ({ page }) => {
  await openTonight(page, [goal("p", "Piano", 200, 300, { doneOn: "2027-01-02" })]);
  await inSky(page, "Piano").click();
  await openLightUpDay(page);
  await expect(page.getByRole("heading", { level: 2 })).toContainText("will light itself on a day to choose");
  await page.getByLabel("The day it lights up").fill("2027-01-02");
  await button(page, "Keep this day").click();
  await expect(inSky(page, "Piano, done")).toBeVisible();
});

test("the nights since the last visit only go by when the evening begins", async ({ page }) => {
  await openTonight(page, undefined, EIGHT_WEEKS_AGO);
  await ink(page, "New star").fill("Learn the piano");
  await button(page, "some day").press("Enter");
  await page.getByLabel("Its day", { exact: true }).fill("2027-02-01");
  await button(page, "Keep this day").click();
  await button(page, "Put it in the sky").click();
  await expect(inSky(page, "Learn the piano")).toBeVisible();
  const places = await inSky(page, "Learn the piano").evaluate(async (star) => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      seen.add((star as HTMLElement).style.transform);
      await new Promise((done) => setTimeout(done, 100));
    }
    return [...seen];
  });
  expect(places).toHaveLength(1);
});

test("the last words count the stars lit earlier the same evening", async ({ page }) => {
  await openTonight(page, sky, EIGHT_WEEKS_AGO);
  await inSky(page, "Piano").click();
  await button(page, "Light it").click();
  await expect(page.getByText("“Piano” is lit")).toBeVisible();
  await page.reload();
  await button(page, "Look around on my own").click();
  await button(page, "The whole sky").click();
  await expect(page.getByText("Two stars shine, two more than on your last visit.")).toBeVisible();
});

test("looking around with the arrow keys gives the focus to each new sentence", async ({ page }) => {
  await openTonight(page, [goal("a", "Alpha", 200, 300), goal("a1", "One", 200, 500, { parentIds: ["a"] }),
    goal("b", "Beta", 900, 300), goal("b1", "Two", 900, 500, { parentIds: ["b"] })]);
  await tabTo(page, button(page, "Look around on my own"));
  await page.keyboard.press("Enter");
  const words = page.locator("[data-speech]");
  await expect(words).toContainText("Alpha");
  await expect(words).toBeFocused();
  for (let i = 0; i < 6 && !(await words.textContent())!.includes("Beta"); i++) await page.keyboard.press("ArrowRight");
  await expect(words).toContainText("Beta");
  await expect(words).toBeFocused();
});

test("the sky turns under the hand, and rests on one constellation only", async ({ page }) => {
  await openTonight(page, [goal("a", "Alpha", 200, 300), goal("a1", "One", 200, 500, { parentIds: ["a"] }),
    goal("b", "Beta", 900, 300), goal("b1", "Two", 900, 500, { parentIds: ["b"] })]);
  await button(page, "Look around on my own").click();
  const [alpha, beta, trails] = [inSky(page, "Alpha"), inSky(page, "Beta"), page.locator(".tn-trails")];
  await expect(alpha).toBeInViewport();
  await expect(beta).not.toBeInViewport();
  await expect(trails).toBeHidden();

  await page.mouse.move(1100, 120);
  await page.mouse.down();
  await page.mouse.move(300, 120, { steps: 8 });
  await expect(trails).toBeVisible();
  await page.mouse.up();
  await expect(trails).toBeHidden();
  await expect(beta).toBeInViewport();
  await expect(alpha).not.toBeInViewport();

  // The whole sky, asked for on the way, does not keep the trails.
  await page.keyboard.press("ArrowLeft");
  await expect(trails).toBeVisible();
  await button(page, "The whole sky").click();
  await expect(trails).toBeHidden();
  await button(page, "Look around").click();
  await expect(alpha).toBeInViewport();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("ArrowRight");
  await expect(beta).toBeInViewport();
  await expect(trails).toBeHidden();
  await expect(alpha).not.toBeInViewport();
});

test("a drag faster than the screen rests, and speaks, where it lets go", async ({ page }) => {
  await openTonight(page, [goal("a", "Alpha", 200, 300), goal("a1", "One", 200, 500, { parentIds: ["a"] }),
    goal("b", "Beta", 900, 300), goal("b1", "Two", 900, 500, { parentIds: ["b"] })]);
  await button(page, "Look around on my own").click();
  const [alpha, beta, words] = [inSky(page, "Alpha"), inSky(page, "Beta"), page.locator("[data-speech]")];
  await expect(alpha).toBeInViewport();
  await expect(beta).not.toBeInViewport();

  /** All in one task: nothing is drawn between the press and the release. */
  const flick = (...xs: number[]) =>
    page.evaluate((path) => {
      Element.prototype.setPointerCapture = () => {}; // it refuses a pointer made up here
      const under = document.elementFromPoint(path[0]!, 120)!;
      const send = (type: string, clientX: number, button: number, buttons: number) =>
        under.dispatchEvent(new PointerEvent(type,
          { bubbles: true, pointerType: "mouse", pointerId: 1, isPrimary: true, clientX, clientY: 120, button, buttons }));
      send("pointerdown", path[0]!, 0, 1);
      for (const x of path.slice(1)) send("pointermove", x, -1, 1);
      send("pointerup", path.at(-1)!, 0, 0);
    }, xs);

  await flick(1100, 700, 300, 700, 1090); // there and back
  await expect(page.locator(".tn-trails")).toBeHidden();
  await expect(words).toContainText("Alpha");
  await expect(alpha).toBeInViewport();
  await expect(beta).not.toBeInViewport();

  await flick(1100, 1000, 900, 800, 700, 600, 500, 400, 300);
  await expect(beta).toBeInViewport();
  await expect(alpha).not.toBeInViewport();
  await expect(words).toContainText("Beta");
});

test("a day far ahead is in the name of its star, and a long word stays on the page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTonight(page, [goal("a", "https://www.example.org/courses/italian-for-beginners", 200, 300, { due: "2027-10-17" }),
    goal("b", "Donaudampfschifffahrtselektrizitätenhauptbetriebswerk", 900, 300, { due: "2027-01-12" }),
    goal("c", "w".repeat(50), 1500, 300, { due: "2027-01-13" })]);
  await expect(inSky(page, "https").and(page.getByRole("button", { name: /for 17 October/ }))).toBeVisible();
  const spill = () => page.locator(".tn-voice").evaluate((voice) => voice.scrollWidth - voice.clientWidth);
  expect(await spill()).toBe(0);
  await begin(page).click();
  await expect(page.getByRole("heading", { name: "Stars on their own" })).toBeVisible();
  expect(await spill()).toBe(0);
});

test("in a very low window, a name without room waits rather than cover another one", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.clock.setFixedTime(new Date("2027-05-15T21:00:00+02:00"));
  await seedRaw(page, readFileSync("docs/demo-sky.json", "utf8"));
  await page.goto("/?tonight");
  await begin(page).click();
  await expect(page.getByText("Done already?")).toBeVisible();
  const clashes = await page.locator(".tn-scene:not([inert]) .tn-star:not([data-quiet], [data-away]) .tn-label").evaluateAll((labels) => {
    const boxes = labels.map((label) => [label.textContent, label.getBoundingClientRect()] as const);
    return boxes.flatMap(([a, p], i) => boxes.slice(i + 1).flatMap(([b, q]) =>
      p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1 ? [`${a} / ${b}`] : []));
  });
  expect(clashes).toEqual([]);
});

const pickInMenu = async (page: Page, name: string) => {
  await button(page, "Menu").click();
  await button(page, name).click();
};
const importFile = async (page: Page, raw: string) => {
  const chooser = page.waitForEvent("filechooser");
  await pickInMenu(page, "Import");
  await (await chooser).setFiles({ name: "sky.json", mimeType: "application/json", buffer: Buffer.from(raw) });
};

test("an exported sky, with what was being written, opens in an empty browser", async ({ page, browser }) => {
  await openTonight(page, sky);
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
  await openTonight(other);
  await importFile(other, raw);
  await expect(inSky(other, "Piano for four hands")).toBeVisible();
  expect(await kept(other)).toBe(raw);
  await begin(other).click();
  await expect(button(other, "Leave the visit")).toBeVisible();
  await other.close();
});

test("an import replaces a sky only once it is asked twice, and can be undone", async ({ page }) => {
  await openTonight(page, sky);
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
  expect(JSON.parse((await kept(page))!)).toEqual(JSON.parse(before!));
});

test("Escape closes the question of an import from the moment it is asked", async ({ page }) => {
  await openTonight(page, sky);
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
  await openTonight(page, sky);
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
  await openTonight(page);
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
  await page.goto("/?tonight&sky=/music.json");
  await button(page, "Menu").click();
  await expect(button(page, "Export")).toBeVisible();
  await expect(button(page, "Import")).toHaveCount(0);
});

test("the menu of each interface leads to the other, with what is being written and what is not saved", async ({ page }) => {
  await page.route("/music.json", (route) => route.fulfill({ body: music }));
  await page.clock.setFixedTime(NOW);
  await page.goto("/?sky=/music.json");
  const barHeight = async () => (await page.locator(".top-bar").boundingBox())!.height;
  const before = await barHeight();
  await star(page, "Piano").click();
  await titleField(page).fill("Violin");
  await pickInMenu(page, "Tonight view");
  await expect(inSky(page, "Violin")).toBeVisible();
  await expect(page.locator("[data-speech]")).toBeFocused();
  expect(new URL(page.url()).searchParams.has("tonight")).toBe(true);

  await inSky(page, "Violin").click();
  await button(page, "Violin").click();
  await ink(page, "Title").fill("Cello");
  await pickInMenu(page, "Classic view");
  await expect(star(page, "Cello")).toBeVisible();
  await expect(button(page, "Menu")).toBeFocused();
  expect(await barHeight()).toBe(before); // each has its own style sheet
  expect(new URL(page.url()).search).toBe("?sky=%2Fmusic.json");

  await pickInMenu(page, "Read only");
  await button(page, "Menu").click();
  await expect(button(page, "Tonight view")).toHaveCount(0);
});

test("the interface chosen in the menu is the one of the next visits, unless the address asks for the other", async ({ page }) => {
  await open(page, sky);
  await pickInMenu(page, "Tonight view");
  await expect(begin(page)).toBeVisible();
  await page.goto("/");
  await expect(begin(page)).toBeVisible();
  for (const address of ["/?tonight=false", "/?readonly=true"]) {
    await page.goto(address);
    await expect(star(page, "Piano")).toBeVisible();
    await expect(begin(page)).toHaveCount(0);
  }

  await page.goto("/");
  await pickInMenu(page, "Classic view");
  await expect(star(page, "Piano")).toBeVisible();
  await page.goto("/");
  await expect(button(page, "New goal")).toBeVisible();
  await expect(begin(page)).toHaveCount(0);
});

test("the season turns with the days: the old one fades, then goes; “Reduce motion” changes it at once", async ({ page }) => {
  const days = page.getByRole("slider", { name: "Let the days pass" });
  const season = (name: string) => page.locator(`.tn-visit[data-season="${name}"]`);
  const gone = page.locator(".tn-season[data-gone]");
  await openTonight(page, sky);
  await button(page, "Look around on my own").click();
  await expect(season("winter")).toBeVisible();

  await days.fill("60");
  await expect(season("spring")).toBeVisible();
  await expect(gone).not.toHaveCount(0);
  await expect(gone).toHaveCount(0);
  // The land of the new season is where the old one was.
  const unplaced = page.locator(".tn-scene:not([data-off]) [data-land]:not([style*='translate3d'])");
  await expect(unplaced).toHaveCount(0);

  // Between two seasons, the sky has some of both: 1 March is a little more than halfway.
  await days.fill("50");
  await expect(page.locator(".tn-season:not([data-gone]) > .tn-sky")).toHaveCount(2);
  await expect(season("spring")).toBeVisible();
  await expect(gone).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await days.fill("0");
  await expect(season("winter")).toBeVisible();
  expect(await gone.count()).toBe(0);
});

test("the season chosen in the menu stays, whatever the day, until it follows the date again", async ({ page }) => {
  const season = (name: string) => page.locator(`.tn-visit[data-season="${name}"]`);
  const choice = (name: string) => page.getByRole("group", { name: "Season" }).getByRole("radio", { name });
  await openTonight(page, sky, "2027-01-09");
  await button(page, "Menu").click();
  await expect(choice("Automatic")).toBeChecked();
  await choice("Summer").click();
  await expect(season("summer")).toBeVisible();
  await choice("Summer").press("ArrowDown"); // the menu stays open, and its keys do not turn the head
  await expect(season("autumn")).toBeVisible();
  await expect(choice("Autumn")).toBeChecked();
  await page.keyboard.press("Escape");
  await button(page, "Look around on my own").click();
  await page.getByRole("slider", { name: "Let the days pass" }).fill("60");
  await expect(page.getByText("On 11 March")).toBeVisible();
  await expect(season("autumn")).toBeVisible();

  await page.reload();
  await expect(season("autumn")).toBeVisible();
  await button(page, "Menu").click();
  await choice("Automatic").click();
  await expect(season("winter")).toBeVisible();
  expect(await kept(page, "constellation:season")).toBeNull();
});

test("the colour chosen in the menu stays, whatever the season, until it follows it again", async ({ page }) => {
  const choice = (group: string, name: string) => page.getByRole("group", { name: group }).getByRole("radio", { name });
  const isPainted = (color: string) => expect(page.locator(".tn-menu")).toHaveCSS("background-color", color);
  const [winter, summer] = ["rgb(19, 39, 53)", "rgb(6, 41, 42)"];
  await openTonight(page, sky, "2027-01-09");
  await button(page, "Menu").click();
  await expect(choice("Colour", "Like the season")).toBeChecked();
  await isPainted(winter);
  await choice("Colour", "Forest").click();
  await isPainted(summer);
  await expect(page.locator('.tn-visit[data-season="winter"]')).toBeVisible(); // the valley does not change
  await choice("Season", "Autumn").click();
  await isPainted(summer);

  await page.reload();
  await button(page, "Menu").click();
  await expect(choice("Colour", "Forest")).toBeChecked();
  await isPainted(summer);
  await choice("Season", "Winter").click();
  await choice("Colour", "Like the season").click();
  await isPainted(winter);
  expect(await kept(page, "constellation:accent")).toBeNull();
});

const trip = [
  goal("j", "Japan", 200, 300, { due: "2027-11-02" }),
  goal("p", "Renew my passport", 200, 500, { parentIds: ["j"], due: "2027-01-05" }),
  goal("k", "Learn the kana", 300, 500, { parentIds: ["j"], done: true }),
  goal("a", "Aurora", 500, 300),
  goal("g", "Garden", 800, 300),
  goal("w", "Plant the tomatoes", 800, 500, { parentIds: ["g"] }),
];
const line = (page: Page, title: string) => page.locator(".tn-line").getByRole("button", { name: new RegExp(`^${title}`) });
const mark = (page: Page, title: string) => page.getByRole("checkbox", { name: title, exact: true });

test("on a phone, the visit goes through each constellation, then the stars on their own", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTonight(page, trip, EIGHT_WEEKS_AGO);
  await begin(page).click();
  const tour = page.getByRole("navigation", { name: "Visit" });
  const heading = page.getByRole("heading", { level: 2 });
  await expect(heading).toContainText("Japan");
  await expect(heading).toBeFocused();
  await expect(page.getByText("Is it done?")).toHaveCount(1);
  await expect(page.getByText("“Learn the kana” shines already.")).toBeVisible();

  // What is lit stays in its place, under the finger.
  await mark(page, "Renew my passport").press("Space");
  await expect(page.getByRole("status").filter({ hasText: "“Renew my passport” is lit." })).toBeVisible();
  await expect(mark(page, "Renew my passport")).toBeChecked();
  await expect(mark(page, "Renew my passport")).toBeFocused();
  await expect(mark(page, "Renew my passport")).toBeInViewport();
  await undo(page).click();
  await expect(mark(page, "Renew my passport")).not.toBeChecked();

  await line(page, "Renew my passport").click();
  await expect(page.getByText("Is it done?")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(line(page, "Renew my passport")).toBeFocused();

  await tour.getByRole("button", { name: "Garden", exact: true }).click();
  await expect(heading).toContainText("Garden");
  await tour.getByRole("button", { name: "Stars on their own", exact: true }).click();
  await expect(heading).toHaveText("Stars on their own");
  await expect(line(page, "Aurora")).toBeVisible();
  await ink(page, "New star").fill("Learn to sail by 20 August");
  await page.keyboard.press("Enter");
  await expect(line(page, "Learn to sail")).toContainText("20 August");
  await expect(ink(page, "New star")).toBeFocused();
  expect(await kept(page)).toContain('"title":"Learn to sail","due":"2027-08-20"');
  await button(page, "See the whole sky").click();
  await expect(page.getByText("“Learn to sail” is new in the sky.")).toBeVisible();

  const dots = page.getByRole("navigation", { name: "Constellations" });
  await dots.getByRole("button", { name: "Garden" }).click();
  await expect(heading).toContainText("Garden");
  await expect(dots.getByRole("button", { name: "Garden" })).toHaveAttribute("aria-current", "true");
});

test("a finger that swipes the sky, or the words, goes to the next constellation", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can be given a finger that slides");
  await page.setViewportSize({ width: 390, height: 844 });
  await openTonight(page, trip, EIGHT_WEEKS_AGO);
  await expect(begin(page)).toBeVisible();
  const finger = await page.context().newCDPSession(page);
  const swipe = async (from: number, to: number, y: number) => {
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      finger.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    await touch("touchStart", from);
    for (let i = 1; i <= 6; i++) await touch("touchMove", from + ((to - from) * i) / 6);
    await touch("touchEnd");
  };
  const heading = page.getByRole("heading", { level: 2 });
  await swipe(320, 60, 640);
  await expect(heading).toContainText("Japan");
  await swipe(320, 60, 200);
  await expect(heading).toContainText("Garden");
  await swipe(60, 320, 640);
  await expect(heading).toContainText("Japan");
  await swipe(60, 320, 200);
  await expect(begin(page)).toBeVisible();
});

test("the sky stays under the finger that turns it, and comes back when it is let go too soon", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can be given a finger that slides");
  await page.setViewportSize({ width: 390, height: 844 });
  await openTonight(page, trip, EIGHT_WEEKS_AGO);
  await begin(page).click();
  const japan = inSky(page, "Japan");
  const middle = () => japan.evaluate((star) => new DOMMatrix(getComputedStyle(star).transform).e);
  await expect.poll(middle).toBeGreaterThan(0);
  await expect(page.locator(".tn-trails")).toBeHidden();
  const rest = await middle();
  const finger = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
    finger.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: 200 }] });
  await touch("touchStart", rest);
  for (let by = 10; by <= 50; by += 10) await touch("touchMove", rest - by);
  // The first pixels only tell a slide from a press.
  await expect.poll(async () => Math.abs((await middle()) - (rest - 43))).toBeLessThan(2);
  await touch("touchEnd");
  await expect.poll(middle).toBeCloseTo(rest);
  await expect(page.getByRole("heading", { level: 2 })).toContainText("Japan");
});

test("on a phone, every star is written on one page over the sky, and a title leads back to its constellation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTonight(page, trip, EIGHT_WEEKS_AGO);
  await button(page, "Every star").click();
  const list = page.getByRole("dialog", { name: /^Every star/ });
  await expect(list).toBeVisible();
  await mark(page, "Plant the tomatoes").click();
  await expect(list.getByRole("status").filter({ hasText: "“Plant the tomatoes” is lit." })).toBeVisible();
  await line(page, "Plant the tomatoes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Back to the sky").click();
  await expect(page.getByRole("heading", { level: 2 })).toContainText("Garden");
});

test("beside the sky, every star stays on its page until it is hidden, and the choice is kept", async ({ page }) => {
  await openTonight(page, trip, EIGHT_WEEKS_AGO);
  await expect(begin(page)).toBeVisible();
  await expect(index(page)).toHaveCount(0);
  await button(page, "Every star").click();
  await expect(index(page)).toBeVisible();
  await expect(begin(page)).toBeVisible();

  await line(page, "Renew my passport").click();
  await expect(page.getByRole("heading", { name: /“Renew my passport” was for 5 January/ })).toBeVisible();
  await expect(line(page, "Renew my passport")).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Escape");
  await expect(line(page, "Renew my passport")).toBeFocused();
  await mark(page, "Renew my passport").press("Space");
  await expect(page.locator("main").getByText("“Renew my passport” is lit.")).toBeVisible();
  await expect(mark(page, "Renew my passport")).toBeFocused();
  await ink(page, "New star").fill("Learn to sail by 20 August");
  await page.keyboard.press("Enter");
  await expect(line(page, "Learn to sail")).toContainText("20 August");

  await page.reload();
  await expect(index(page)).toBeVisible();
  await backToTheSky(page).click();
  await expect(index(page)).toHaveCount(0);
  await expect(button(page, "Every star")).toBeFocused();
  await page.reload();
  await expect(begin(page)).toBeVisible();
  await expect(index(page)).toHaveCount(0);
});

test("beside the sky, every star slides in without throwing the valley about, or is there at once with “Reduce motion”", async ({ page }) => {
  /** Where all of the land is, even on its way. */
  const places = () =>
    page.locator(".tn-hills, .tn-scene:not([data-off]) :is(.tn-star, .tn-layer, .tn-find, .tn-mirror, .tn-alive)")
      .evaluateAll((all) => all.map((one) => getComputedStyle(one).transform));
  /** Presses this, and says what slides. */
  const slides = (press: Locator) =>
    press.evaluate(async (press: HTMLElement) => {
      const start = document.startViewTransition;
      let move: ViewTransition | undefined;
      document.startViewTransition = (draw) => (move = start.call(document, draw));
      press.click();
      document.startViewTransition = start;
      await move?.ready;
      return move ? document.getAnimations().map((one) => (one as CSSAnimation).animationName) : [];
    });
  await openTonight(page, [...trip, ...["Book", "Pack"].map((title, i) => goal(`h${i}`, title, 400, 500, { parentIds: ["j"] }))]);
  await button(page, "Look around on my own").click();
  await page.keyboard.press("ArrowRight");

  for (const [press, list] of [[button(page, "Every star"), "tn-slide-in"], [backToTheSky(page), "tn-slide-out"]] as const) {
    expect(await slides(press)).toEqual(expect.arrayContaining(["tn-slide", "tn-shift", list]));
    const before = await places();
    await page.waitForTimeout(1000);
    expect(await places()).toEqual(before);
  }

  // Asked for again, it only goes to the line.
  await button(page, "Every star").click();
  await line(page, "Japan").click();
  expect(await slides(button(page, "all four"))).toEqual([]);
  await expect(line(page, "Japan")).toBeFocused();

  await backToTheSky(page).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await slides(button(page, "Every star"))).toEqual([]);
  await expect(index(page)).toBeVisible();
});

test("beside the sky, every star leaves the same constellation in front of you, and the open star in view", async ({ page }) => {
  const wide = Array.from({ length: 12 }, (_, i) => goal(`s${i}`, `Step ${i}`, 1200, 500, { parentIds: ["m"] }));
  await openTonight(page, [...trip, goal("m", "Marathon", 1200, 300), ...wide]);
  await button(page, "Look around on my own").click();
  /** How far the star is from the middle, in parts of the view. */
  const offset = async (title: string) => {
    const [star, view] = [(await inSky(page, title).boundingBox())!, (await page.locator(".tn-view").boundingBox())!];
    return Math.abs((star.x + star.width / 2 - view.x) / view.width - 0.5);
  };
  for (const title of ["Aurora", "Garden", "Marathon"]) {
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => offset(title)).toBeLessThan(0.5);
    await button(page, "Every star").click();
    await expect(index(page)).toBeVisible();
    if (title !== "Marathon") await expect.poll(() => offset(title)).toBeLessThan(0.5);
    await backToTheSky(page).click();
    await expect(index(page)).toHaveCount(0);
    await expect.poll(() => offset(title)).toBeLessThan(0.5);
  }

  // The one furthest to the right of a constellation wider than the view.
  const offsets = await Promise.all(wide.map(async ({ title }) => ({ title, by: await offset(`${title},`) })));
  const { title } = offsets.filter(({ by }) => by < 0.44).toSorted((a, b) => b.by - a.by)[0]!;
  await inSky(page, `${title},`).click();
  await button(page, "Every star").click();
  await expect(index(page)).toBeVisible();
  await expect.poll(() => offset(`${title},`)).toBeLessThan(0.46);
});

test("a star at either end of a constellation wider than the view is in view once opened from its line", async ({ page }) => {
  const wide = Array.from({ length: 12 }, (_, i) => goal(`s${i}`, `Step ${i}`, 1200, 500, { parentIds: ["m"] }));
  await openTonight(page, [...trip, goal("m", "Marathon", 1200, 300), ...wide]);
  await button(page, "Every star").click();
  const view = (await page.locator(".tn-view").boundingBox())!;
  for (const { title } of wide) {
    await line(page, `${title}$`).click();
    await expect.poll(async () => {
      const star = (await inSky(page, `${title},`).boundingBox())!;
      return Math.abs((star.x + star.width / 2 - view.x) / view.width - 0.5);
    }, title).toBeLessThan(0.5);
  }
});

test("a line that is refused stays written, and Escape gives it up", async ({ page }) => {
  await openTonight(page, trip);
  await button(page, "Every star").click();
  await ink(page, "New star").fill("y".repeat(300));
  await page.keyboard.press("Enter");
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await expect(ink(page, "New star")).toHaveValue("y".repeat(300));
  await page.keyboard.press("Escape");
  await expect(alert(page, /./)).toHaveCount(0);
  await expect(ink(page, "New star")).toHaveValue("");
  await expect(index(page)).toBeVisible();
});

test("only the reflections in view ripple, and none while the sky turns", async ({ page }) => {
  const lit = { done: true, doneOn: "2026-12-20", markedOn: "2026-12-20" };
  const lights = ["Piano", "Garden", "Marathon", "Japan"].map((title, i) => goal(`l${i}`, title, 200 + i * 400, 300, lit));
  // A constellation of its own for each, or lone stars would share their view.
  const helpers = lights.map(({ id }, i) => goal(`h${i}`, `Help ${i}`, 250 + i * 400, 400, { ...lit, parentIds: [id] }));
  /** The ripples that run, and how many of them nobody sees. */
  const ripples = () => {
    const running = document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "tn-ripple" && a.playState === "running");
    const unseen = running.filter((a) => {
      const { left, right } = (a.effect as KeyframeEffect).target!.getBoundingClientRect();
      return right < -50 || left > innerWidth + 50;
    });
    return { some: running.length > 0, unseen: unseen.length };
  };
  await openTonight(page, [...lights, ...helpers], "2027-01-09");
  await page.clock.setFixedTime(new Date("2027-05-10T20:00:00+02:00")); // the lake is not frozen
  await page.reload();
  await button(page, "Look around on my own").click();
  await expect.poll(() => page.evaluate(ripples)).toEqual({ some: true, unseen: 0 });

  await page.keyboard.press("ArrowRight");
  expect((await page.evaluate(ripples)).some).toBe(false);
  await expect.poll(() => page.evaluate(ripples)).toEqual({ some: true, unseen: 0 });
});

test("the light of a star spreads on the ground by fading one drawing into another", async ({ page }) => {
  const ground = page.locator(".tn-scene:not([data-off]) .tn-ground > .tn-season");
  const pools = ground.and(page.locator(":not([data-gone])")).locator("mask ellipse");
  await openTonight(page, [goal("p", "Piano", 200, 300), goal("j", "Japan", 600, 300)]);
  await begin(page).click();
  await expect(ground).toHaveCount(2); // the far shore and the near one
  await expect(pools).toHaveCount(0);

  await button(page, "light it").click();
  await expect(page.getByText("“Piano” is lit.")).toBeVisible();
  // Safari paints a whole drawing again for whatever moves in it: a few frames a second on a phone.
  const inside = await page.evaluate(() =>
    document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest("mask, .tn-ground svg")).length);
  expect(inside).toBe(0);
  await expect(pools).not.toHaveCount(0);
  await expect(ground).toHaveCount(2);

  // Taken back, the light goes.
  await undo(page).click();
  await expect(pools).toHaveCount(0);
});

/** What moves in the view that is shown, by the state of its animation. */
const life = (page: Page, state: string, names: readonly string[]) =>
  page.evaluate(
    ([wanted, among]) =>
      [
        ...new Set(
          document
            .getAnimations()
            .filter((one) => one.playState === wanted)
            .map((one) => (one as CSSAnimation).animationName)
            .filter((name) => among.includes(name)),
        ),
      ].toSorted(),
    [state, names] as const,
  );
const inValley = (page: Page, part: string) => page.locator(`.tn-scene:not([data-off]) ${part}`);
/** The valley of a lit home by an unlit star, on this evening. */
async function seeValley(page: Page, day: string, ...more: StoredGoal[]) {
  await openTonight(page, [goal("m1", "Live in the country", 600, 300, { done: true, doneOn: "2026-12-20" }), goal("m2", "Sail", 900, 300), ...more]);
  await page.clock.setFixedTime(new Date(`${day}T20:00:00+01:00`));
  await page.reload();
  await button(page, "Look around on my own").click();
}

test("what lives in the valley comes with the light, holds still when asked, and stays without moving with “Reduce motion”", async ({ page }) => {
  await seeValley(page, "2027-01-17"); // snow, and somebody home
  const all = ["tn-passer", "tn-smoke", "tn-snow"];
  await expect.poll(() => life(page, "running", all)).toEqual(all);
  await expect(inValley(page, ".tn-alive[data-lit]")).toHaveCSS("opacity", "1", { timeout: 15_000 });
  for (const dark of await page.locator(".tn-alive:not([data-lit])").all()) await expect(dark).toHaveCSS("opacity", "0");

  await button(page, "Every star").click();
  await button(page, "Hold the valley still").click();
  await expect.poll(() => life(page, "running", all)).toEqual([]);
  expect(await life(page, "paused", all)).toEqual(all);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => life(page, "paused", all)).toEqual([]);
  await expect(page.locator(".tn-snow")).toBeHidden();
  await expect(inValley(page, ".tn-passer")).toBeAttached();
});

const SCENES = [".tn-deep", ".tn-slope", ".tn-roll", ".tn-sip", ".tn-stroke", ".tn-oar", "[transform*=skewY]:has(.tn-across)", ".tn-ready", ".tn-flame", ".tn-kite", ".tn-passer"];
for (const [day, name, there, isFrozen] of [
  ["2027-01-18", "skaters", ".tn-deep", true],
  ["2027-01-20", "a sledge", ".tn-slope", true],
  ["2027-01-21", "a snowman", ".tn-roll", true],
  ["2027-04-01", "a picnic", ".tn-sip", false],
  ["2027-04-06", "a kite", ".tn-kite", false],
  ["2027-07-03", "bathers", ".tn-stroke", false],
  ["2027-07-09", "a rowing boat", ".tn-oar", false],
  ["2027-07-01", "a jump from the jetty", ".tn-ready", false],
  ["2027-07-02", "a campfire", ".tn-flame", false],
  ["2027-10-01", "walkers", "[transform*=skewY]:has(.tn-across)", false],
] as const)
  test(`one scene an evening: ${name} in its season, only near a lit star, and there without moving with “Reduce motion”`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const lit = { done: true, doneOn: "2026-12-20", parentIds: ["m1"] };
    // An oak on the way of the walkers, an orchard and a jetty for the others.
    const more = name === "walkers" ? [goal("m27", "Plant trees", 700, 450, lit)] : [goal("m29", "Plant trees", 700, 450, lit), goal("m10", "Learn to swim", 500, 450, lit)];
    await seeValley(page, day, ...more);
    await expect(inValley(page, there)).not.toHaveCount(0);
    for (const other of SCENES.filter((one) => one !== there)) await expect(inValley(page, other)).toHaveCount(0);
    await expect(inValley(page, "[data-frozen]")).toHaveCount(isFrozen ? 1 : 0);
    await expect(inValley(page, ".tn-come").first()).toHaveCSS("opacity", "1");

    // Nobody is cut by a side of the view.
    const [box, view] = [(await inValley(page, there).first().boundingBox())!, page.viewportSize()!];
    expect(box.x).toBeGreaterThan(0);
    expect(box.x + box.width).toBeLessThan(view.width);

    await page.clock.setFixedTime(new Date(`${day < "2027-10" ? "2027-10-18" : "2027-07-19"}T20:00:00+02:00`));
    await page.reload();
    await button(page, "Look around on my own").click();
    await expect(inValley(page, there)).toHaveCount(0);
    await expect(inValley(page, "[data-frozen]")).toHaveCount(0);
  });

// `gone`: evenings without them, by the draw, then by the season alone.
for (const [name, day, there, moves, ...gone] of [
  ["swallows", "2027-04-02", ".tn-wild .tn-deep", "tn-deep", "2027-04-01"],
  ["geese", "2027-10-02", ".tn-flock", "tn-flock", "2027-10-01", "2027-07-04"],
  ["fireflies", "2027-07-03", ".tn-firefly", "tn-firefly", "2027-10-01"],
  ["mist", "2027-10-01", ".tn-wild ellipse.tn-across", "tn-across", "2027-10-03", "2027-07-01"],
  ["the heron of lit reeds", "2027-10-11", ".tn-flies", "tn-flies", "2027-10-01"],
] as const)
  test(`${name} on some evenings, which hold still when asked and leave with “Reduce motion” nothing moving`, async ({ page }) => {
    await seeValley(page, day, goal("m25", "Watch birds", 500, 450, { done: true, doneOn: "2026-12-20", parentIds: ["m1"] }));
    await expect(inValley(page, there)).not.toHaveCount(0);
    await expect.poll(() => life(page, "running", [moves])).toEqual([moves]);
    await button(page, "Every star").click();
    await button(page, "Hold the valley still").click();
    await expect.poll(() => life(page, "running", [moves])).toEqual([]);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => life(page, "paused", [moves])).toEqual([]);
    await expect(inValley(page, there)).not.toHaveCount(0);

    for (const evening of gone) {
      await page.clock.setFixedTime(new Date(`${evening}T20:00:00+02:00`));
      await page.reload();
      await button(page, "Look around on my own").click();
      await expect(inValley(page, ".tn-people")).not.toHaveCount(0);
      await expect(inValley(page, there)).toHaveCount(0);
    }
  });

for (const [name, day, bird, end] of [["geese", "2027-10-02", "tn-flock", 0.999], ["the heron", "2027-10-11", "tn-flies", 0.719]] as const)
  test(`${name} fade away at the end of their flight, which another view may see`, async ({ page }) => {
    await seeValley(page, day, goal("m25", "Watch birds", 500, 450, { done: true, doneOn: "2026-12-20", parentIds: ["m1"] }));
    await expect.poll(() => life(page, "running", [bird])).toEqual([bird]);
    const seen = await page.evaluate(([wanted, at]) => {
      const flights = document.getAnimations().filter((one) => (one as CSSAnimation).animationName === wanted);
      return flights.map((one) => {
        one.pause();
        const { duration, delay } = one.effect!.getTiming();
        one.currentTime = Number(duration) * at + delay!;
        return Number(getComputedStyle((one.effect as KeyframeEffect).target!).opacity);
      });
    }, [bird, end] as const);
    expect(Math.max(...seen)).toBeLessThan(0.1);
  });

test("the lake is frozen from 11 December to 18 February", async ({ page }) => {
  await seeValley(page, "2027-12-10");
  for (const [day, count] of [["2027-12-10", 0], ["2027-12-11", 1], ["2027-02-18", 1], ["2027-02-19", 0]] as const) {
    await page.clock.setFixedTime(new Date(`${day}T20:00:00+01:00`));
    await page.reload();
    await button(page, "Look around on my own").click();
    await expect(inValley(page, ".tn-people")).toHaveCount(1);
    await expect(inValley(page, "[data-frozen]"), day).toHaveCount(count);
  }
});

test("the heron does not fly while its reeds are in the dark", async ({ page }) => {
  await seeValley(page, "2027-10-11", goal("m25", "Watch birds", 500, 450, { parentIds: ["m1"] }));
  await expect(inValley(page, ".tn-find")).toHaveCount(3);
  await expect(inValley(page, ".tn-flies")).toHaveCount(0);
});

test("a cat sits on the bench once in a while", async ({ page }) => {
  await seeValley(page, "2027-10-01");
  await expect(page.locator(".tn-hills .tn-look")).toHaveCount(1);
  await expect.poll(() => life(page, "running", ["tn-look"])).toEqual(["tn-look"]);
  await page.clock.setFixedTime(new Date("2027-10-03T20:00:00+02:00"));
  await page.reload();
  await button(page, "Look around on my own").click();
  await expect(page.locator(".tn-hills")).toHaveCount(1);
  await expect(page.locator(".tn-look")).toHaveCount(0);
});

test("a snowman is made once, then stays with those who made it", async ({ page }) => {
  await seeValley(page, "2027-01-21");
  await expect.poll(() => life(page, "running", ["tn-roll", "tn-put"])).toEqual(["tn-put", "tn-roll"]);
  await page.evaluate(() => {
    for (const one of document.getAnimations()) if (["tn-roll", "tn-put", "tn-walker", "tn-back"].includes((one as CSSAnimation).animationName)) one.finish();
  });
  const isMade = async () => {
    await expect(inValley(page, ".tn-walker")).toHaveCSS("opacity", "0");
    await expect(inValley(page, ".tn-there")).toHaveCSS("opacity", "1");
    for (const part of await inValley(page, ".tn-put").all()) await expect(part).toHaveCSS("opacity", "1");
  };
  await isMade();
  await button(page, "The whole sky").click();
  await expect(page.locator(".tn-scene[data-off] .tn-roll")).toHaveCount(1);
  await button(page, "Look around").click();
  await expect(inValley(page, ".tn-roll")).toHaveCount(1);
  await isMade();
});

test("only what is in view moves in the valley, and the ice keeps no reflection moving", async ({ page }) => {
  const lit = { done: true, doneOn: "2026-12-20" };
  // Three more homes, each under a constellation of its own.
  const homes = [1, 2, 3].flatMap((i) => [goal(`m1${i}`, `Home ${i}`, 900 + i * 600, 300, lit), goal(`h${i}`, `Help ${i}`, 950 + i * 600, 450, { ...lit, parentIds: [`m1${i}`] })]);
  /** What runs in the valley, and what of it nobody sees. */
  const moving = () => {
    const running = document.getAnimations().filter((one) => one.playState === "running" && (one as CSSAnimation).animationName !== "tn-back");
    const places = running.map((one) => (one.effect as KeyframeEffect).target!.closest<SVGGElement>("[data-x]")).filter((one) => one !== null);
    return {
      some: places.length > 0,
      unseen: places.filter((one) => one.dataset["moves"] === undefined).length,
      ripples: running.some((one) => (one as CSSAnimation).animationName === "tn-ripple"),
    };
  };
  for (const [day, ripples] of [["2027-01-18", false], ["2027-10-02", true]] as const) {
    await seeValley(page, day, ...homes);
    await expect(inValley(page, "[data-x]:not([data-moves])")).not.toHaveCount(0);
    await expect.poll(() => page.evaluate(moving)).toEqual({ some: true, unseen: 0, ripples });
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(moving)).toEqual({ some: true, unseen: 0, ripples });
  }
});

test("what comes to the valley while you are there is in its place at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seeValley(page, "2027-04-01");
  await expect(inValley(page, ".tn-wild")).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2027-04-02T00:03:00+02:00")); // the swallows of the next day
  await page.locator("#tn-star-n-m2").click();
  await button(page, "Light it").click();
  await expect(inValley(page, ".tn-wild")).toHaveCount(1);
  const places = await inValley(page, "[data-land]").evaluateAll((layers) => layers.map((one) => (one as HTMLElement).style.transform));
  expect(new Set(places).size).toBe(1);
  expect(places[0]).toContain("translate3d");
});

test("the lake, its shore and what stands there go by together when the view turns", async ({ page }) => {
  const lit = { done: true, doneOn: "2026-12-20" };
  await seeValley(page, "2027-01-18", goal("m3", "Read more", 1500, 300, lit), goal("m31", "Read a novel", 1550, 450, { ...lit, parentIds: ["m3"] }));
  /** Where each drawing of the valley is, from the first one. */
  const gaps = () =>
    inValley(page, "svg:has(.tn-mirror, .tn-find, mask)").evaluateAll((all) => {
      const lefts = all.map((one) => one.getBoundingClientRect().left);
      return { count: lefts.length, first: lefts[0]!, gap: Math.max(...lefts) - Math.min(...lefts) };
    });
  const before = await gaps();
  expect(before.count).toBeGreaterThan(3);
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await gaps()).first).toBeLessThan(before.first - 500);
  expect((await gaps()).gap).toBeLessThan(10); // on the way, each is measured a moment after the other
  await expect.poll(async () => (await gaps()).gap).toBeLessThan(1);
});

for (const [name, width, height] of [["a phone", 390, 844], ["a tablet", 1024, 768]] as const)
  test(`pulled past its ends on ${name}, the sky follows the finger and the valley shows no cut edge`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openTonight(page, [goal("a", "Alpha", 200, 300), goal("a1", "One", 200, 500, { parentIds: ["a"] }),
      goal("b", "Beta", 900, 300), goal("b1", "Two", 900, 500, { parentIds: ["b"] })]);
    await button(page, name === "a phone" ? "Begin the visit" : "Look around on my own").click();
    const [alpha, beta, trails] = [inSky(page, "Alpha"), inSky(page, "Beta"), page.locator(".tn-trails")];
    /** Of the view, what the valley and the hill in front leave bare on each side. */
    const bare = () =>
      page.evaluate(() => {
        const view = document.querySelector(".tn-view")!.getBoundingClientRect();
        const boxes = (part: string) => [...document.querySelectorAll(part)].map((one) => one.getBoundingClientRect());
        const [land, hills] = [boxes(".tn-scene:not([data-off]) svg[data-land]"), boxes(".tn-hill")];
        const lefts = [...land.map(({ left }) => left), Math.min(...hills.map(({ left }) => left))];
        const rights = [...land.map(({ right }) => right), Math.max(...hills.map(({ right }) => right))];
        return Math.max(0, ...lefts.map((left) => left - view.left), ...rights.map((right) => view.right - right));
      });
    /** A finger made up here, so that every browser has one. */
    const touch = (type: string, x: number) =>
      page.evaluate(([type, clientX]) => {
        Element.prototype.setPointerCapture = () => {}; // it refuses a pointer made up here
        document.querySelector(".tn-view")!.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType: "touch", pointerId: 9, isPrimary: true, clientX, clientY: 120 }));
      }, [type, x] as const);
    const pull = async (from: number, to: number) => {
      await touch("pointerdown", from);
      for (let i = 1; i <= 4; i++) await touch("pointermove", from + ((to - from) * i) / 4);
      await expect(trails).toBeVisible();
      expect(await bare()).toBeLessThan(1);
    };
    const [near, far] = [width * 0.1, width * 0.6];

    await expect(alpha).toBeInViewport();
    await expect(trails).toBeHidden();
    await expect.poll(bare).toBeLessThan(1); // it grows as it is shown
    const rest = (await alpha.boundingBox())!.x;
    await pull(near, far);
    expect((await alpha.boundingBox())!.x).toBeGreaterThan(rest + width * 0.2);
    await touch("pointerup", near); // from further away, a phone goes back to the whole sky
    expect(await bare()).toBeLessThan(1);
    await expect(trails).toBeHidden();
    await expect(alpha).toBeInViewport();

    // Taken while the land is still on its way from the first constellation, then at rest on the last.
    await page.keyboard.press("ArrowRight");
    await pull(near, far);
    await touch("pointerup", near);
    await expect(beta).toBeInViewport();
    await expect(trails).toBeHidden();
    await pull(far, near);
    await touch("pointerup", far);
    await expect(trails).toBeHidden();
    await expect(beta).toBeInViewport();
  });

test("people hold still when asked, and are there when the valley was already held", async ({ page }) => {
  await seeValley(page, "2027-01-18");
  const moves = ["tn-across", "tn-limb"];
  await expect.poll(() => life(page, "running", moves)).toEqual(moves);
  await button(page, "Every star").click();
  await button(page, "Hold the valley still").click();
  await expect.poll(() => life(page, "running", moves)).toEqual([]);

  await page.reload();
  await button(page, "Look around on my own").click();
  await expect(inValley(page, ".tn-come")).toHaveCSS("opacity", "1", { timeout: 15_000 });
  expect(await life(page, "running", moves)).toEqual([]);
});

test("the words stay readable with the colours of the system, on a light theme", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari has no forced colours");
  await page.emulateMedia({ forcedColors: "active", colorScheme: "light" });
  await openTonight(page, sky);
  for (const words of [page.locator("[data-speech]"), begin(page), button(page, "Menu")]) {
    const light = await words.evaluate((e) => Math.min(...getComputedStyle(e).color.match(/\d+/g)!.slice(0, 3).map(Number)));
    expect(light).toBeGreaterThan(150);
  }
});
