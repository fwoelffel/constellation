import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, kept, open, sky, undo, type StoredGoal } from "./helpers";

test("the season turns with the days: the old one fades, then goes; “Reduce motion” changes it at once", async ({ page }) => {
  const days = page.getByRole("slider", { name: "Let the days pass" });
  const season = (name: string) => page.locator(`.tn-visit[data-season="${name}"]`);
  const gone = page.locator(".tn-season[data-gone]");
  await open(page, sky);
  await button(page, "Look around on my own").click();
  await expect(season("winter")).toBeVisible();

  /** The colours of the sky that comes, or is there. */
  const air = () => page.locator(".tn-season:not([data-gone]) > .tn-sky").evaluate((e) => getComputedStyle(e).backgroundImage);
  const winter = await air();

  await days.fill("60");
  await expect(season("spring")).toBeVisible();
  await expect(gone).not.toHaveCount(0);
  await expect(gone).toHaveCount(0);
  // The land of the new season is where the old one was.
  expect(await placesOf(page)).toHaveLength(1);
  const spring = await air();

  // Between two seasons, the sky has some of both: 1 March is a little more than halfway.
  await days.fill("50");
  await expect(season("spring")).toBeVisible();
  await expect.poll(air).not.toBe(spring);
  expect(await air()).not.toBe(winter);
  await expect(gone).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await days.fill("0");
  await expect(season("winter")).toBeVisible();
  expect(await gone.count()).toBe(0);
});

test("the season chosen in the menu stays, whatever the day, until it follows the date again", async ({ page }) => {
  const season = (name: string) => page.locator(`.tn-visit[data-season="${name}"]`);
  const choice = (name: string) => page.getByRole("group", { name: "Season" }).getByRole("radio", { name });
  await open(page, sky, "2027-01-09");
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
  const color = () => page.locator(".tn-menu").evaluate((e) => getComputedStyle(e).backgroundColor);
  await open(page, sky, "2027-01-09");
  await button(page, "Menu").click();
  await expect(choice("Colour", "Like the season")).toBeChecked();
  const winter = await color();
  await choice("Colour", "Forest").click();
  await expect.poll(color).not.toBe(winter);
  const summer = await color();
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

test("day and night follow the theme of the system, until one of them is chosen in the menu", async ({ page }) => {
  const light = (name: string) => page.locator(`.tn-app[data-light="${name}"]`);
  const choice = (name: string) => page.getByRole("group", { name: "Ambience" }).getByRole("radio", { name });
  await open(page, sky, "2027-01-09");
  await expect(light("night")).toBeVisible();
  const bar = page.locator('meta[name="theme-color"]'); // of the browser
  const dark = (await bar.getAttribute("content"))!;
  await page.emulateMedia({ colorScheme: "light" });
  await expect(light("day")).toBeVisible();
  await expect(bar).not.toHaveAttribute("content", dark);

  await button(page, "Menu").click();
  await expect(choice("Like the system")).toBeChecked();
  await choice("Night").click();
  await expect(light("night")).toBeVisible();
  await page.reload();
  await expect(light("night")).toBeVisible();

  await button(page, "Menu").click();
  await expect(choice("Night")).toBeChecked();
  await choice("Like the system").click();
  await expect(light("day")).toBeVisible();
  expect(await kept(page, "constellation:ambience")).toBeNull();
});

test("the ambiences, the valley, the seasons and the colours are pictures on one line each, under the name of the one chosen or pointed at", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, sky, "2027-01-09");
  await button(page, "Menu").click();
  for (const [group, count, automatic, before, other] of [
    ["Goals", 2, "Shown", "Shown", "Hidden"],
    ["Ambience", 3, "Like the system", "Day", "Night"],
    ["Valley", 3, "As the stars light up", "In full colour", "Full of life"],
    ["Season", 5, "Automatic", "Summer", "Autumn"],
    ["Colour", 5, "Like the season", "Forest", "Sand"],
  ] as const) {
    const line = page.getByRole("group", { name: group });
    const choices = line.getByRole("radio");
    await expect(choices).toHaveCount(count);
    const boxes = await choices.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
    expect(new Set(boxes.map(({ y }) => y)).size).toBe(1);
    for (const { width, height } of boxes) expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    const name = line.locator("legend");
    await expect(name).toHaveText(`${group}: ${automatic}`);
    await line.getByRole("radio", { name: other }).hover();
    await expect(name).toHaveText(`${group}: ${other}`);
    await page.mouse.move(0, 0);
    await expect(name).toHaveText(`${group}: ${automatic}`);
    await line.getByRole("radio", { name: other }).click();
    await line.getByRole("radio", { name: other }).press("ArrowLeft"); // the mouse stays on the last
    await expect(name).toHaveText(`${group}: ${before}`);
  }
});

