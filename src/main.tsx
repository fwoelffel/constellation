import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { createBrowserClock } from "@/adapters/browser-clock";
import { createBrowserIds } from "@/adapters/browser-ids";
import { fetchSky } from "@/adapters/fetch-sky";
import { createLocalStorageFlagStore } from "@/adapters/local-storage-flag-store";
import { createLocalStorageLanguageStore } from "@/adapters/local-storage-language-store";
import { createLocalStorageSeasonStore } from "@/adapters/local-storage-season-store";
import { createLocalStorageSkyStore } from "@/adapters/local-storage-sky-store";
import { createLocalStorageVisitStore } from "@/adapters/local-storage-visit-store";
import { createMemorySkyStore } from "@/adapters/memory-sky-store";
import { formatSky, parseSky } from "@/adapters/parse-sky";
import { createServerSkyStore } from "@/adapters/server-sky-store";
import type { Language, VisitStore } from "@/application/ports";
import { createSkySession } from "@/application/sky-session";
import { App } from "@/ui/App";
import { language, setLanguage } from "@/ui/language";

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
const listStore = createLocalStorageFlagStore("constellation:list", () => window.localStorage);
const languageStore = createLocalStorageLanguageStore(() => window.localStorage, navigator.languages);
const seasonStore = createLocalStorageSeasonStore("constellation:season", () => window.localStorage);
const accentStore = createLocalStorageSeasonStore("constellation:accent", () => window.localStorage);
const file = { format: formatSky, parse: parseSky };

const loadNext = () => import("@/ui/tonight/Tonight");
const sheets = [...document.styleSheets]; // of the current interface: the next one brings its own
const [store] = await Promise.all([createStore(), isTonight && loadNext()]);
const session = createSkySession({ store, clock, ids: createBrowserIds() });
const given = {
  session,
  pauseStore,
  file,
  isShared: !!address,
  onLanguage() {
    const other = language() === "en" ? "fr" : "en";
    follow(other);
    if (!address) session.setLanguage(other);
  },
};
const root = createRoot(document.getElementById("root")!);
let draw = () => {}; // the interface on screen, in the language of the moment

async function show(isNext: boolean, isSwitched: boolean) {
  const next = isNext && (await loadNext());
  const visits = visitStore.open(clock.today()); // by either interface: the next one tells how long you were away
  // The rules of an interface for every button would reach the other one.
  for (const sheet of document.styleSheets) sheet.disabled = sheets.includes(sheet) === isNext;
  const shown = { ...given, isSwitched, onSwitch: () => void switchTo(!isNext) };
  draw = () =>
    root.render(
      <StrictMode>
        {next ? (
          <next.Tonight
            {...shown}
            visits={visits}
            visitStore={visitStore}
            seasonStore={seasonStore}
            accentStore={accentStore}
            listStore={listStore}
          />
        ) : (
          <App {...shown} />
        )}
      </StrictMode>,
    );
  // At once, or the page could be painted with the style sheet of the other one.
  flushSync(draw);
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

// Never by loading the page again: a sky the browser does not keep would be lost.
function speak(chosen: Language) {
  setLanguage(chosen);
  document.documentElement.lang = chosen;
  draw();
}
/** This device remembers it too, for when the sky cannot be read. */
function follow(chosen: Language) {
  languageStore.save(chosen);
  speak(chosen);
}

// The language goes with the sky, except with one from elsewhere: it does not choose for who looks at it.
const ofSky = () => (address ? undefined : session.getState().language);
let known = ofSky();
if (known) follow(known);
else speak(languageStore.load());
session.subscribe(() => {
  const chosen = ofSky();
  if (chosen === known) return;
  known = chosen;
  if (chosen && chosen !== language()) follow(chosen); // on another device, or in an imported file
});

await show(isTonight, false);
