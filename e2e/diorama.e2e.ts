import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, inSky, open, trip } from "./helpers";

/** The parts of the valley that are in the view, once its pictures are there. */
const stage = (page: Page) => page.locator(".tn-scene:not([inert]) .tn-stage").first();
const evening = [...trip, goal("m", "Give a concert"), goal("l", "Learn a piece", { parentIds: ["m"] })];
/** Opens the app, on another day than the one of the tests if one is given. */
async function visit(page: Page, day?: string) {
  await open(page, evening, "2027-01-09");
  if (!day) return;
  await page.clock.setFixedTime(new Date(`${day}T21:00:00+02:00`));
  await page.reload();
}

for (const [name, viewport] of [["a computer", { width: 1280, height: 800 }], ["a phone", { width: 390, height: 844 }]] as const)
  test.describe(`on ${name}`, () => {
    test.use({ viewport });

    test("a whole visit goes without an error, and a star lights what it brings", async ({ page }) => {
      const errors: string[] = [];
      // WebKit says on Linux that it does not know a word of the viewport of index.html.
      page.on("console", (message) => message.type() === "error" && !message.text().includes("interactive-widget") && errors.push(message.text()));
      page.on("pageerror", (error) => errors.push(error.message));
      await visit(page);
      await expect(stage(page)).toHaveAttribute("data-there", "true");
      await expect(stage(page)).toHaveCSS("opacity", "1");
      await begin(page).click();
      await expect(begin(page)).toHaveCount(0);
      const voice = page.locator(".tn-voice");
      const end = page.locator('[data-mode="end"]');
      for (let i = 0; i < 8 && (await end.count()) === 0; i++) {
        if (await page.getByText("“Give a concert” is one star away").isVisible()) {
          await button(page, "Light it").click();
          await expect(inSky(page, "Give a concert, done")).toBeVisible();
          await expect(page.locator(".tn-scene:not([inert]) .tn-find[data-lit]")).toHaveCount(3);
        }
        const words = await voice.innerText();
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => voice.innerText()).not.toBe(words);
      }
      await expect(end).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  });

test("the visit goes on when the pictures of the valley cannot be downloaded", async ({ page }) => {
  await page.route("**/*.avif*", (route) => (route.request().resourceType() === "image" ? route.abort() : route.continue()));
  await visit(page);
  await expect(stage(page)).toHaveAttribute("data-there", "true");
  await begin(page).click();
  await expect(begin(page)).toHaveCount(0);
  await expect(inSky(page, "Japan")).toBeVisible();
});

test("it rains on some evenings, but not when motion is reduced", async ({ page }) => {
  await visit(page, "2027-05-21");
  const rain = page.locator('[data-falls="rain"]');
  await expect(rain).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(rain).toBeHidden();
});

test("the hill is not painted again when a star is lit: its grass and its bench would vanish for a moment", async ({ page }) => {
  await open(page, [goal("a", "Alpha"), goal("b", "Beta", { parentIds: ["a"] })]);
  await button(page, "Look around on my own").click();
  await page.evaluate(() => {
    const painted = new MutationObserver((all) => (document.body.dataset["painted"] = String(all.length)));
    for (const canvas of document.querySelectorAll(".tn-hill canvas")) painted.observe(canvas, { attributes: true, attributeFilter: ["width", "height"] });
  });
  await inSky(page, "Beta").click();
  await page.getByRole("button", { name: "Light it" }).first().click();
  await expect(page.locator("main").getByText("“Beta” is lit.")).toBeVisible();
  await expect(page.locator(".tn-hill canvas")).not.toHaveCount(0);
  await expect(page.locator("body")).not.toHaveAttribute("data-painted");
});

test("every hill is painted from the same bitmaps: from an image, Safari takes half a second for each", async ({ page }) => {
  await page.addInitScript(() => {
    const sources = new Set<CanvasImageSource>();
    const draw = CanvasRenderingContext2D.prototype.drawImage as (...all: unknown[]) => void;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, source: CanvasImageSource, ...where: unknown[]) {
      if (this.canvas.closest(".tn-hill") && !(source instanceof HTMLCanvasElement)) {
        sources.add(source);
        document.documentElement.dataset["sources"] = [...sources].map((one) => one.constructor.name).join(" ");
      }
      draw.call(this, source, ...where);
    } as typeof CanvasRenderingContext2D.prototype.drawImage;
  });
  await visit(page);
  await expect(stage(page)).toHaveAttribute("data-there", "true");
  expect(await page.locator(".tn-hill canvas").count()).toBeGreaterThan(1);
  await expect(page.locator("html")).toHaveAttribute("data-sources", "ImageBitmap ImageBitmap"); // the grass and what stands on it
});

