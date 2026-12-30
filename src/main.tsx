import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserClock } from "@/adapters/browser-clock";
import { createBrowserIds } from "@/adapters/browser-ids";
import { fetchSky } from "@/adapters/fetch-sky";
import { createLocalStorageFlagStore } from "@/adapters/local-storage-flag-store";
import { createLocalStorageSkyStore } from "@/adapters/local-storage-sky-store";
import { createLocalStorageVisitStore } from "@/adapters/local-storage-visit-store";
import { createMemorySkyStore } from "@/adapters/memory-sky-store";
import { formatSky, parseSky } from "@/adapters/parse-sky";
import { createServerSkyStore } from "@/adapters/server-sky-store";
import type { VisitStore } from "@/application/ports";
import { createSkySession } from "@/application/sky-session";
import { App } from "@/ui/App";

const params = new URLSearchParams(location.search);
const isOn = (name: string) => (params.get(name) ?? "false") !== "false";
// ?sky=<path or URL> shows that file, and never touches the sky kept in this browser.
const address = params.get("sky");
// ?tonight shows the next interface, which has no read-only mode yet: the current one answers instead.
const isTonight = isOn("tonight") && !isOn("readonly");

async function createStore() {
  if (address) return createMemorySkyStore(await fetchSky(address), { failSaves: true });
  // Chosen when the app is built: "vite build" keeps the sky in the browser, "--mode server" on the server.
  if (import.meta.env.MODE !== "server") return createLocalStorageSkyStore(() => window.localStorage, window);
  return createServerSkyStore({
    request: fetch,
    storage: () => window.localStorage,
    isVisible: () => document.visibilityState === "visible",
    events: [document, window],
  });
}

const clock = createBrowserClock();
const visitStore: VisitStore = address
  ? { open: () => ({ last: null, isAgain: false }) }
  : createLocalStorageVisitStore(() => window.localStorage);
const pauseStore = createLocalStorageFlagStore("constellation:paused", () => window.localStorage);
const file = { format: formatSky, parse: parseSky };

const visits = visitStore.open(clock.today()); // by either interface: the next one tells how long you were away
const sheets = [...document.styleSheets];
const [store, next] = await Promise.all([createStore(), isTonight ? import("@/ui/tonight/Tonight") : null]);
// The rules of the current interface for every button would reach the next one, which has its own style sheet.
if (next) for (const sheet of sheets) sheet.disabled = true;
const given = { session: createSkySession({ store, clock, ids: createBrowserIds() }), pauseStore, file, isShared: !!address };

createRoot(document.getElementById("root")!).render(
  <StrictMode>{next ? <next.Tonight {...given} visits={visits} visitStore={visitStore} /> : <App {...given} />}</StrictMode>,
);
