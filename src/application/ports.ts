import type { Galaxy, View } from "@/domain/galaxy";
import type { GoalId, IsoDate, Sky } from "@/domain/goal";
import type { Journal } from "@/domain/journal";

export type LoadResult =
  // Nothing stored yet = empty sky. `view` is the galaxy the places were worked out for, `opened` the one this device was on.
  | { kind: "loaded"; sky: Sky; galaxies?: readonly Galaxy[]; view?: View; journal?: Journal; language?: Language; opened?: View }
  | { kind: "unreadable" } // data exists but is not a valid sky
  | { kind: "unavailable" } // storage blocked
  | { kind: "offline"; stored?: StoredSky }; // the last sky the server confirmed, if any

/** Why a change that was on screen is not kept: made on an old sky, or never confirmed. */
export type Dropped = "outdated" | "failed";

export interface SkyStore {
  load(): LoadResult;
  save(sky: Sky, galaxies: readonly Galaxy[], view: View, journal: Journal, language?: Language): boolean; // false = not kept
  /** What the user did not ask for and can be worked out again: places in the view just opened, goals checked by their date. */
  saveDerived(sky: Sky, galaxies: readonly Galaxy[], view: View, journal: Journal, language?: Language): boolean;
  onExternalChange(listener: (dropped?: Dropped) => void): () => void; // another tab or device wrote, or a change is dropped
}

/** A choice kept from one visit to the next, such as the pause of what moves on its own in the sky. */
export interface FlagStore {
  load(): boolean;
  save(isOn: boolean): void;
}

export type Language = "en" | "fr";

/** The language of the interface while the sky has none, or cannot be read: the last one of this device, or else the one its browser prefers. */
export interface LanguageStore {
  load(): Language;
  save(language: Language): void;
}

/** The season chosen for the valley, or for the colours of the interface; null: the one of the date. */
export interface SeasonStore {
  load(): string | null; // as it was kept, which may be anything
  save(season: string | null): void;
}

/** `last`: the last day before today the sky was opened, null if unknown. `isAgain`: it was already opened today. */
export type Visits = Readonly<{ last: IsoDate | null; isAgain: boolean }>;

/** The days the sky was opened on this device: they never go with the sky. */
export interface VisitStore {
  open(today: IsoDate): Visits; // notes that it is opened today
}

/** `language`: the one chosen for the interface, if any. */
export type StoredSky = Readonly<{ sky: Sky; galaxies: readonly Galaxy[]; view: View; journal: Journal; language?: Language }>;

/** How a sky is written in a file. */
export interface SkyFormat {
  format(stored: StoredSky): string;
  parse(raw: string): StoredSky | null; // null = not a valid sky
}

export interface Clock {
  today(): IsoDate;
  now(): string; // ISO 8601, UTC
}

export interface IdGenerator {
  next(): GoalId; // for galaxies too
}
