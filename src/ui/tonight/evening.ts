import { useState, useSyncExternalStore } from "react";
import type { Visits } from "@/application/ports";
import type { SkySession, SkyState } from "@/application/sky-session";
import type { IsoDate } from "@/domain/goal";
import { language } from "../language";

export const useSky = (session: SkySession) => useSyncExternalStore(session.subscribe, session.getState);

/** An evening lasts until the app is seen again on another day. `isKnown`: its sky could be read. `n`: tells it from the one before. */
export type Evening = Readonly<{ n: number; day: IsoDate; visits: Visits; isKnown: boolean }>;

// Never taken for an empty sky: the server may have a full one.
const canRead = ({ storage, sky, galaxies }: SkyState) =>
  storage !== "unreadable" && (storage !== "offline" || sky.length + galaxies.length > 0);

/** The evening starts again once its sky is known. A sky known to be empty stays so when the server goes away: its first star is being written. */
export function useEvening(session: SkySession, visits: Visits) {
  const state = useSky(session);
  const [evening, setEvening] = useState<Evening>(() => ({ n: 0, day: state.today, visits, isKnown: canRead(state) }));
  const [told, setTold] = useState(language);
  // Told again from the start: what was said is in the other language. The nights have already gone by.
  if (told !== language()) {
    setTold(language());
    setEvening({ ...evening, n: evening.n + 1, visits: { ...evening.visits, isAgain: true } });
  } else if (evening.isKnown ? state.storage === "unreadable" : canRead(state))
    setEvening({ ...evening, n: evening.n + 1, isKnown: !evening.isKnown });
  const begin = (day: IsoDate, since: Visits) => setEvening({ ...evening, n: evening.n + 1, day, visits: since });
  return [evening, begin] as const;
}