test("only the reflections in view ripple, and none while the sky turns", async ({ page }) => {
  const lit = { done: true, doneOn: "2026-12-20", markedOn: "2026-12-20" };
  const lights = ["Piano", "Garden", "Marathon", "Japan"].map((title, i) => goal(`l${i}`, title, lit));
  // A constellation of its own for each, or lone stars would share their view.
  const helpers = lights.map(({ id }, i) => goal(`h${i}`, `Help ${i}`, { ...lit, parentIds: [id] }));
  /** The ripples that run, and how many of them nobody sees. */
  const ripples = () => {
    const running = document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "tn-ripple" && a.playState === "running");
    const unseen = running.filter((a) => {
      const { left, right } = (a.effect as KeyframeEffect).target!.getBoundingClientRect();
      return right < -50 || left > innerWidth + 50;
    });
    return { some: running.length > 0, unseen: unseen.length };
  };
  await open(page, [...lights, ...helpers], "2027-01-09");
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
  await open(page, [goal("p", "Piano"), goal("j", "Japan")]);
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

test("by day, what waits for its star is in pencil, and takes its colours when it is lit", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, [goal("p", "Piano"), goal("j", "Japan")]);
  await begin(page).click();
  const thing = page.locator(".tn-scene:not([data-off]) .tn-find");
  await expect(thing.locator(".tn-sketch")).toHaveCount(2);
  for (const drawing of await thing.locator(".tn-shown").all()) await expect(drawing).toHaveCSS("opacity", "0");
  await expect(page.locator(".tn-scene:not([data-off]) mask")).toHaveCount(0); // the ground is all there

  await button(page, "light it").click();
  const lit = thing.and(page.locator("[data-lit]"));
  await expect(lit.locator(".tn-shown")).toHaveCSS("opacity", "1");
  await expect(lit.locator(".tn-sketch")).toHaveCSS("opacity", "0");
  await expect(thing.and(page.locator(":not([data-lit])")).locator(".tn-sketch")).toHaveCSS("opacity", "1");
  await undo(page).click();
  await expect(thing.locator(".tn-sketch").first()).toHaveCSS("opacity", "1");
  await expect(lit).toHaveCount(0);
});

test("the valley shows as much as is chosen in the menu, without waiting for its stars", async ({ page }) => {
  const choice = (name: string) => page.getByRole("group", { name: "Valley" }).getByRole("radio", { name });
  const part = (name: string) => page.locator(`.tn-scene:not([data-off]) ${name}`);
  const see = async (name: string, opacity: string) => {
    for (const one of await part(name).all()) await expect(one).toHaveCSS("opacity", opacity, { timeout: 15_000 });
  };
  await open(page, [goal("m1", "Live in the country"), goal("m2", "Sail")]);
  await button(page, "Look around on my own").click();
  await see(".tn-shown", "0");

  await button(page, "Menu").click();
  await expect(choice("As the stars light up")).toBeChecked();
  await choice("In full colour").click();
  await see(".tn-shown", "1");
  await see(".tn-lamp", "0");
  await see(".tn-alive", "0");
  await expect(part("mask")).toHaveCount(0);
  await expect(part(".tn-come")).toHaveCount(0);

  await choice("Full of life").click();
  await see(".tn-lamp", "1");
  await see(".tn-alive", "1");
  await expect(part(".tn-mirror:not([data-lit])")).toHaveCount(0);

  await page.reload();
  await button(page, "Look around on my own").click();
  await see(".tn-lamp", "1");
  await button(page, "Menu").click();
  await expect(choice("Full of life")).toBeChecked();
  await choice("As the stars light up").click();
  await see(".tn-shown", "0");
  await see(".tn-lamp", "0");
  expect(await kept(page, "constellation:valley")).toBeNull();
});

test("a star lit in a valley in full colour brings its life there, and hides nothing on the way", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("constellation:valley", "colours"));
  await open(page, [goal("m1", "Live in the country"), goal("m2", "Sail")]);
  await begin(page).click();
  const thing = page.locator(".tn-scene:not([data-off]) .tn-find");
  await expect(thing.locator(".tn-shown").first()).toHaveCSS("opacity", "1");
  await button(page, "light it").click();
  await expect(thing.and(page.locator("[data-lit]"))).toHaveCount(1);
  const lowest = await thing.locator(".tn-shown").evaluateAll(async (all) => {
    let least = 1;
    for (const since = performance.now(); performance.now() - since < 1500; await new Promise(requestAnimationFrame))
      least = Math.min(least, ...all.map((one) => Number(getComputedStyle(one).opacity)));
    return least;
  });
  expect(lowest).toBe(1);
  await expect(thing.and(page.locator("[data-lit]")).locator(".tn-lamp")).toHaveCSS("opacity", "1", { timeout: 15_000 });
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
/** Where the layers of the valley start: in one place, or something is not where it should be. */
const placesOf = (page: Page) =>
  inValley(page, ".tn-land .tn-layer").evaluateAll((all) => [...new Set(all.map((one) => Math.round(one.getBoundingClientRect().left)))]);
