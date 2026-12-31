import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, type Page } from "@playwright/test";
import { begin, button, type StoredGoal } from "../helpers";

const folder = process.env.SKY_FOLDER!; // set by playwright.config.ts
const path = join(folder, "sky.json");

export const onDisk = () => (existsSync(path) ? readFileSync(path, "utf8") : null);
export const writeRaw = (raw: string) => writeFileSync(path, raw);
export const write = (goals: StoredGoal[], galaxies: { id: string; name: string }[] = []) =>
  writeRaw(JSON.stringify({ version: 1, goals, galaxies }));
export const protect = (isProtected: boolean) => chmodSync(folder, isProtected ? 0o500 : 0o700);

/** Every test starts without a sky: they share the one of the server. */
export function startEmpty() {
  test.beforeEach(() => {
    protect(false);
    rmSync(path, { force: true });
  });
  test.afterEach(() => protect(false));
}

export async function light(page: Page) {
  await begin(page).click();
  await button(page, "light it").click();
}
export const isLit = (page: Page) => page.getByText("“Piano” is lit.");

/** The user comes back to the page. */
export const comeBack = (page: Page) => page.evaluate(() => void window.dispatchEvent(new Event("focus")));

export const API = "**/api/sky";
export const cut = (page: Page) => page.route(API, (route) => route.abort());
export const repair = (page: Page) => page.unroute(API);
