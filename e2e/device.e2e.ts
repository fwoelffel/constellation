// What the service worker keeps on the device: with the built app, as the development server has none.
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { expect, test as base, type Page } from "@playwright/test";
import { begin } from "./helpers";

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".avif": "image/avif", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

type Site = { url: string; files: Map<string, Buffer>; broken: Set<string>; asked: string[] };
const test = base.extend<{ site: Site }>({
  /** It forbids the browser to keep anything by itself: what is not asked again comes from the worker. */
  // oxlint-disable-next-line no-empty-pattern -- Playwright asks for the braces
  site: async ({}, provide) => {
    const folder = process.env.BUILT_FOLDER!; // built by playwright.config.ts
    const entries = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    const files = new Map(entries.map(({ parentPath, name }) => [join(parentPath, name).slice(folder.length), readFileSync(join(parentPath, name))]));
    const site: Site = { url: "", files, broken: new Set(), asked: [] };
    const server = createServer((request, response) => {
      const path = request.url!.split("?")[0]!;
      site.asked.push(path);
      const body = site.files.get(path === "/" ? "/index.html" : path);
      response.writeHead(!body ? 404 : site.broken.has(path) ? 500 : 200, { "Cache-Control": "no-store", "Content-Type": TYPES[extname(path)] ?? (path === "/" ? "text/html" : "application/json") });
      response.end(body);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    site.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    await provide(site);
    server.closeAllConnections();
    server.close();
  },
});

const isThere = (page: Page) => expect(page.locator('.tn-stage[data-there="true"]').first()).toBeAttached();
const keptFiles = (page: Page) =>
  page.evaluate(async () => (await (await caches.open("assets")).keys()).map(({ url }) => new URL(url).pathname));
/** Opens the app twice: the worker only sees what is asked after it has come. */
async function openKept(page: Page, site: Site) {
  await page.goto(site.url);
  await page.evaluate(() => navigator.serviceWorker.ready.then(({ active }) => active!.state === "activated" || new Promise((done) => active!.addEventListener("statechange", done))));
  await page.reload();
  await isThere(page);
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test("the files of the app stay on the device, but neither the page nor a sky", async ({ page, site }) => {
  await openKept(page, site);
  await expect.poll(async () => (await keptFiles(page)).filter((path) => /hill|things|index-.*js/.test(path)).length).toBe(3);
  site.files.set("/mine.json", Buffer.from('{"version":1,"goals":[]}'));
  const kept = await keptFiles(page);
  site.asked.length = 0;
  await page.goto(`${site.url}?sky=/mine.json`);
  await isThere(page);
  await page.evaluate(() => fetch("/api/sky"));
  // Not that nothing is asked: on a slow machine, Chromium may start the page by day, whose pictures were never there, before Playwright makes it night.
  expect(site.asked.filter((path) => kept.includes(path))).toEqual([]);
  expect(site.asked).toEqual(expect.arrayContaining(["/", "/mine.json", "/api/sky"]));
  expect((await keptFiles(page)).filter((path) => !path.startsWith("/assets/"))).toEqual([]);
});

test("an error is not kept: the file is asked again", async ({ page, site }) => {
  const sheet = [...site.files.keys()].find((path) => path.includes("waiting-night"))!;
  site.broken.add(sheet);
  await openKept(page, site);
  expect(await keptFiles(page)).not.toContain(sheet);
  site.broken.clear();
  await page.reload();
  await isThere(page);
  await expect.poll(() => keptFiles(page)).toContain(sheet);
});

/** WebKit sometimes refuses the files of the device to a worker that takes over. */
const REFUSED = `{ const open = caches.open.bind(caches); let isFirst = true; caches.open = (name) => (isFirst ? ((isFirst = false), Promise.reject(new TypeError("Internal error"))) : open(name)); }`;
for (const [when, before] of [["", ""], [", even when the browser refuses at first", REFUSED]] as const)
  test(`a new version shows at once, and the files of the one before go once its tabs are closed${when}`, async ({ browserName, playwright, site }) => {
    // A real profile: in a private window, WebKit keeps nothing more once the worker has changed.
    const context = await playwright[browserName].launchPersistentContext(mkdtempSync(join(tmpdir(), "constellation-profile-")));
    const page = await context.newPage();
    await openKept(page, site);
    const old = [...site.files.keys()].find((path) => /index-.*\.js$/.test(path))!;
    await expect.poll(() => keptFiles(page)).toContain(old);

    const next = "/assets/index-version2.js";
    const renamed = (path: string) => Buffer.from(site.files.get(path)!.toString().replaceAll(old, next));
    site.files.set("/index.html", renamed("/index.html")).set("/sw.js", Buffer.from(before + renamed("/sw.js"))).set(next, site.files.get(old)!).delete(old);
    const other = await context.newPage();
    await other.goto(site.url);
    await isThere(other);
    await expect(other.locator(`script[src="${next}"]`)).toBeAttached();
    await other.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      await registration.update();
      const coming = registration.installing;
      if (coming) await new Promise((done) => coming.addEventListener("statechange", done));
    });
    // The tab of the version before is still open: what it needs is no longer on the site, but still here.
    expect(await page.evaluate(async (path) => (await fetch(path)).status, old)).toBe(200);

    const last = await context.newPage();
    await last.goto("about:blank");
    await page.close();
    await other.close();
    await expect(async () => {
      await last.goto(site.url);
      const files = await keptFiles(last);
      await last.goto("about:blank"); // or this tab would hold the worker of before
      expect(files).toContain(next);
      expect(files).not.toContain(old);
    }).toPass();
    await context.close();
  });

test.describe("when the browser refuses the worker", () => {
  test.use({ serviceWorkers: "block" });
  test("the app works without it", async ({ page, site }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(site.url);
    await isThere(page);
    await expect(begin(page).or(page.getByText("Your sky is empty."))).toBeVisible();
    expect(errors).toEqual([]);
  });
});