test("the far shore has no edge along the horizon: the sky goes on between its hills", async ({ page }) => {
  await page.goto("/");
  for (const name of ["green-day", "autumn-day", "winter-day", "green-night", "autumn-night", "winter-night", "dark-green-night", "dark-autumn-night", "dark-winter-night"]) {
    const share = await page.evaluate(async (src) => {
      const image = Object.assign(new Image(), { src });
      await image.decode();
      const [w, k] = [image.width, image.height / 224];
      const pen = Object.assign(document.createElement("canvas"), { width: w, height: image.height }).getContext("2d")!;
      pen.drawImage(image, 0, 0);
      const row = (y: number) => pen.getImageData(0, y * k, w, 1).data;
      const [above, under] = [row(482 - 376 - 1 / k), row(482 - 376)]; // on each side of the horizon of the stage
      let cut = 0;
      for (let x = 3; x < w * 4; x += 4) if (under[x]! - above[x]! > 200) cut++;
      return cut / w;
    }, `/src/ui/diorama/images/far-${name}.avif`);
    expect(share, name).toBeLessThan(0.05); // only a few crests are right there
  }
});

test("a shooting star crosses the clear nights, each time elsewhere, unless the valley is held", async ({ page }) => {
  await visit(page);
  const shooting = page.locator(".tn-shooting");
  const place = () => shooting.getAttribute("style");
  const first = await place();
  // It waits for more than a minute: the test goes straight to its end.
  await shooting.evaluate((star) => star.getAnimations()[0]!.finish());
  await expect.poll(place).not.toBe(first);
  await expect(shooting).not.toHaveCSS("animation-name", "none");
  await button(page, "Every star").click();
  await button(page, "Hold the valley still").click();
  await expect(shooting).toHaveCSS("animation-name", "none");
  await expect(shooting).toHaveCSS("opacity", "0");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(shooting).toHaveCount(0);
});

test("no shooting star crosses the rain, nor a sky whose motion is reduced", async ({ page }) => {
  await visit(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".tn-shooting")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".tn-shooting")).toHaveCSS("opacity", "0");
  await page.clock.setFixedTime(new Date("2027-05-21T21:00:00+02:00"));
  await page.reload();
  await expect(stage(page)).toHaveAttribute("data-there", "true");
  await expect(page.locator(".tn-shooting")).toHaveCount(0);
});

test("the season before stays until the pictures of the next one are there, which the menu downloads beforehand", async ({ page }) => {
  let send = () => {};
  const isSent = new Promise<void>((resolve) => (send = resolve));
  const asked: string[] = [];
  await page.route("**/*-autumn-night.avif*", async (route) => {
    if (route.request().resourceType() !== "image") return route.continue();
    asked.push(route.request().url());
    await isSent;
    await route.continue();
  });
  await visit(page);
  await expect(stage(page)).toHaveAttribute("data-there", "true");
  expect(asked).toEqual([]);
  await button(page, "Menu").click();
  await expect.poll(() => asked.length).toBeGreaterThan(0);

  const autumn = page.getByRole("group", { name: "Season" }).getByRole("radio", { name: "Autumn" });
  await autumn.click();
  await expect(autumn).toBeChecked();
  const ground = page.locator(".tn-scene:not([inert]) .tn-ground image").first();
  await page.waitForTimeout(500); // nothing moves
  await expect(ground).toHaveAttribute("href", /winter/);
  await expect(page.locator(".tn-app")).toHaveAttribute("data-season", "winter");
  send();
  await expect(ground).toHaveAttribute("href", /autumn/);
  await expect(page.locator(".tn-app")).toHaveAttribute("data-season", "autumn");
});
