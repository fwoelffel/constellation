import { expect, type Locator, type Page } from "@playwright/test";

export const KEY = "constellation:sky";
export const VISITS = "constellation:visits";
export const NOW = new Date("2027-01-10T12:00:00+01:00");
export const EIGHT_WEEKS_AGO = "2026-11-15";

export type StoredGoal = {
  id: string; title: string; due: string | null; done: boolean; doneOn?: string; markedOn?: string; checkOn?: string; failed?: boolean; synced?: boolean; galaxyIds?: string[]; parentIds: string[];
};

export const goal = (id: string, title: string, over: Partial<StoredGoal> = {}): StoredGoal => ({
  id, title, due: null, done: false, parentIds: [], ...over,
});

export const sky = [
  goal("b", "Finish the book", { done: true, doneOn: "2026-12-20", markedOn: "2026-12-20" }),
  goal("t", "Send the tax return", { due: "2026-12-15" }),
  goal("p", "Piano"),
];
export const trip = [
  goal("j", "Japan", { due: "2027-11-02" }),
  goal("p", "Renew my passport", { parentIds: ["j"], due: "2027-01-05" }),
  goal("k", "Learn the kana", { parentIds: ["j"], done: true }),
  goal("a", "Aurora"),
  goal("g", "Garden"),
  goal("w", "Plant the tomatoes", { parentIds: ["g"] }),
];
export const music = JSON.stringify({ version: 1, goals: [goal("p", "Piano", { due: "2027-06-01" })], galaxies: [{ id: "m", name: "Music" }] });

/** Opens the app with a fixed clock, on a stored sky and as if it was last seen on the day `last`. */
export async function open(page: Page, goals?: StoredGoal[], last?: string) {
  await page.clock.setFixedTime(NOW);
  if (goals) await seedRaw(page, JSON.stringify({ version: 1, goals }));
  if (last) await seedVisit(page, last);
  await page.goto("/");
}

/** Seeded once, so reloads keep later changes. */
export async function seedRaw(page: Page, raw: string) {
  await page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(key!, value!);
    }
  }, [KEY, raw]);
}

export async function seedVisit(page: Page, day: string) {
  await page.addInitScript(([key, value]) => {
    if (localStorage.getItem(key!) === null) localStorage.setItem(key!, value!);
  }, [VISITS, JSON.stringify({ day, before: null })]);
}

export const kept = (page: Page, key = KEY) => page.evaluate((key) => localStorage.getItem(key), key);
/** A star of the saved sky. */
export const saved = async (page: Page, id: string): Promise<StoredGoal | undefined> =>
  JSON.parse((await kept(page))!).goals.find((goal: StoredGoal) => goal.id === id);

/** Another tab rewrites the stored sky. */
export async function elsewhere(page: Page, rewrite: (sky: string) => string) {
  const tab = await page.context().newPage();
  await tab.goto("/icon.svg");
  const next = rewrite((await kept(tab))!);
  await tab.evaluate(([key, value]) => localStorage.setItem(key!, value!), [KEY, next]);
  await tab.close();
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A star of the sky, by the start of its name: near or from afar, the other view may still be fading. */
export const inSky = (page: Page, name: string) =>
  page.locator(".tn-scene:not([inert])").getByRole("button", { name: new RegExp(`^${escape(name)}`) });
/** A star named in a sentence. */
export const named = (page: Page, title: string) => page.getByRole("link", { name: `“${title}”`, exact: true });
/** Words being written into a sentence. */
export const ink = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
export const alert = (page: Page, text: string | RegExp) => page.getByRole("alert").filter({ hasText: text });
export const heading = (page: Page) => page.getByRole("heading", { level: 2 });
export const begin = (page: Page) => button(page, "Begin the visit");
export const undo = (page: Page) => button(page, "Undo").first();

/** Every star, beside the sky on a wide window. */
export const index = (page: Page) => page.getByRole("region", { name: /^Every star/ });
export const backToTheSky = (page: Page) => index(page).getByRole("button", { name: "Back to the sky" });
/** A star written in a list, and its box. */
export const line = (page: Page, title: string) => page.locator(".tn-line").getByRole("button", { name: new RegExp(`^${title}`) });
export const mark = (page: Page, title: string) => page.getByRole("checkbox", { name: title, exact: true });

export async function pickInMenu(page: Page, name: string) {
  await button(page, "Menu").click();
  await button(page, name).click();
}

/** Reaches a control with Tab only, and checks that its focus is seen: a ring, or the thick line under words. */
export async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return expectSeen(target);
    // Without its toolbars, Firefox goes round the end of the page: the other way reaches the rest.
    await page.keyboard.press(i < 30 ? "Tab" : "Shift+Tab");
  }
  throw new Error(`not reachable with Tab: ${target}`);
}
const expectSeen = (target: Locator) =>
  expect.poll(() => target.evaluate((e) => {
    const [own, words] = [getComputedStyle(e), getComputedStyle(e.closest(".tn-pick") ?? e)];
    return (own.outlineStyle !== "none" && parseFloat(own.outlineWidth) >= 2) || words.textDecorationThickness === "3px";
  }), "a focus that is seen").toBe(true);

export async function press(page: Page, target: Locator, key = "Enter") {
  await tabTo(page, target);
  await page.keyboard.press(key);
}
