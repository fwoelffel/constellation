import { expect, test, type Page } from "@playwright/test";
import { button, closeNotebook, goal, NOW, open, select, settled, star, pickInMenu } from "./helpers";

const goals = [
  goal("p", "Travel", 200, 120),
  goal("a", "Tickets", 200, 205, { parentIds: ["p"] }),
  goal("b", "Passport", 1900, 1500, { due: "2027-01-12" }),
];
const zoom = (page: Page) =>
  page.locator(".sky-scroll").evaluate((e) => Number(getComputedStyle(e).getPropertyValue("--zoom")));
const centre = async (page: Page, title: string) => {
  const box = (await star(page, title).locator(".glyph").boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("zooms with the wheel on what is under the pointer", async ({ page }) => {
  await open(page, goals);
  await page.locator(".sky-scroll").evaluate((e) => e.scrollTo(0, 0));
  const { x, y } = await centre(page, "Tickets");
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -200);
  await expect.poll(() => zoom(page)).toBeCloseTo(Math.exp(0.4), 3);
  const after = await centre(page, "Tickets");
  expect(Math.abs(after.x - x)).toBeLessThan(2);
  expect(Math.abs(after.y - y)).toBeLessThan(2);
});

test("shows the whole sky, where only titles with room are left", async ({ page }) => {
  await open(page, goals);
  await button(page, "Show all").click();
  await expect.poll(() => zoom(page)).toBeLessThan(0.46);
  for (const title of ["Travel", "Tickets", "Passport"]) await expect(star(page, title)).toBeInViewport({ ratio: 0.99 });
  const title = (name: string) => star(page, name).locator(".title");
  await expect(title("Travel")).toHaveCSS("opacity", "1");
  await expect(title("Tickets")).toHaveCSS("opacity", "0");
  await star(page, "Tickets").hover();
  await expect(title("Tickets")).toHaveCSS("opacity", "1");
});

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 4 });
  await page.waitForTimeout(100); // held still: not thrown
}

test("drags the sky from its background", async ({ page }) => {
  await open(page, goals);
  await page.locator(".sky-scroll").evaluate((e) => e.scrollTo(100, 0));
  const { x, y } = await centre(page, "Tickets");
  await drag(page, { x: x + 200, y }, -40, -60);
  await page.mouse.up();
  const after = await centre(page, "Tickets");
  expect([Math.round(x - after.x), Math.round(y - after.y)]).toEqual([40, 60]);
});

test("pulls a star and what it is linked to, which then go back", async ({ page }) => {
  await open(page, goals);
  await page.locator(".sky-scroll").evaluate((e) => e.scrollTo(0, 0));
  const [held, linked] = [await centre(page, "Tickets"), await centre(page, "Travel")];
  await drag(page, held, 120, 90);
  const pulled = await centre(page, "Tickets");
  expect([Math.round(pulled.x - held.x), Math.round(pulled.y - held.y)]).toEqual([120, 90]);
  await expect.poll(async () => (await centre(page, "Travel")).x - linked.x).toBeGreaterThan(60);
  await page.mouse.up();
  await expect(page.locator(".star.open")).toHaveCount(0);
  await expect.poll(() => centre(page, "Tickets")).toEqual(held);
  await expect.poll(() => centre(page, "Travel")).toEqual(linked);
  // Links are back to percentages, that follow the size of the window.
  await expect(page.locator(".links line:not([x1$='%'])")).toHaveCount(0);
  await select(page, "Tickets"); // a click still opens it
});

test("drags the sky even from a star when the system asks to reduce motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals);
  await page.locator(".sky-scroll").evaluate((e) => e.scrollTo(100, 0));
  const [a, b] = [await centre(page, "Tickets"), await centre(page, "Travel")];
  await drag(page, a, -40, 0);
  await page.mouse.up();
  expect(Math.round(b.x - (await centre(page, "Travel")).x)).toBe(40);
});

test("flies to a goal opened from the notebook", async ({ page }) => {
  await open(page, goals);
  await expect(star(page, "Passport")).not.toBeInViewport();
  await page.getByRole("region", { name: "Notebook" }).getByRole("button", { name: /Passport/ }).click();
  await expect(star(page, "Passport")).toBeInViewport({ ratio: 0.99 });
});

test("zooms from the keyboard, at once when the system asks to reduce motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals);
  await closeNotebook(page);
  await star(page, "Travel").focus();
  await page.keyboard.press("+");
  expect(await zoom(page)).toBeCloseTo(1.4);
  await page.keyboard.press("0");
  const whole = await zoom(page);
  expect(whole).toBeLessThan(0.6);
  await button(page, "Zoom in").press("Enter");
  expect(await zoom(page)).toBeCloseTo(whole * 1.4);
});

