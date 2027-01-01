import type { Galaxy } from "@/domain/galaxy";
import type { GoalId, IsoDate, Sky } from "@/domain/goal";
import type { Journal } from "@/domain/journal";

export type LoadResult =
  | ({ kind: "loaded"; sky: Sky } & Partial<StoredSky>) // nothing stored yet = empty sky
  | { kind: "unreadable" } // data exists but is not a valid sky
  | { kind: "unavailable" } // storage blocked
  | { kind: "offline"; stored?: StoredSky }; // the last sky the server confirmed, if any

/** Why a change that was on screen is not kept: made on an old sky, or never confirmed. */
export type Dropped = "outdated" | "failed";

export interface SkyStore {
  load(): LoadResult;
  save(stored: StoredSky): boolean; // false = not kept
  /** What the user did not ask for and can be worked out again: goals checked by their date. */
  saveDerived(stored: StoredSky): boolean;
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

/** What was chosen in the menu for this device, such as the season of the valley; null: what goes by itself. */
export interface ChoiceStore {
  load(): string | null; // as it was kept, which may be anything
  save(choice: string | null): void;
}

/** A star written by hand that is not in the sky yet. `id`: the one it was given, if the server did not keep it. `due`, `serves`: empty without a day, or a star that it helps. */
export type Written = Readonly<{ id: GoalId | null; title: string; due: string; serves: string }>;

/** The stars being written when the page goes, for when it is loaded again. */
export interface DraftStore {
  load(): readonly Written[];
  save(stars: readonly Written[]): void;
}

/** `last`: the last day before today the sky was opened, null if unknown. `isAgain`: it was already opened today. */
export type Visits = Readonly<{ last: IsoDate | null; isAgain: boolean }>;

/** The days the sky was opened on this device: they never go with the sky. */
export interface VisitStore {
  open(today: IsoDate): Visits; // notes that it is opened today
}

/** `language`: the one chosen for the interface, if any. */
export type StoredSky = Readonly<{ sky: Sky; galaxies: readonly Galaxy[]; journal: Journal; language?: Language }>;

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
