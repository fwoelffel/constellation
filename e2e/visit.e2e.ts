import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  backToTheSky, begin, button, EIGHT_WEEKS_AGO, goal, heading, index, ink, inSky, kept, line, mark, named, NOW, open,
  press, seedRaw, sky, tabTo, trip, undo,
} from "./helpers";

test("a visit where nothing is changed leaves the saved sky as it was, to the byte", async ({ page }) => {
  await open(page, sky, EIGHT_WEEKS_AGO);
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

test("a star is lit from the sentence, and undone with its journal", async ({ page }) => {
  await open(page, [goal("c", "Give a concert"), goal("l", "Learn a piece", { parentIds: ["c"] })]);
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
  await open(page);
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

test("the visit goes from start to end with the keyboard only", async ({ page }) => {
  await open(page, sky, EIGHT_WEEKS_AGO);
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
  await expect(heading(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(named(page, "Send the tax return")).toBeFocused();

  await press(page, button(page, "Every star"));
  await expect(page.getByRole("region", { name: "Every star, 2 of 3 lit" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(index(page)).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("“Piano” has no date.")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("“Send the tax return” is lit. In the valley, it shows")).toBeFocused();
});

test("a letter alone does nothing: a voice that dictates would press it", async ({ page }) => {
  await open(page, sky);
  await begin(page).focus();
  for (const letter of "abcdefghijklmnopqrstuvwxyz") await page.keyboard.press(letter);
  await expect(begin(page)).toBeFocused();
  await expect(index(page)).toHaveCount(0);
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("the first stop of a visit leads back to what the return told", async ({ page }) => {
  await open(page, sky, EIGHT_WEEKS_AGO);
  const told = page.locator("[data-speech]").filter({ hasText: "You were last here on 15 November 2026." });
  await expect(told).toBeVisible();
  for (const back of [() => button(page, "Turn back").click(), () => page.keyboard.press("ArrowLeft")]) {
    await begin(page).click();
    await expect(page.locator("[data-speech]")).not.toContainText("You were last here");
    await expect(page.locator("[data-speech]")).toBeFocused();
    await back();
    await expect(told).toBeVisible();
    await expect(told).toBeFocused();
  }
});

test("the near sky is drawn before the visit begins, out of sight, for the first step not to wait", async ({ page }) => {
  await open(page, sky, EIGHT_WEEKS_AGO);
  const near = page.locator(".tn-scene:not([data-whole])");
  await expect(near.locator(".tn-stage")).toBeAttached({ timeout: 15_000 });
  await expect(near).toBeHidden();
  await expect(near).toHaveAttribute("inert");
  await expect(begin(page)).toBeVisible();
  await begin(page).click();
  await expect(near).toBeVisible();
  await expect(near).not.toHaveAttribute("inert");
});

test("the words at the top are a landmark",async ({ page }) => {
  await open(page, sky);
  const top = page.getByRole("navigation", { name: "Main" });
  for (const name of ["Every star", "New star", "Menu"]) await expect(top.getByRole("button", { name, exact: true })).toBeVisible();
});

test("nothing is asked of another site, not even the typeface", async ({ page, baseURL }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  await open(page, sky);
  await begin(page).click();
  await button(page, "Every star").click();
  await expect(index(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(asked.filter((url) => /averia.*woff2/.test(url))).not.toHaveLength(0);
  expect(asked.filter((url) => !/^(data|blob):/.test(url) && new URL(url).origin !== baseURL)).toEqual([]);
});

test("looking around with the arrow keys gives the focus to each new sentence", async ({ page }) => {
  await open(page, [goal("a", "Alpha"), goal("a1", "One", { parentIds: ["a"] }),
    goal("b", "Beta"), goal("b1", "Two", { parentIds: ["b"] })]);
  await tabTo(page, button(page, "Look around on my own"));
  await page.keyboard.press("Enter");
  const words = page.locator("[data-speech]");
  await expect(words).toContainText("Alpha");
  await expect(words).toBeFocused();
  for (let i = 0; i < 6 && !(await words.textContent())!.includes("Beta"); i++) await page.keyboard.press("ArrowRight");
  await expect(words).toContainText("Beta");
  await expect(words).toBeFocused();
});

test("a day far ahead is in the name of its star, and a long word stays on the page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, [goal("a", "https://www.example.org/courses/italian-for-beginners", { due: "2027-10-17" }),
    goal("b", "Donaudampfschifffahrtselektrizitätenhauptbetriebswerk", { due: "2027-01-12" }),
    goal("c", "w".repeat(50), { due: "2027-01-13" })]);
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
  await page.goto("/");
  await begin(page).click();
  await expect(page.getByText("Done already?")).toBeVisible();
  const clashes = await page.locator(".tn-scene:not([inert]) .tn-star:not([data-quiet], [data-away]) .tn-label").evaluateAll((labels) => {
    const boxes = labels.map((label) => [label.textContent, label.getBoundingClientRect()] as const);
    return boxes.flatMap(([a, p], i) => boxes.slice(i + 1).flatMap(([b, q]) =>
      p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1 ? [`${a} / ${b}`] : []));
  });
  expect(clashes).toEqual([]);
});

test("the way forward is a box only over sentences that scroll, with “Reduce motion” too", async ({ page }) => {
  await open(page, trip, EIGHT_WEEKS_AGO);
  await begin(page).click();
  const box = () => page.locator(".tn-voice .tn-acts").last().evaluate((row) => getComputedStyle(row, "::before").backgroundColor);
  // On the valley, while the hill is away, it would be seen.
  await expect.poll(box).toBe("rgba(0, 0, 0, 0)");
  await expect(page.locator(".tn-voice .tn-acts").last()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(box).toBe("rgba(0, 0, 0, 0)");
  await page.setViewportSize({ width: 420, height: 260 });
  const over = () => page.locator(".tn-voice").evaluate((words) => words.scrollHeight - words.clientHeight);
  await expect.poll(over).toBeGreaterThan(5);
  await expect.poll(box).toMatch(/^rgb\(/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(box).toMatch(/^rgb\(/);
});

test("on a phone, the visit goes through each constellation, then the stars on their own", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, trip, EIGHT_WEEKS_AGO);
  await begin(page).click();
  const tour = page.getByRole("navigation", { name: "Visit" });
  await expect(heading(page)).toContainText("Japan");
  await expect(heading(page)).toBeFocused();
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
  await expect(heading(page)).toContainText("Garden");
  await tour.getByRole("button", { name: "Stars on their own", exact: true }).click();
  await expect(heading(page)).toHaveText("Stars on their own");
  await expect(heading(page)).toBeFocused(); // or it would take the focus back before the key
  await expect(line(page, "Aurora")).toBeVisible();
  await ink(page, "New star").fill("Learn to sail by 20 August");
  await page.keyboard.press("Enter");
  await expect(line(page, "Learn to sail")).toContainText("20 August");
  await expect(ink(page, "New star")).toBeFocused();
  expect(await kept(page)).toContain('"title":"Learn to sail","due":"2027-08-20"');
  await tour.getByRole("button", { name: "The whole sky" }).click();
  await expect(page.getByText("“Learn to sail” is new in the sky.")).toBeVisible();

  const dots = page.getByRole("navigation", { name: "Constellations" });
  await dots.getByRole("button", { name: "Garden" }).click();
  await expect(heading(page)).toContainText("Garden");
  await expect(dots.getByRole("button", { name: "Garden" })).toHaveAttribute("aria-current", "true");
});

test("on a phone, the dot of the whole sky stays where it says you are, at the end of the visit too", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, trip);
  const dots = page.getByRole("navigation", { name: "Constellations" });
  const whole = dots.getByRole("button", { name: "The whole sky" });
  await expect(begin(page)).toBeVisible();
  for (const name of ["Japan", "Garden", "Stars on their own", "The whole sky"]) {
    await page.keyboard.press("ArrowRight");
    await expect(dots.getByRole("button", { name })).toHaveAttribute("aria-current", "true");
  }
  await expect(button(page, "Visit again")).toBeVisible();
  await whole.click();
  await expect(page.locator("[data-speech]")).toBeFocused();
  await expect(whole).toHaveAttribute("aria-current", "true");
  await expect(button(page, "Visit again")).toBeVisible();

  await dots.getByRole("button", { name: "Garden" }).click();
  await expect(heading(page)).toContainText("Garden");
  await whole.click();
  await expect(begin(page)).toBeVisible();
});

test("the drawing and its words keep their colours, by day and by night, when the system forces its own", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari has no forced colours");
  await open(page, sky);
  await expect(begin(page)).toBeVisible();
  const colors = () => Promise.all([page.locator("[data-speech]"), begin(page), button(page, "Menu")].map((words) => words.evaluate((e) => getComputedStyle(e).color)));
  for (const [colorScheme, light] of [["light", "day"], ["dark", "night"]] as const) {
    await page.emulateMedia({ forcedColors: "none", colorScheme });
    await expect(page.locator(`.tn-app[data-light="${light}"]`)).toBeVisible();
    const own = await colors();
    await page.emulateMedia({ forcedColors: "active", colorScheme });
    expect(await colors()).toEqual(own);
  }
});

for (const [width, height] of [[320, 200], [640, 400], [1000, 240]] as const)
  test(`everything stays within reach in ${width} x ${height}, as when the page is enlarged`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, [goal("o", "Orchard")]);
    await expect(button(page, "Menu")).toBeInViewport({ ratio: 1 });
    await press(page, button(page, "Every star"));
    await press(page, line(page, "Orchard"));
    await expect(heading(page).filter({ hasText: "“Orchard”" })).toBeFocused();
    await press(page, button(page, "Details"));
    const last = button(page, "Take it out of the sky");
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await last.click({ trial: true }); // nothing covers it
  });

test("a title is only ever text", async ({ page }) => {
  await open(page);
  const title = '<img src=x onerror="window.pwned=1">';
  await ink(page, "New star").fill(title);
  await page.keyboard.press("Enter");
  await expect(page.getByText(`“${title}” is in the sky.`)).toBeVisible();
  await page.reload();
  await expect(inSky(page, title)).toBeVisible();
  expect(await page.evaluate(() => "pwned" in window)).toBe(false);
});
