import { chmod, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serve } from "./serve";

const goal = { id: "a", title: "Piano", due: null, done: false, parentIds: [], x: 0, y: 0 };
const sky = (goals: unknown[] = [goal]) => JSON.stringify({ version: 1, goals });

let folder: string;
let server: Server;
let base: string;
const log = vi.spyOn(console, "error").mockImplementation(() => {});

async function start(data = join(folder, "data")) {
  server = await serve({ dist: join(folder, "dist"), folder: data, port: 0 });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  log.mockClear();
  folder = await mkdtemp(join(tmpdir(), "serve-"));
  await mkdir(join(folder, "data"));
  await mkdir(join(folder, "dist/assets"), { recursive: true });
  await writeFile(join(folder, "dist/index.html"), "<h1>app</h1>");
  await writeFile(join(folder, "dist/assets/app-123.js"), "run()");
  await writeFile(join(folder, "dist/icon-192.png"), "");
  await writeFile(join(folder, "dist/assets/glen-123.avif"), "");
  await writeFile(join(folder, "dist/manifest.webmanifest"), "{}");
  await start();
});
afterEach(() => {
  server.close();
  server.closeAllConnections();
});

const file = () => join(folder, "data/sky.json");
const get = () => fetch(`${base}/api/sky`);
const put = (body: string, version?: string) =>
  fetch(`${base}/api/sky`, { method: "PUT", body, headers: version ? { "Sky-Version": version } : {} });
const versionOf = (response: Response) => response.headers.get("Sky-Version");

describe("sky API", () => {
  it("gives an empty sky, then what was written", async () => {
    const empty = await get();
    expect([empty.status, versionOf(empty), empty.headers.get("Cache-Control")]).toEqual([200, "none", "no-store"]);
    expect(await empty.json()).toEqual({ version: 1, goals: [] });

    const written = await put(sky(), "none");
    expect(written.status).toBe(204);
    const next = await get();
    expect(versionOf(next)).toBe(versionOf(written));
    expect(await next.text()).toBe(sky());
  });

  it("keeps the journal of the sky", async () => {
    const journal = [{ at: "2027-05-04T12:00:00.000Z", id: "a", field: "title", to: "Piano" }];
    await put(JSON.stringify({ version: 1, goals: [goal], journal }), "none");
    expect(await (await get()).json()).toEqual({ version: 1, goals: [goal], journal });
  });

  it("writes the known fields only", async () => {
    await put(JSON.stringify({ version: 1, goals: [{ ...goal, extra: 1 }], other: 2 }), "none");
    expect(await readFile(file(), "utf8")).toBe(sky());
  });

  it("refuses a change made on an old version, and tells the current one", async () => {
    const current = versionOf(await put(sky(), "none"));
    const refused = await put(sky([]), "none");
    expect([refused.status, versionOf(refused)]).toEqual([412, current]);
    expect(await readFile(file(), "utf8")).toBe(sky());
  });

  it.each([
    ["no version", sky([]), undefined, 400],
    ["not JSON", "nope", "current", 400],
    ["a cycle", sky([{ ...goal, parentIds: ["a"] }]), "current", 400],
    ["more than 10 MB", sky() + " ".repeat(10_000_000), "current", 413],
  ])("refuses %s and keeps the file", async (_, body, version, status) => {
    const current = versionOf(await put(sky(), "none"))!;
    const refused = await put(body, version && current);
    expect([refused.status, versionOf(refused)]).toEqual([status, current]);
    expect(await readFile(file(), "utf8")).toBe(sky());
  });

  it("refuses a body too long that does not announce its size", async () => {
    const body = new ReadableStream({
      start(controller) {
        for (let i = 0; i < 20; i++) controller.enqueue(new Uint8Array(1_000_000));
        controller.close();
      },
    });
    const init = { method: "PUT", body, duplex: "half", headers: { "Sky-Version": "none" } } as RequestInit;
    expect((await fetch(`${base}/api/sky`, init)).status).toBe(413);
  });

  it("gives an unreadable file as it is", async () => {
    await writeFile(file(), "certainly not a sky");
    const response = await get();
    expect([response.status, await response.text()]).toEqual([200, "certainly not a sky"]);
    expect((await put(sky(), versionOf(response)!)).status).toBe(204); // starting over is allowed
  });

  it("gives no version when the file is there but cannot be read", async () => {
    await mkdir(file());
    const response = await get();
    expect([response.status, versionOf(response)]).toEqual([500, null]);
  });

  it("gives other sites no permission", async () => {
    for (const method of ["OPTIONS", "POST", "DELETE"]) {
      const response = await fetch(`${base}/api/sky`, { method, headers: { Origin: "https://example.com" } });
      expect(response.status).toBe(405);
      expect([...response.headers.keys()].filter((name) => name.startsWith("access-control"))).toEqual([]);
    }
  });
});

describe("server", () => {
  it("serves the app, and nothing else", async () => {
    const page = await fetch(`${base}/?sky=demo-sky.json`);
    expect([page.status, await page.text()]).toEqual([200, "<h1>app</h1>"]);
    expect(page.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(page.headers.get("Cache-Control")).toBe("no-cache");
    expect(page.headers.get("Content-Security-Policy")).toBe("frame-ancestors 'none'");
    const script = await fetch(`${base}/assets/app-123.js`);
    expect(script.headers.get("Content-Type")).toBe("text/javascript; charset=utf-8");
    expect(script.headers.get("Cache-Control")).toContain("immutable");
    const typeOf = async (path: string) => (await fetch(base + path)).headers.get("Content-Type");
    expect(await typeOf("/icon-192.png")).toBe("image/png");
    expect(await typeOf("/assets/glen-123.avif")).toBe("image/avif");
    expect(await typeOf("/manifest.webmanifest")).toBe("application/manifest+json");
    for (const path of ["/nowhere", "/..%2fdata/sky.json", "//", "/%"]) {
      expect((await fetch(base + path)).status).toBe(404);
    }
    expect((await fetch(base, { method: "POST" })).status).toBe(405);
  });

  it("sends its texts compressed to those who can read them", async () => {
    const read = async (path: string, accepted: string) => {
      const response = await fetch(base + path, { headers: { "Accept-Encoding": accepted } });
      return [response.headers.get("Content-Encoding"), response.headers.get("Vary"), await response.text()];
    };
    expect(await read("/", "gzip, br")).toEqual(["gzip", "Accept-Encoding", "<h1>app</h1>"]);
    expect(await read("/", "identity")).toEqual([null, "Accept-Encoding", "<h1>app</h1>"]);
    expect(await read("/icon-192.png", "gzip")).toEqual([null, null, ""]);
  });

  it("says how to fix a folder it cannot write in, and keeps the sky readable", async () => {
    expect(log).not.toHaveBeenCalled();
    server.close();
    await writeFile(file(), sky());
    await chmod(join(folder, "data"), 0o500);
    await start();
    expect(log.mock.calls.join()).toMatch(/chown -R \d+:\d+/);
    const response = await get();
    expect(await response.text()).toBe(sky());
    const refused = await put(sky([]), versionOf(response)!);
    expect([refused.status, versionOf(refused)]).toEqual([500, versionOf(response)]);
    expect(log.mock.calls.join()).not.toContain("Piano");
    await chmod(join(folder, "data"), 0o700);
  });
});