/** The valley of a lit home by an unlit star, on this evening. */
async function seeValley(page: Page, day: string, ...more: StoredGoal[]) {
  await open(page, [goal("m1", "Live in the country", { done: true, doneOn: "2026-12-20" }), goal("m2", "Sail"), ...more]);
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
    const more = name === "walkers" ? [goal("m27", "Plant trees", lit)] : [goal("m29", "Plant trees", lit), goal("m10", "Learn to swim", lit)];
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
    await seeValley(page, day, goal("m25", "Watch birds", { done: true, doneOn: "2026-12-20", parentIds: ["m1"] }));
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
    await seeValley(page, day, goal("m25", "Watch birds", { done: true, doneOn: "2026-12-20", parentIds: ["m1"] }));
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
  await seeValley(page, "2027-10-11", goal("m25", "Watch birds", { parentIds: ["m1"] }));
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
  const homes = [1, 2, 3].flatMap((i) => [goal(`m1${i}`, `Home ${i}`, lit), goal(`h${i}`, `Help ${i}`, { ...lit, parentIds: [`m1${i}`] })]);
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
  expect(await placesOf(page)).toHaveLength(1);
});

test("the lake, its shore and what stands there go by together when the view turns", async ({ page }) => {
  const lit = { done: true, doneOn: "2026-12-20" };
  await seeValley(page, "2027-01-18", goal("m3", "Read more", lit), goal("m31", "Read a novel", { ...lit, parentIds: ["m3"] }));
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
  // Browsers let things that slide each by itself drift apart: only one may, or bridges leave their river.
  await expect(page.locator(".tn-trails")).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  const sliding = () => document.getAnimations()
    .filter((one) => (one as CSSTransition).transitionProperty === "transform")
    .map((one) => (one.effect as KeyframeEffect).target!)
    .filter((one) => one.closest(".tn-scene")).map((one) => one.getAttribute("class"));
  await expect.poll(() => page.evaluate(sliding)).toEqual(["tn-land"]);
  await expect.poll(async () => (await gaps()).gap).toBeLessThan(1);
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

for (const scheme of ["light", "dark"] as const)
  test(`what was lit tonight stays lit when another level of the valley is chosen (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addInitScript(() => localStorage.setItem("constellation:valley", "colours"));
    await open(page, [goal("m1", "Live in the country"), goal("m2", "Sail")]);
    await begin(page).click();
    await button(page, "light it").click();
    await button(page, "Next: Sail").click();
    await button(page, "See the whole sky").click();
    const part = (name: string) => page.locator(`.tn-scene:not([data-off]) .tn-find[data-lit] ${name}`).first();
    await expect(part(".tn-lamp")).toHaveCSS("opacity", "1", { timeout: 15_000 });
    await expect(part(".tn-shown")).toHaveCSS("opacity", "1", { timeout: 15_000 });
    const thing = await part(".tn-shown").evaluateHandle((one) => one.closest(".tn-find")!);
    await button(page, "Menu").click();
    for (const name of ["As the stars light up", "In full colour", "Full of life", "In full colour", "Full of life", "As the stars light up"]) {
      await page.getByRole("group", { name: "Valley" }).getByRole("radio", { name }).click();
      const least = await thing.evaluate(async (one) => {
        let least = 1;
        for (const since = performance.now(); performance.now() - since < 500; await new Promise(requestAnimationFrame))
          for (const lit of one.querySelectorAll(".tn-shown, .tn-lamp")) least = Math.min(least, Number(getComputedStyle(lit).opacity));
        return least;
      });
      expect(least, name).toBe(1);
    }
  });

test("the Milky Way lies along the links by night, golden once lit, and not by day nor to a star that failed", async ({ page }) => {
  const kid = (id: string, over: Partial<StoredGoal> = {}) => goal(id, id, { parentIds: ["j"], ...over });
  const rivers = () =>
    page.locator(".tn-scene:not([data-off]) .tn-milk").evaluateAll((all) =>
      all.map((el) => `${el.closest<SVGElement>("[data-from]")?.dataset["from"]} ${(el as SVGElement).dataset["hue"]} ${el.getAttribute("href")?.startsWith("data:image/png")}`).toSorted());
  await open(page, [goal("j", "Japan"), kid("lit", { done: true }), kid("todo"), kid("failed", { failed: true })]);
  await expect.poll(rivers).toEqual(["lit warm true", "todo cold true"]);

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(rivers).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(rivers).toEqual(["lit warm true", "todo cold true"]);
});