/** How far a star is from the middle of the sky on screen. */
const offCentre = async (page: Page, title: string) => {
  const room = (await page.locator(".sky-scroll").boundingBox())!;
  const box = (await star(page, title).boundingBox())!;
  return Math.hypot(box.x + box.width / 2 - room.x - room.width / 2, box.y + box.height / 2 - room.y - room.height / 2);
};

test("puts the open star in the middle, a little closer, then goes back to the view there was", async ({ page }) => {
  await open(page, goals);
  await closeNotebook(page);
  await page.locator(".sky-scroll").evaluate((e) => e.scrollTo(30, 20));
  const before = await centre(page, "Tickets"); // near the top left corner: the sky has to go past its edges
  await star(page, "Tickets").click();
  await expect.poll(() => zoom(page)).toBe(1.15);
  expect(await offCentre(page, "Tickets")).toBeLessThan(2);

  // No closer from one star to the next.
  await star(page, "Travel").click();
  await expect.poll(() => offCentre(page, "Travel")).toBeLessThan(2);
  expect(await zoom(page)).toBeCloseTo(1.15);

  await page.keyboard.press("Escape");
  await expect.poll(() => centre(page, "Tickets")).toEqual(before);
  expect(await zoom(page)).toBe(1);
});

test("goes back to the whole sky, even after a zoom beside an open star", async ({ page }) => {
  await open(page, goals);
  await closeNotebook(page);
  await button(page, "Show all").click();
  await settled(page);
  const [height, before] = [await zoom(page), await centre(page, "Passport")];
  await star(page, "Passport").click();
  await expect.poll(() => zoom(page)).toBe(1);
  await button(page, "Zoom in").click();
  await expect.poll(() => zoom(page)).toBeCloseTo(1.4);
  await page.keyboard.press("Escape");
  await expect.poll(() => centre(page, "Passport")).toEqual(before);
  expect(await zoom(page)).toBe(height);
});

test("stays where the sky is taken on the way back", async ({ page }) => {
  await open(page, goals);
  await star(page, "Tickets").click();
  await expect.poll(() => zoom(page)).toBe(1.15);
  await page.keyboard.press("Escape");
  await page.locator(".sky-scroll").hover();
  await page.mouse.wheel(0, -200);
  await settled(page);
  const chosen = await zoom(page);
  expect(chosen).toBeGreaterThan(1.2);
  await star(page, "Travel").click();
  await expect.poll(() => zoom(page)).toBeCloseTo(chosen * 1.15);
  await page.keyboard.press("Escape");
  await expect.poll(() => zoom(page)).toBeCloseTo(chosen);
});

test("does not move for a star in view when the system asks to reduce motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals);
  await page.locator(".sky-scroll").evaluate((e) => e.scrollTo(0, 0));
  const before = await centre(page, "Tickets");
  await star(page, "Tickets").click();
  await expect(page.locator(".star.open")).toHaveCount(1);
  const after = await centre(page, "Tickets");
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.1);
  expect(await zoom(page)).toBe(1);
});

const scrollTo = (page: Page, x: number, y: number) =>
  page.locator(".sky-scroll").evaluate((e, [x, y]) => e.scrollTo(x!, y!), [x, y]);
const view = (page: Page) =>
  page.locator(".sky-scroll").evaluate((e) => {
    const { left, top, width } = e.querySelector(".sky")!.getBoundingClientRect();
    return [left, top, width].map(Math.round);
  });

test("goes to the end of its moves when the sky is only pressed", async ({ page }) => {
  await open(page, goals);
  await scrollTo(page, 30, 20);
  const before = await view(page);
  await star(page, "Tickets").dblclick();
  await expect.poll(() => zoom(page)).toBe(1.15);
  expect(await offCentre(page, "Tickets")).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  await page.mouse.click(700, 600);
  await settled(page);
  expect(await view(page)).toEqual(before);
});

