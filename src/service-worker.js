// Keeps the fingerprinted files on the device: GitHub Pages lets them be kept for ten minutes only. Built by `vite.config.ts` in browser mode.
// All the rest goes to the network without passing through here: the page, which names the files of its version, and the skies.

/** The files of this version, written by the build: this worker changes with each of them. */
const FILES = new Set(__FILES__);
const FINGERPRINTED = /^\/assets\/[^/]+-[\w-]{8}\.(js|css|avif|woff2)$/;

let cleaning;
/** Removes the files of the versions before. WebKit sometimes refuses it while the worker takes over: it is then tried again with the next file asked. */
const clean = () =>
  (cleaning ??= (async () => {
    const cache = await caches.open("assets");
    const old = (await cache.keys()).filter(({ url }) => !FILES.has(new URL(url).pathname));
    await Promise.all(old.map((request) => cache.delete(request)));
  })().catch(() => (cleaning = undefined)));

// A new worker only takes over once every tab of the version before is closed: none of them still needs its files.
addEventListener("activate", (event) => event.waitUntil(clean()));

addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname, search } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin || search || !FINGERPRINTED.test(pathname)) return;
  event.waitUntil(clean());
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
