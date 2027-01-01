// Keeps the fingerprinted files on the device: GitHub Pages lets them be kept for ten minutes only. Built by `vite.config.ts` in browser mode.
// All the rest goes to the network without passing through here: the page, which names the files of its version, and the skies.

/** The files of this version, written by the build: this worker changes with each of them. */
const FILES = new Set(__FILES__);
const FINGERPRINTED = /^\/assets\/[^/]+-[\w-]{8}\.(js|css|avif|woff2)$/;

/** Removes the files of the versions before, which no tab needs: a new worker only takes over once they are all closed. */
async function clean() {
  const cache = await caches.open("assets");
  const old = (await cache.keys()).filter(({ url }) => !FILES.has(new URL(url).pathname));
  await Promise.all(old.map((request) => cache.delete(request)));
}

addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname, search } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin || search || !FINGERPRINTED.test(pathname)) return;
  // Each time a page of this version opens, and not on "activate": with no tab open, WebKit may show the worker an empty cache, refuse it, or lose what is removed.
  if (pathname.endsWith(".js") && FILES.has(pathname)) event.waitUntil(clean().catch(() => {}));
  const answer = async () => {
    const cache = await caches.open("assets").catch(() => null); // a browser may refuse it
    const kept = await cache?.match(request, { ignoreVary: true });
    if (kept) return kept;
    const response = await fetch(request);
    if (cache && response.status === 200) event.waitUntil(cache.put(request, response.clone()).catch(() => {})); // or the device is full
    return response;
  };
  event.respondWith(answer());
});
