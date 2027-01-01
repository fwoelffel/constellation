import { access, constants, readdir, readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { gzipSync } from "node:zlib";
import { createSkyApi } from "./sky-api";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".avif": "image/avif",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

/** The built app, by path. Read once: no path that comes from a request ever reaches the disk. */
async function readApp(dist: string) {
  const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile());
  const app = new Map(
    await Promise.all(
      files.map(async ({ parentPath, name }) => {
        const path = `/${relative(dist, join(parentPath, name)).split(sep).join("/")}`;
        const headers = {
          "Content-Type": TYPES[extname(name)] ?? "application/octet-stream",
          "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
          "Content-Security-Policy": "frame-ancestors 'none'",
          "X-Content-Type-Options": "nosniff",
        };
        const body = await readFile(join(parentPath, name));
        const isPacked = [".woff2", ".png", ".avif"].includes(extname(name));
        return [path, { headers, body, zipped: isPacked ? null : gzipSync(body) }] as const;
      }),
    ),
  );
  const index = app.get("/index.html");
  if (!index) throw new Error(`No app in ${dist}: run "npm run build:server" first.`);
  return app.set("/", index);
}

type Options = { dist: string; folder: string; port: number };

export async function serve({ dist, folder, port }: Options): Promise<Server> {
  const app = await readApp(dist);
  const api = createSkyApi(folder);

  await access(folder, constants.R_OK | constants.W_OK | constants.X_OK).catch(() => {
    const owner = `${process.getuid?.()}:${process.getgid?.()}`;
    console.error(
      `Cannot write in ${folder}: no change to the sky will be saved. ` +
        `Create the folder mounted there, then give it to the right user: sudo chown -R ${owner} <folder>`,
    );
  });

  const server = createServer((request, response) => {
    const path = request.url!.split("?")[0]!;
    if (path === "/api/sky") return void api(request, response);
    const file = app.get(path);
    if (!file) return void response.writeHead(404).end();
    if (request.method !== "GET" && request.method !== "HEAD") return void response.writeHead(405).end();
    if (!file.zipped) return void response.writeHead(200, file.headers).end(file.body);
    const isZipped = /\bgzip\b/.test(request.headers["accept-encoding"] ?? "");
    response
      .writeHead(200, { ...file.headers, Vary: "Accept-Encoding", ...(isZipped && { "Content-Encoding": "gzip" }) })
      .end(isZipped ? file.zipped : file.body);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject).listen(port, () => resolve(server));
  });
}
