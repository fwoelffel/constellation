import { expect, test, type Page } from "@playwright/test";
import {
  alert, backToTheSky, begin, button, elsewhere, goal, heading, index, ink, inSky, kept, line, music, named, open, press, saved,
  seedRaw, sky, tabTo, undo,
} from "./helpers";

test("a star page changes its title and its day; a refusal keeps the text, and Escape gives it up", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("Piano for four hands");
  await page.keyboard.press("Enter");
  await expect(heading(page)).toContainText("“Piano for four hands” has no date");
  await button(page, "no date").click();
  await page.getByLabel("Its day", { exact: true }).fill("2027-04-02");
  await button(page, "Keep this day").click();
  await expect(heading(page)).toContainText("“Piano for four hands” is for 2 April");
  const before = await kept(page);
  expect(before).toContain('"title":"Piano for four hands","due":"2027-04-02"');

  await button(page, "Piano for four hands").click();
  await ink(page, "Title").fill("y".repeat(300));
  await page.keyboard.press("Enter");
  await expect(alert(page, "A title cannot be longer")).toBeVisible();
  await expect(ink(page, "Title")).toHaveText("y".repeat(300));
  await expect(ink(page, "Title")).toBeFocused();
  await expect(ink(page, "Title")).toHaveAttribute("aria-invalid", "true");
  await expect(ink(page, "Title")).toHaveAccessibleDescription(/^A title cannot be longer than 60 characters/);
  await page.keyboard.press("Escape");
  await expect(alert(page, /./)).toHaveCount(0);
  await expect(button(page, "Piano for four hands")).toBeFocused();
  expect(await kept(page)).toBe(before);

  await button(page, "Piano for four hands").click();
  await ink(page, "Title").fill("");
  await page.keyboard.press("Enter");
  await expect(alert(page, "Give your goal a title.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Piano for four hands")).toBeFocused();
  await button(page, "2 April").press("Enter");
  await button(page, "No date").click();
  await expect(heading(page)).toContainText("“Piano for four hands” has no date");
  expect(await saved(page, "p")).toMatchObject({ due: null });
});

test("words opened and left as they were do not undo a change made in another tab", async ({ page }) => {
  await seedRaw(page, music);
  await open(page);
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

test("words being written stay when another tab changes the same star", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("Piano for four");
  await elsewhere(page, (sky) => sky.replace("Piano", "Cello"));
  await expect(inSky(page, "Cello")).toBeVisible();
  await expect(ink(page, "Title")).toHaveText("Piano for four");
  await expect(ink(page, "Title")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading(page)).toContainText("“Piano for four”");
});

test("words being written survive the star or the sky they were written on", async ({ page }) => {
  await open(page, sky);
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
  await open(page, sky);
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
  await open(page, sky);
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
  await open(page, [
    goal("p", "Parent", { synced: true }),
    goal("k", "Kid", { parentIds: ["p"], failed: true }),
    goal("l", "Lad", { parentIds: ["p"] }),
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
  await open(page, [goal("p", "Piano", { doneOn: "2027-01-02" })]);
  await inSky(page, "Piano").click();
  await openLightUpDay(page);
  await expect(heading(page)).toContainText("will light itself on a day to choose");
  await page.getByLabel("The day it lights up").fill("2027-01-02");
  await button(page, "Keep this day").click();
  await expect(inSky(page, "Piano, done")).toBeVisible();
});

test("the day a star was lit can be said, changed and taken away, and the star put out", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Light it").click();
  await button(page, "which day").press("Enter");
  await page.getByLabel("The day it lights up").fill("2027-01-03");
  await button(page, "Keep this day").click();
  await expect(heading(page)).toContainText("“Piano” is lit, since 3 January");
  await page.reload();
  await inSky(page, "Piano, done").click();
  await expect(heading(page)).toContainText("“Piano” is lit, since 3 January");

  await button(page, "3 January").press("Enter");
  await button(page, "No day").click();
  await expect(heading(page)).toContainText("“Piano” is lit. Say which day.");
  expect(await saved(page, "p")).toMatchObject({ done: true, markedOn: "2027-01-10" });
  expect(await saved(page, "p")).not.toHaveProperty("doneOn");
  await button(page, "Put it out").click();
  await expect(page.getByText("“Piano” is dark again.")).toBeVisible();
  await expect(inSky(page, "Piano, to do")).toBeVisible();
});

test("a star given a day to come lights itself on that day", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await openLightUpDay(page);
  await page.getByLabel("The day it lights up").fill("2027-03-14");
  await button(page, "Keep this day").click();
  await expect(heading(page)).toContainText("“Piano” will light itself on 14 March");
  await expect(inSky(page, "Piano, to do")).toBeVisible();
  await page.clock.setFixedTime(new Date("2027-03-20T12:00:00+01:00"));
  await page.reload();
  await expect(inSky(page, "Piano, done")).toBeVisible();
  expect(await saved(page, "p")).toMatchObject({ done: true, doneOn: "2027-03-14" });
});

test("a day only partly typed holds the page, until it is given up", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  const before = await kept(page);
  const day = page.getByLabel("Its day", { exact: true });
  for (const giveUp of [() => button(page, "Leave it as it was").click(), () => page.keyboard.press("Escape")]) {
    await button(page, "no date").press("Enter");
    await expect(day).toBeFocused();
    await page.keyboard.type("12");
    await button(page, "Every star").click();
    await expect(alert(page, "This date does not exist.")).toBeVisible();
    await expect(day).toBeFocused();
    await giveUp();
    await expect(day).toHaveCount(0);
    await expect(alert(page, /./)).toHaveCount(0);
  }
  expect(await kept(page)).toBe(before);
});

