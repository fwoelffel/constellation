import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserClock } from "@/adapters/browser-clock";
import { createBrowserIds } from "@/adapters/browser-ids";
import { fetchSky } from "@/adapters/fetch-sky";
import { createLocalStorageFlagStore } from "@/adapters/local-storage-flag-store";
import { createLocalStorageLanguageStore } from "@/adapters/local-storage-language-store";
import { createLocalStorageChoiceStore } from "@/adapters/local-storage-choice-store";
import { createLocalStorageSkyStore } from "@/adapters/local-storage-sky-store";
import { createLocalStorageVisitStore } from "@/adapters/local-storage-visit-store";
import { createMemorySkyStore } from "@/adapters/memory-sky-store";
import { formatSky, parseSky } from "@/adapters/parse-sky";
import { createServerSkyStore } from "@/adapters/server-sky-store";
import { createSessionStorageDraftStore } from "@/adapters/session-storage-draft-store";
import type { DraftStore, Language, VisitStore } from "@/application/ports";
import { createSkySession } from "@/application/sky-session";
import { language, setLanguage } from "@/ui/language";
import { App } from "@/ui/App";

// ?sky=<path or URL> shows that file, and never touches the sky kept in this browser.
const address = new URLSearchParams(location.search).get("sky");

async function createStore() {
  if (address) return createMemorySkyStore(await fetchSky(address), { failSaves: true });
  // Chosen when the app is built: "vite build" keeps the sky in the browser, "--mode server" on the server.
  if (import.meta.env.MODE !== "server") return createLocalStorageSkyStore(() => window.localStorage, window);
  return createServerSkyStore({
    request: fetch,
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
const seasonStore = createLocalStorageChoiceStore("constellation:season", () => window.localStorage);
const ambienceStore = createLocalStorageChoiceStore("constellation:ambience", () => window.localStorage);
const valleyStore = createLocalStorageChoiceStore("constellation:valley", () => window.localStorage);
const goalsStore = createLocalStorageChoiceStore("constellation:goals", () => window.localStorage);
const draftStore: DraftStore = address ? { load: () => [], save: () => {} } : createSessionStorageDraftStore(() => window.sessionStorage);

const session = createSkySession({ store: await createStore(), clock, ids: createBrowserIds() });
const visits = visitStore.open(clock.today());
const root = createRoot(document.getElementById("root")!);
const draw = () =>
  root.render(
    <StrictMode>
      <App
        session={session}
        visits={visits}
        visitStore={visitStore}
        pauseStore={pauseStore}
        seasonStore={seasonStore}
        ambienceStore={ambienceStore}
        valleyStore={valleyStore}
        goalsStore={goalsStore}
        listStore={listStore}
        draftStore={draftStore}
        file={{ format: formatSky, parse: parseSky }}
        isShared={!!address}
        onLanguage={() => {
          const other = language() === "en" ? "fr" : "en";
          follow(other);
          if (!address) session.setLanguage(other);
        }}
      />
    </StrictMode>,
  );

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

// Only what `vite.config.ts` builds it for. Refused by the browser, it is done without.
if (import.meta.env.PROD && import.meta.env.MODE !== "server") navigator.serviceWorker?.register("/sw.js").catch(() => {});
