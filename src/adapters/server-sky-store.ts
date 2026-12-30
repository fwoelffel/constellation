import type { Dropped, LoadResult, SkyStore, StoredSky } from "@/application/ports";
import type { View } from "@/domain/galaxy";
import { formatSky, parseSky } from "./parse-sky";

const VIEW_KEY = "constellation:view";
const RETRY_MS = 5_000;
const TIMEOUT_MS = 10_000;

type Deps = {
  request: typeof fetch;
  storage: () => Storage; // a function: merely reading window.localStorage can throw
  isVisible: () => boolean;
  events: readonly EventTarget[]; // where the page tells that the user comes back
};

/**
 * The sky of the server. A change is shown at once and sent behind; it is dropped if the server does not
 * confirm it. One request at a time, so that no answer can be older than the one before.
 */
export async function createServerSkyStore({ request, storage, isVisible, events }: Deps): Promise<SkyStore> {
  let confirmed: { version: string; stored: StoredSky | null } | null = null; // no sky: the file is unreadable
  let isOffline = false;
  let waiting: StoredSky | null = null; // the last change, not sent yet
  let isBusy = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let opened = readView();
  let notify: (dropped?: Dropped) => void = () => {};

  function readView(): View | undefined {
    try {
      const view = storage().getItem(VIEW_KEY);
      return view === null ? undefined : view || null;
    } catch {
      return undefined;
    }
  }

  function keepView(view: View) {
    opened = view;
    try {
      storage().setItem(VIEW_KEY, view ?? "");
    } catch {
      // This page still remembers it.
    }
  }

  /** Null when the answer does not come from the server of the sky: a proxy answers too when it is stopped. */
  async function ask(init?: RequestInit) {
    try {
      const response = await request("/api/sky", { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS), ...init });
      const version = response.headers.get("Sky-Version");
      return version === null ? null : { status: response.status, version, raw: await response.text() };
    } catch {
      return null;
    }
  }

  /** Reads the sky, then tells the session if it has something new to show. */
  async function read(dropped?: Dropped) {
    clearTimeout(timer);
    const answer = await ask();
    const lost = waiting !== null; // changed during the request
    if (answer?.status !== 200) {
      waiting = null;
      const isNews = !isOffline || lost || dropped;
      isOffline = true;
      timer = setTimeout(retry, RETRY_MS);
      if (isNews) notify(lost || dropped ? "failed" : undefined);
      return;
    }
    const isSame = !isOffline && answer.version === confirmed?.version;
    isOffline = false;
    if (isSame && !dropped) return;
    waiting = null;
    confirmed = { version: answer.version, stored: parseSky(answer.raw) };
    notify(dropped ?? (lost ? "outdated" : undefined));
  }

  async function send(stored: StoredSky) {
    const headers = { "Sky-Version": confirmed!.version };
    const answer = await ask({ method: "PUT", headers, body: formatSky(stored) });
    if (answer?.status === 204) confirmed = { version: answer.version, stored };
    else await read(answer?.status === 412 ? "outdated" : "failed");
  }

  async function run({ reads }: { reads: boolean }) {
    if (isBusy) return;
    isBusy = true;
    if (reads) await read();
    while (waiting) {
      const stored = waiting;
      waiting = null;
      await send(stored);
    }
    isBusy = false;
  }

  const refresh = () => run({ reads: true });

  function retry() {
    if (isVisible()) void refresh();
    else timer = setTimeout(retry, RETRY_MS);
  }

  await refresh();
  for (const target of events) {
    for (const type of ["visibilitychange", "focus"]) target.addEventListener(type, () => isVisible() && void refresh());
  }

  return {
    load(): LoadResult {
      if (isOffline) return { kind: "offline", stored: confirmed?.stored ?? undefined };
      return confirmed?.stored ? { kind: "loaded", ...confirmed.stored, opened } : { kind: "unreadable" };
    },
    save(sky, galaxies, view, journal, language) {
      keepView(view);
      waiting = { sky, galaxies, view, journal, language };
      void run({ reads: false });
      return true; // dropped later if the server does not confirm it
    },
    saveDerived(_sky, _galaxies, view) {
      keepView(view);
      return true;
    },
    onExternalChange(listener) {
      notify = listener;
      return () => void (notify = () => {});
    },
  };
}