test("the stars that help another are written one after the other", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "add one that helps it").click();
  const field = ink(page, "A star that helps it");
  for (const title of ["Find a teacher", "Learn the scales", "Play a duet"]) {
    await expect(field).toHaveText("");
    await expect(field).toBeFocused();
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
    await expect(inSky(page, title)).toBeVisible();
  }
  await expect(field).toHaveText("");
  await page.keyboard.press("Enter"); // nothing written ends the series
  await expect(field).toHaveCount(0);
  await expect(page.getByText("Three stars help it")).toBeVisible();
  await page.reload();
  await expect(inSky(page, "Piano, to do, 0 of 3")).toBeVisible();
});

test("a star is linked to others, then unlinked, with the keyboard only", async ({ page }) => {
  await open(page, sky);
  await press(page, button(page, "Every star"));
  await press(page, line(page, "Piano"));
  await press(page, button(page, "link it to another star"));
  const [first, next] = ["a star to choose", "another star"].map((name) => page.getByLabel(name, { exact: true }));
  await tabTo(page, first!);
  await first!.selectOption("t");
  await expect(named(page, "Send the tax return")).toBeVisible();
  expect(await saved(page, "p")).toMatchObject({ parentIds: ["t"] });
  await tabTo(page, next!);
  await next!.selectOption("b");
  await expect(named(page, "Finish the book")).toBeVisible();
  expect(await saved(page, "p")).toMatchObject({ parentIds: ["t", "b"] });

  await press(page, button(page, "Unlink").first());
  await expect(page.getByText("“Piano” no longer helps “Finish the book”.")).toBeVisible();
  expect(await saved(page, "p")).toMatchObject({ parentIds: ["t"] });
  await press(page, undo(page), "Space");
  await expect(button(page, "Unlink")).toHaveCount(2);
  expect(await saved(page, "p")).toMatchObject({ parentIds: ["t", "b"] });
});

test("a star leaves the sky once it is asked twice, without those it is linked to, and can come back", async ({ page }) => {
  await open(page, [goal("m", "Marathon"), goal("h", "Half marathon", { parentIds: ["m"] }), goal("i", "Intervals", { parentIds: ["h"] })]);
  await inSky(page, "Half marathon").press("Enter");
  await press(page, button(page, "Details"));
  const [out, keep, before] = [button(page, "Take it out of the sky"), button(page, "Keep it"), await kept(page)];
  for (const key of ["Enter", "Escape"]) {
    await press(page, out);
    await expect(heading(page)).toHaveText("Take “Half marathon” out of the sky?");
    await expect(page.getByText("The two stars it is linked to will stay.")).toBeVisible();
    await expect(keep).toBeFocused(); // the safe answer
    await page.keyboard.press(key);
    await expect(keep).toHaveCount(0);
    await expect(out).toBeFocused();
  }
  expect(await kept(page)).toBe(before);

  await press(page, out);
  await expect(keep).toBeFocused();
  await press(page, out);
  await expect(page.getByText("“Half marathon” is no longer in the sky.")).toBeVisible();
  await expect(inSky(page, "Half marathon")).toHaveCount(0);
  await expect(inSky(page, "Marathon")).toBeVisible();
  expect(await saved(page, "i")).toMatchObject({ parentIds: [] });
  await press(page, undo(page));
  await expect(page.getByText("“Half marathon” is back in the sky.")).toBeVisible();
  expect(await saved(page, "h")).toMatchObject({ parentIds: ["m"] });
  expect(await saved(page, "i")).toMatchObject({ parentIds: ["h"] });
});

