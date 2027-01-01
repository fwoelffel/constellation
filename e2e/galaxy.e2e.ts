// One galaxy looked at alone.
import { expect, test, type Page } from "@playwright/test";
import { begin, button, goal, heading, inSky, line, named, open, seedRaw } from "./helpers";

const [health, travel] = [{ galaxyIds: ["h"] }, { galaxyIds: ["t"] }];
const raw = JSON.stringify({
  version: 1,
  goals: [
    goal("m", "Marathon", { due: "2027-10-17", ...health }),
    goal("s", "Shoes", { parentIds: ["m"], done: true, ...health }),
    goal("j", "Japan", travel),
    goal("b", "Budget", { parentIds: ["j"], ...travel }),
    goal("c", "Cooking", { parentIds: ["b", "m"], galaxyIds: ["h", "t"] }),
    goal("k", "Knife", { parentIds: ["c"] }),
    goal("a", "Aurora"),
  ],
  galaxies: [{ id: "h", name: "Health" }, { id: "t", name: "Travel" }],
});
const seen = (page: Page, name: string) => page.getByText(`You are looking at ${name}.`);
const back = (page: Page) => page.locator(".tn-voice").getByRole("button", { name: "Back to all the galaxies" });
const list = (page: Page, title: RegExp) => page.getByRole("region", { name: title });

test.beforeEach(async ({ page }) => {
  await seedRaw(page, raw);
  await open(page);
});

test("a galaxy is looked at alone from every star, with what helps it, until the page is loaded again", async ({ page }) => {
  await button(page, "Every star").click();
  await button(page, "Look at it alone").first().click();
  await expect(seen(page, "Health")).toBeVisible();
  const health = list(page, /^Health, 1 of 4 lit/);
  await expect(health.getByText("Knife")).toBeVisible(); // in no galaxy, but it helps
  await expect(health.getByText("Japan")).toHaveCount(0);
  await expect(health.getByText("also helps Budget")).toBeVisible();
  await expect(inSky(page, "Marathon")).toBeVisible();
  await expect(inSky(page, "Japan")).toHaveCount(0);

  await begin(page).click();
  await expect(seen(page, "Health")).toBeVisible();
  await button(page, "See the whole galaxy").click();
  await expect(page.getByText("One star shines")).toBeVisible();

  await back(page).click();
  await expect(list(page, /^Every star, 1 of 7 lit/)).toBeVisible();
  await expect(seen(page, "Health")).toHaveCount(0);

  await button(page, "Look at it alone").first().click();
  await page.reload();
  await expect(inSky(page, "Japan")).toBeVisible();
  await expect(seen(page, "Health")).toHaveCount(0);
});

test("the page of a star leads to its galaxies, and the star stays open", async ({ page }) => {
  await button(page, "Every star").click();
  await line(page, "Cooking").first().click();
  await button(page, "Look only at Health").click();
  await expect(list(page, /^Health/)).toBeVisible();
  await expect(heading(page).first()).toContainText("Cooking");
  await expect(heading(page).first()).toBeFocused();
  await button(page, "Look only at Travel").click();
  await expect(list(page, /^Travel/)).toBeVisible();
  await expect(inSky(page, "Cooking")).toBeVisible();

  // It also helps the marathon, which is in the other one.
  await named(page, "Marathon").click();
  await expect(list(page, /^Every star/)).toBeVisible();
  await expect(heading(page).first()).toContainText("Marathon");
  await expect(inSky(page, "Marathon")).toBeVisible();
});

test("a star written in a galaxy joins it, and one taken out of it stays open", async ({ page }) => {
  await button(page, "Every star").click();
  await button(page, "Look at it alone").first().click();
  await button(page, "New star").click();
  await page.getByRole("main").getByRole("textbox", { name: "New star" }).fill("Sleep");
  await page.keyboard.press("Enter");
  await expect(list(page, /^Health, 1 of 5 lit/)).toBeVisible();
  await line(page, "Sleep").click();
  await expect(page.getByText("It belongs to Health.")).toBeVisible();

  await button(page, "Health").first().click();
  await button(page, "Take it out").first().click();
  await expect(list(page, /^Every star, 1 of 8 lit/)).toBeVisible();
  await expect(heading(page).first()).toContainText("Sleep");
});

test("a star cut from its parent announces what it brings to the valley of the galaxy", async ({ page }) => {
  await page.evaluate(() => {
    const sky = JSON.parse(localStorage.getItem("constellation:sky")!);
    sky.goals.find((g: { id: string }) => g.id === "b").galaxyIds = ["h"];
    localStorage.setItem("constellation:sky", JSON.stringify(sky));
  });
  await page.reload();
  await button(page, "Every star").click();
  await line(page, "Budget").click();
  const light = page.locator(".tn-voice").getByRole("button", { name: /^light it$/i }).first();
  await light.click();
  const said = async () => (await heading(page).first().innerText()).replace(/\s+/g, " ");
  const whole = await said();
  await button(page, "Look only at Health").click();
  await expect(list(page, /^Health/)).toBeVisible();
  expect(await said()).not.toBe(whole); // a home, as for any main star
});

test("on a phone, the galaxy is named over each constellation, and by its first dot", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Every star").click();
  await button(page, "Look at it alone").first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "The whole galaxy")).toBeVisible();
  await begin(page).click();
  await expect(seen(page, "Health")).toBeInViewport();
  await back(page).click();
  await expect(button(page, "The whole sky")).toBeVisible();
});
