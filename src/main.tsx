import { StrictMode } from "react";
import { flushSync } from "react-dom";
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
const tonightStore = createLocalStorageFlagStore("constellation:tonight", () => window.localStorage);
// The interface chosen in the menu, unless the address asks for one with ?tonight or ?tonight=false.
// The next one has no read-only mode yet: the current one answers instead.
const isTonight = (params.has("tonight") ? isOn("tonight") : tonightStore.load()) && !isOn("readonly");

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

const loadNext = () => import("@/ui/tonight/Tonight");
const sheets = [...document.styleSheets]; // of the current interface: the next one brings its own
const [store] = await Promise.all([createStore(), isTonight && loadNext()]);
const given = { session: createSkySession({ store, clock, ids: createBrowserIds() }), pauseStore, file, isShared: !!address };
const root = createRoot(document.getElementById("root")!);

async function show(isNext: boolean, isSwitched: boolean) {
  const next = isNext && (await loadNext());
  const visits = visitStore.open(clock.today()); // by either interface: the next one tells how long you were away
  // The rules of an interface for every button would reach the other one.
  for (const sheet of document.styleSheets) sheet.disabled = sheets.includes(sheet) === isNext;
  const shown = { ...given, isSwitched, onSwitch: () => void switchTo(!isNext) };
  // At once, or the page could be painted with the style sheet of the other one.
  flushSync(() =>
    root.render(
      <StrictMode>{next ? <next.Tonight {...shown} visits={visits} visitStore={visitStore} /> : <App {...shown} />}</StrictMode>,
    ),
  );
}

/** On the same session, without a reload: it would lose what is not saved, or still on its way to the server. */
async function switchTo(isNext: boolean) {
  await show(isNext, true);
  tonightStore.save(isNext);
  // In the address too, which goes before the choice that is kept.
  const url = new URL(location.href);
  if (isNext) url.searchParams.set("tonight", "true");
  else url.searchParams.delete("tonight");
  history.replaceState(null, "", url);
}

await show(isTonight, false);
