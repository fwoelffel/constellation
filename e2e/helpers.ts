import { expect, type Locator, type Page } from "@playwright/test";

export const KEY = "constellation:sky";
export const NOW = new Date("2027-01-10T12:00:00+01:00");

export type StoredGoal = {
  id: string; title: string; due: string | null; done: boolean; doneOn?: string; markedOn?: string; checkOn?: string; failed?: boolean; synced?: boolean; galaxyIds?: string[]; parentIds: string[]; x: number; y: number;
};

export const goal = (id: string, title: string, x: number, y: number, over: Partial<StoredGoal> = {}): StoredGoal => ({
  id, title, x, y, due: null, done: false, parentIds: [], ...over,
});

/** Opens the app with a fixed clock, optionally on a stored sky (seeded once, so reloads keep later changes). */
export async function open(page: Page, goals?: StoredGoal[]) {
  await page.clock.setFixedTime(NOW);
  if (goals) await seedRaw(page, JSON.stringify({ version: 1, goals }));
  await page.goto("/");
}

export async function seedRaw(page: Page, raw: string) {
  await page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(key!, value!);
    }
  }, [KEY, raw]);
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A star button: its accessible name is "title, state[, due]". */
export const star = (page: Page, title: string): Locator =>
  page.getByRole("button", { name: new RegExp(`^${escape(title)}, (done|failed|to do|\\d+ of \\d+)`) });

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
export const titleField = (page: Page) => page.getByRole("textbox").first();
export const dueField = (page: Page) => page.locator('input[name="due"]');
export const doneOnField = (page: Page) => page.getByLabel(/^Completion date/);
// Exact names: a sub-goal checkbox is named by its title, which may contain "done".
export const doneBox = (page: Page) => page.getByRole("checkbox", { name: "Done", exact: true });
export const failedBox = (page: Page) => page.getByRole("checkbox", { name: "Failed", exact: true });
export const childField = (page: Page) => page.getByRole("textbox", { name: "New sub-goal", exact: true });
export const card = (page: Page, title: string) =>
  page.getByRole("region", { name: `Goal “${title}”`, exact: true });
export const alert = (page: Page, text: string | RegExp) => page.getByRole("alert").filter({ hasText: text });

/** Clicks a key of the menu of the bar. */
export async function pickInMenu(page: Page, name: string) {
  await button(page, "Menu").click();
  await button(page, name).click();
}

export async function create(page: Page, title: string, due?: string) {
  await button(page, "New goal").click();
  await titleField(page).fill(title);
  if (due) await dueField(page).fill(due);
  await button(page, "Create").click();
  // Its card is ready for a first sub-goal.
  await expect(childField(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(star(page, title)).toBeFocused();
}

export async function addChild(page: Page, parent: string, title: string) {
  await select(page, parent);
  await childField(page).fill(title);
  await childField(page).press("Enter");
  await expect(star(page, title)).toBeVisible();
  await expect(childField(page)).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(star(page, parent)).toBeFocused();
}

/** Closes the notebook, whose rows repeat the titles of the sky. */
export async function closeNotebook(page: Page) {
  const close = page.getByRole("region", { name: "Notebook" }).getByRole("button", { name: "Close" });
  if (await close.isVisible()) await close.click();
}

/** Opens the card of a star, closing any other card first. */
export async function select(page: Page, title: string) {
  await page.keyboard.press("Escape");
  await star(page, title).click();
  await expect(card(page, title)).toBeVisible();
}

/** Waits for the camera to stop. */
export async function settled(page: Page) {
  await page.locator(".sky").evaluate(async (sky) => {
    const place = () => JSON.stringify(sky.getBoundingClientRect());
    const wait = () => new Promise((done) => setTimeout(done, 100));
    for (let still = 0, before = place(); still < 3; before = place()) {
      await wait();
      still = place() === before ? still + 1 : 0;
    }
  });
}

export type Box = { left: number; top: number; right: number; bottom: number };

/** Real on-screen rectangle of a star: its button and its title, which may sit outside the button. */
export async function starBox(page: Page, title: string): Promise<Box> {
  const parts = [
    await star(page, title).boundingBox(),
    await page.getByText(title, { exact: true }).filter({ visible: true }).first().boundingBox(),
  ].map((b) => b!);
  return {
    left: Math.min(...parts.map((b) => b.x)),
    top: Math.min(...parts.map((b) => b.y)),
    right: Math.max(...parts.map((b) => b.x + b.width)),
    bottom: Math.max(...parts.map((b) => b.y + b.height)),
  };
}

export async function expectNoOverlap(page: Page, titles: string[]) {
  await page.keyboard.press("Escape");
  await closeNotebook(page);
  await expect(page.locator(".voyage canvas")).toHaveCount(0); // stars are on their way until then
  await expect(async () => {
    // All at once: the stars may still be moving.
    const clashes = await page.locator(".star").evaluateAll((stars, titles) => {
      const boxes = titles.map((title) => {
        const name = stars.map((star) => star.querySelector(".title")!).find((other) => other.textContent === title)!;
        const [a, b] = [name.closest(".star")!.getBoundingClientRect(), name.getBoundingClientRect()];
        return {
          title,
          left: Math.min(a.left, b.left), top: Math.min(a.top, b.top),
          right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom),
        };
      });
      return boxes.flatMap((a, i) => boxes.slice(i + 1).flatMap((b) =>
        a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
          ? [`${a.title} / ${b.title}`] : []));
    }, titles);
    expect(clashes).toEqual([]);
  }).toPass({ timeout: 5000 });
}

/** Safari does not give the focus to a checkbox that is clicked, on any page. */
export const clickFocuses = (browserName: string) => browserName !== "webkit";

export const VISITS = "constellation:visits";

/** Opens the next interface, on a stored sky and as if it was last seen on the day `last`. */
export async function openTonight(page: Page, goals?: StoredGoal[], last?: string) {
  await page.clock.setFixedTime(NOW);
  if (goals) await seedRaw(page, JSON.stringify({ version: 1, goals }));
  if (last) await seedVisit(page, last);
  await page.goto("/?tonight");
}

export async function seedVisit(page: Page, day: string) {
  await page.addInitScript(([key, value]) => {
    if (localStorage.getItem(key!) === null) localStorage.setItem(key!, value!);
  }, [VISITS, JSON.stringify({ day, before: null })]);
}

export const kept = (page: Page, key = KEY) => page.evaluate((key) => localStorage.getItem(key), key);
/** A star named in a sentence. */
export const named = (page: Page, title: string) => page.getByRole("link", { name: `“${title}”`, exact: true });
/** Words being written into a sentence. */
export const ink = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
/** A star of the next interface, by the start of its name: near or from afar, the other view may still be fading. */
export const inSky = (page: Page, name: string) =>
  page.locator(".tn-scene:not([inert])").getByRole("button", { name: new RegExp(`^${escape(name)}`) });
