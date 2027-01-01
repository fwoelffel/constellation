// Draws the pictures of the diorama style into `src/ui/styles/diorama/`: `npm install` here once, then `node make.mjs [part of a name] [passes]`. A few minutes, on a computer with a graphics card.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { markOfSources } from "./sources.mjs";

const here = import.meta.dirname;
const out = path.join(here, "../../src/ui/styles/diorama");
const [only = "", passes = "96"] = process.argv.slice(2);
/** Written here rather than in a file: the development server of the app looks for its dependencies in every HTML page of the repository. */
const PAGE = `<!doctype html>
<script type="importmap">{ "imports": { "three": "./node_modules/three/build/three.module.js", "three/addons/": "./node_modules/three/examples/jsm/" } }</script>
<script type="module" src="page.js"></script>`;
const server = http.createServer((ask, answer) => {
  const { pathname } = new URL(ask.url, "http://x");
  if (pathname === "/") return answer.writeHead(200, { "content-type": "text/html" }).end(PAGE);
  fs.readFile(path.join(here, path.normalize(pathname)), (error, data) => (error ? answer.writeHead(404).end() : answer.writeHead(200, { "content-type": "text/javascript" }).end(data)));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const open = async (season, light) => {
  const page = await browser.newPage();
  const fail = (text) => {
    console.error(text.slice(0, 900));
    process.exit(1);
  };
  page.once("console", (message) => fail(message.text()));
  page.once("pageerror", (error) => fail(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?season=${season}&light=${light}&passes=${passes}`);
  await page.waitForFunction("window.ready", null, { timeout: 15000 });
  return page;
};
/** In AVIF, which a browser cannot write: half the weight of WebP for what stands on the ground. Under 55, the grass is blurred. */
const save = (id, url) => sharp(Buffer.from(url.split(",")[1], "base64")).avif({ quality: 55, effort: 6 }).toFile(path.join(out, "images", `${id}.avif`));
fs.mkdirSync(path.join(out, "images"), { recursive: true });
const places = {};
/** What each picture was drawn from, for a test to tell when the scene has changed since. One with fewer passes is only a draft. */
const drawn = {};
const mark = passes === "96" ? markOfSources() : "draft";
for (const light of ["day", "night"])
  for (const season of ["green", "autumn", "winter"])
    for (const name of ["far", "meadow", "glen", "hill", "brook", "things", ...(season === "green" ? ["waiting", "clouds"] : [])]) {
      const id = name === "waiting" || name === "clouds" ? `${name}-${light}` : `${name}-${season}-${light}`;
      if (!id.includes(only)) continue;
      const [start, page] = [Date.now(), await open(season, light)];
      if (name === "things" || name === "waiting") {
        const sheet = await page.evaluate((isWaiting) => window.sheet(isWaiting), name === "waiting");
        await save(id, sheet.url);
        places[id] = { size: sheet.size, ...sheet.places };
      } else for (const [part, url] of Object.entries(await page.evaluate((one) => window.make(one), name))) await save(id.replace(name, part), url);
      if (name === "meadow") places.ground ??= await page.evaluate(() => window.ground());
      drawn[id] = mark;
      console.log(id, Date.now() - start, "ms");
      await page.close();
    }
await browser.close();
server.close();
// Read again at the end: several of these can run at once, each for its part.
const merged = (file, more) => ({ ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}), ...more });
const file = path.join(out, "places.json");
fs.writeFileSync(file, JSON.stringify(merged(file, places)).replaceAll('],"', '],\n"').replaceAll('},"', '},\n"') + "\n");
const marks = path.join(here, "drawn.json");
fs.writeFileSync(marks, JSON.stringify(merged(marks, drawn), null, 2) + "\n");