test("a star that has failed keeps its place, its links and its day, until it is tried again", async ({ page }) => {
  await open(page, [goal("m", "Marathon"), goal("c", "Club", { parentIds: ["m"], due: "2027-01-02" })]);
  await inSky(page, "Club").click();
  await button(page, "mark it as failed").click();
  await expect(page.getByText("“Club” has failed. It keeps its place and its links.")).toBeVisible();
  await expect(inSky(page, "Marathon, to do, 0 of 1, 1 failed")).toBeVisible();

  await button(page, "which day").press("Enter");
  await page.getByLabel("The day it failed").fill("2027-01-11");
  await button(page, "Keep this day").click();
  await expect(alert(page, "A goal cannot have failed in the future.")).toBeVisible();
  await page.getByLabel("The day it failed").fill("2027-01-03");
  await button(page, "Keep this day").click();
  await expect(heading(page)).toContainText("“Club” has failed, on 3 January");

  await page.reload();
  await inSky(page, "Club, failed").click();
  await expect(heading(page)).toContainText("“Club” has failed, on 3 January");
  await button(page, "Try it again").click();
  await expect(page.getByText("“Club” is to do again.")).toBeVisible();
  await expect(inSky(page, "Club, to do")).toBeVisible();
});

test("a star that lights up only with all its stars lights them too, and undo takes them all back", async ({ page }) => {
  await open(page, [goal("m", "Move house"), goal("b", "Boxes", { parentIds: ["m"], done: true }), goal("v", "Van", { parentIds: ["m"] })]);
  await inSky(page, "Move house").click();
  await button(page, "Details").click();
  await page.getByLabel("once all its stars are lit, or when you light it").selectOption("only with all its stars");
  await expect(inSky(page, "Move house, to do, 1 of 2, synced")).toBeVisible();
  await heading(page).getByRole("button", { name: "Light it", exact: true }).click();
  await expect(page.getByText("“Move house” is lit, and so is “Van”.")).toBeVisible();
  await expect(inSky(page, "Van, done")).toBeVisible();
  await undo(page).click();
  await expect(inSky(page, "Van, to do")).toBeVisible();
  await expect(inSky(page, "Boxes, done")).toBeVisible();
});

test("the focus has moved before the next key, without waiting for a frame", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await expect(ink(page, "Title")).toBeFocused();
  // From the page itself: a key sent by the test arrives too late to show it.
  const focusAfter = (key: string) =>
    page.evaluate(async (key) => {
      window.requestAnimationFrame = () => 0;
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      await new Promise((then) => setTimeout(then));
      return document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent;
    }, key);
  expect(await focusAfter("Escape")).toBe("Piano");
  await button(page, "link it to another star").focus();
  expect(await focusAfter("Enter")).toBe("a star to choose");
});

test("a letter that would leave a refused title is not written into it", async ({ page }) => {
  await open(page, sky);
  await inSky(page, "Piano").click();
  await button(page, "Piano").click();
  await ink(page, "Title").fill("");
  await button(page, "Keep this title").press("i");
  await expect(alert(page, "Give your goal a title.")).toBeVisible();
  await expect(ink(page, "Title")).toBeFocused();
  await expect(ink(page, "Title")).toHaveText("");
});

test("the light of a link is not seen before its turn", async ({ page }) => {
  await open(page, [goal("a", "Give a concert"), goal("b", "Learn a piece", { parentIds: ["a"] }), goal("c", "Read music", { parentIds: ["b"] })]);
  await begin(page).click();
  await page.addStyleTag({ content: ".tn-run, .tn-trail { animation-play-state: paused !important }" });
  await button(page, "Light it").click();
  const lights = page.locator(".tn-scene:not([data-off]) :is(.tn-run, .tn-trail)");
  await expect(lights).toHaveCount(4);
  const seen = await lights.evaluateAll((all) => all.map((light) => {
    const [run] = light.getAnimations();
    return [-10, 10].map((ms) => {
      run!.currentTime = Number(run!.effect!.getTiming().delay) + ms;
      return Number(getComputedStyle(light).opacity) > 0.5;
    });
  }));
  expect(seen).toEqual(Array(4).fill([false, true]));
});
