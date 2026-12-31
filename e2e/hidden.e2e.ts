import { expect, test, type Page } from "@playwright/test";
import { begin, button, inSky, index, kept, named, open, trip } from "./helpers";

const choose = async (page: Page, name: "Shown" | "Hidden") => {
  await button(page, "Menu").click();
  await page.getByRole("group", { name: "Goals" }).getByRole("radio", { name }).click();
  await page.keyboard.press("Escape");
};
/** Nowhere in the page, attributes included: a screen reader would say them. */
const expectNoGoal = async (page: Page) => {
  const html = await page.locator("#root").innerHTML();
  for (const { title } of trip) expect(html).not.toContain(title);
};

for (const [name, viewport] of [["a computer", { width: 1280, height: 800 }], ["a phone", { width: 390, height: 844 }]] as const)
  test(`hidden goals leave no word on the page of ${name}, until they are shown again`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await open(page, trip);
    await expect(begin(page)).toBeVisible();
    await choose(page, "Hidden");
    await expect(page.getByText("The goals are hidden.")).toBeVisible();
    await expectNoGoal(page);

    await button(page, "Look around").click();
    await expect(page.locator(".tn-voice").getByRole("button", { name: "The whole sky" })).toBeVisible();
    for (const key of ["i", "n", "ArrowRight", "ArrowRight", "ArrowLeft"]) {
      await page.keyboard.press(key);
      await expectNoGoal(page);
    }
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await button(page, "Menu").click();
    await expect(button(page, "Import")).toBeDisabled();
    await expect(button(page, "Export")).toBeDisabled();

    await page.reload();
    await expect(page.getByText("The goals are hidden.")).toBeVisible();
    await expectNoGoal(page);

    await choose(page, "Shown");
    await expect(begin(page)).toBeVisible();
    await expect(inSky(page, "Japan")).toBeVisible();
    expect(await kept(page, "constellation:goals")).toBeNull();
  });

test("hiding the goals closes the open star and the page of every star, which comes back with them", async ({ page }) => {
  await open(page, trip);
  await button(page, "Every star").click();
  await expect(index(page)).toBeVisible();
  await inSky(page, "Japan").click();
  await choose(page, "Hidden");
  await expect(index(page)).toHaveCount(0);
  await expectNoGoal(page);
  await choose(page, "Shown");
  await expect(index(page)).toBeVisible();
  await expect(named(page, "Japan").or(inSky(page, "Japan")).first()).toBeVisible();
});

test("on a phone, the dots and a finger still lead from one constellation to the next, by their number", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("constellation:goals", "hidden"));
  await open(page, trip);
  const dots = page.getByRole("navigation", { name: "Constellations" });
  const dot = (name: string) => dots.getByRole("button", { name, exact: true });
  await expect(dots.getByRole("button")).toHaveCount(4);
  await expect(dot("The whole sky")).toHaveAttribute("aria-current");
  await dot("Constellation 2 of 2").click();
  await expect(dot("Constellation 2 of 2")).toHaveAttribute("aria-current");
  await expectNoGoal(page);
  await dot("The whole sky").click();
  await expect(dot("The whole sky")).toHaveAttribute("aria-current");

  if (browserName !== "chromium") return; // only there can a test move a finger
  const finger = await page.context().newCDPSession(page);
  const swipe = async (from: number, to: number) => {
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      finger.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: 200 }] });
    await touch("touchStart", from);
    for (let i = 1; i <= 6; i++) await touch("touchMove", from + ((to - from) * i) / 6);
    await touch("touchEnd");
  };
  await swipe(320, 60);
  await expect(dot("Constellation 1 of 2")).toHaveAttribute("aria-current");
  await swipe(320, 60);
  await expect(dot("Constellation 2 of 2")).toHaveAttribute("aria-current");
  await swipe(60, 320);
  await expect(dot("Constellation 1 of 2")).toHaveAttribute("aria-current");
  await expectNoGoal(page);
});

test("the menu does not move under the mouse when the goals are hidden", async ({ page }) => {
  await open(page, trip);
  await button(page, "Menu").click();
  const hidden = page.getByRole("radio", { name: "Hidden" });
  const before = await hidden.boundingBox();
  await hidden.click();
  await expect(page.getByText("The goals are hidden.")).toBeVisible();
  expect(await hidden.boundingBox()).toEqual(before);
});

test("an empty sky with hidden goals asks for nothing", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("constellation:goals", "hidden"));
  await open(page);
  await expect(page.getByText("The goals are hidden.")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(button(page, "Look around")).toHaveCount(0);
});
