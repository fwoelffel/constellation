import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserClock } from "@/adapters/browser-clock";
import { createBrowserIds } from "@/adapters/browser-ids";
import { fetchSky } from "@/adapters/fetch-sky";
import { createLocalStoragePauseStore } from "@/adapters/local-storage-pause-store";
import { createLocalStorageSkyStore } from "@/adapters/local-storage-sky-store";
import { createMemorySkyStore } from "@/adapters/memory-sky-store";
import { formatSky, parseSky } from "@/adapters/parse-sky";
import { createServerSkyStore } from "@/adapters/server-sky-store";
import { createSkySession } from "@/application/sky-session";
import { App } from "@/ui/App";

// ?sky=<path or URL> shows that file, and never touches the sky kept in this browser.
const address = new URLSearchParams(location.search).get("sky");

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

const session = createSkySession({
  store: await createStore(),
  clock: createBrowserClock(),
  ids: createBrowserIds(),
});

const pauseStore = createLocalStoragePauseStore(() => window.localStorage);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App session={session} pauseStore={pauseStore} file={{ format: formatSky, parse: parseSky }} isShared={!!address} />
  </StrictMode>,
);
