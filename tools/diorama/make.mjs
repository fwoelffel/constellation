// Draws the pictures of the diorama style into `src/ui/styles/diorama/`: `npm install` here once, then `node make.mjs [part of a name] [passes]`. A few minutes, on a computer with a graphics card.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const here = import.meta.dirname;
const out = path.join(here, "../../src/ui/styles/diorama");
const [only = "", passes = "96"] = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript" };
const server = http.createServer((ask, answer) => {
  const file = path.join(here, path.normalize(new URL(ask.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  fs.readFile(file, (error, data) =>
    error ? answer.writeHead(404).end() : answer.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "text/plain" }).end(data),
  );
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
const save = (id, url) => fs.writeFileSync(path.join(out, "images", `${id}.webp`), Buffer.from(url.split(",")[1], "base64"));
fs.mkdirSync(path.join(out, "images"), { recursive: true });
const places = {};
for (const light of ["day", "night"])
  for (const season of ["green", "autumn", "winter"])
    for (const name of ["far", "meadow", "glen", "hill", "brook", "things", ...(season === "green" ? ["waiting", "clouds"] : [])]) {
      const id = name === "waiting" || name === "clouds" ? `${name}-${light}` : `${name}-${season}-${light}`;
      if (!id.includes(only)) continue;
      const [start, page] = [Date.now(), await open(season, light)];
      if (name === "things" || name === "waiting") {
        const sheet = await page.evaluate((isWaiting) => window.sheet(isWaiting), name === "waiting");
        save(id, sheet.url);
        places[id] = { size: sheet.size, ...sheet.places };
      } else for (const [part, url] of Object.entries(await page.evaluate((one) => window.make(one), name))) save(id.replace(name, part), url);
      if (name === "meadow") places.ground ??= await page.evaluate(() => window.ground());
      console.log(id, Date.now() - start, "ms");
      await page.close();
    }
await browser.close();
server.close();
// Read again at the end: several of these can run at once, each for its part.
const file = path.join(out, "places.json");
fs.writeFileSync(
  file,
  JSON.stringify({ ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}), ...places })
    .replaceAll('],"', '],\n"')
    .replaceAll('},"', '},\n"') + "\n",
);