test("goes back to a view that was chosen on the way back", async ({ page }) => {
  await open(page, goals);
  await scrollTo(page, 0, 0);
  await star(page, "Tickets").click();
  await settled(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await page.mouse.wheel(0, -40);
  await settled(page);
  const chosen = await view(page);
  await star(page, "Travel").click();
  await settled(page);
  await page.keyboard.press("Escape");
  await settled(page);
  // To the pixel, but for the rounding of scrolls.
  for (const [i, value] of (await view(page)).entries()) expect(Math.abs(value - chosen[i]!)).toBeLessThan(2);
});

test("zooms out from where it is on the way back", async ({ page }) => {
  await open(page, goals);
  await button(page, "Show all").click();
  await settled(page);
  await star(page, "Tickets").click();
  await settled(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(350);
  const height = await zoom(page);
  await button(page, "Zoom out").click();
  await settled(page);
  expect(await zoom(page)).toBeLessThan(height);
});

test("leaves the sky to the hand that already holds it when the star closes", async ({ page }) => {
  await open(page, goals);
  await star(page, "Tickets").click();
  await settled(page);
  await page.mouse.move(700, 600);
  await page.mouse.down();
  await page.mouse.move(650, 600, { steps: 3 });
  await page.keyboard.press("Escape");
  await page.mouse.move(600, 560, { steps: 5 });
  const held = await view(page);
  await settled(page);
  expect(await view(page)).toEqual(held);
  await page.mouse.up();
});

test("goes back at once when the system asks to reduce motion, even far from the star", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, goals);
  await scrollTo(page, 0, 0);
  const before = await view(page);
  await page.getByRole("region", { name: "Notebook" }).getByRole("button", { name: /Passport/ }).click();
  await expect(star(page, "Passport")).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press("Escape");
  expect(await view(page)).toEqual(before);
});

test("goes where a star will rest, not where its springs have it", async ({ page }) => {
  await open(page, goals);
  await pickInMenu(page, "Tidy the sky");
  await page.waitForTimeout(100);
  await page.getByRole("region", { name: "Notebook" }).getByRole("button", { name: /Tickets/ }).click();
  await settled(page);
  await expect(star(page, "Tickets")).not.toHaveAttribute("style", /translate/);
  expect(await offCentre(page, "Tickets")).toBeLessThan(2);
});

test("keeps the star that gets the focus on the way back in view", async ({ page }) => {
  await open(page, goals);
  await closeNotebook(page);
  await scrollTo(page, 0, 0);
  await star(page, "Tickets").click();
  await settled(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await star(page, "Tickets").press("Tab");
  await settled(page);
  await expect(star(page, "Passport")).toBeFocused();
  await expect(star(page, "Passport")).toBeInViewport({ ratio: 0.99 });
});

test("goes back to a star that was opened before the browser had brought it into view", async ({ page }) => {
  await open(page, goals);
  await closeNotebook(page);
  await scrollTo(page, 0, 0);
  // Safari brings what gets the focus into view a little later: Enter may come first.
  await star(page, "Passport").evaluate((element: HTMLElement) => {
    element.focus({ preventScroll: true });
    element.click();
  });
  await settled(page);
  await page.keyboard.press("Escape");
  await settled(page);
  await expect(star(page, "Passport")).toBeFocused();
  await expect(star(page, "Passport")).toBeInViewport({ ratio: 0.99 });
});

test("goes back to the edge of the sky, that the card has moved", async ({ page }) => {
  await open(page, goals.slice(0, 2));
  await closeNotebook(page);
  await button(page, "Zoom in").click();
  await settled(page);
  await scrollTo(page, 5000, 0);
  const before = await view(page);
  await star(page, "Tickets").focus();
  await settled(page); // the browser may bring it into view a little later
  await scrollTo(page, 5000, 0);
  await settled(page);
  await page.keyboard.press("Enter");
  await settled(page);
  await page.keyboard.press("Escape");
  await settled(page);
  expect(await view(page)).toEqual(before);
});

test("opens the star that is pressed while the sky moves", async ({ page }) => {
  await page.clock.install({ time: NOW });
  await open(page, goals);
  await scrollTo(page, 0, 0);
  await star(page, "Tickets").click();
  await settled(page);
  // The time of the page waits: on a slow machine, the star would be gone before the press.
  await page.clock.pauseAt(NOW.getTime() + 60_000);
  const before = await centre(page, "Travel");
  await page.keyboard.press("Escape");
  await page.clock.runFor(300);
  const { x, y } = await centre(page, "Travel");
  expect(Math.hypot(x - before.x, y - before.y)).toBeGreaterThan(5);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.clock.runFor(120);
  await page.mouse.up();
  await page.clock.resume();
  await expect(page.locator(".star.open")).toContainText("Travel");
  await settled(page);
  expect(await offCentre(page, "Travel")).toBeLessThan(2);
});

test("shows the star that gets the focus back when a link is given up", async ({ page }) => {
  await open(page, goals);
  await star(page, "Tickets").click();
  await button(page, "Link an existing goal").click();
  await settled(page);
  await star(page, "Passport").focus();
  await expect(star(page, "Tickets")).not.toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(star(page, "Tickets")).toBeFocused();
  await expect(star(page, "Tickets")).toBeInViewport();
});
