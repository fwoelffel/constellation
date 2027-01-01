// The looks of the app. Each is a folder, downloaded only once it is chosen: whatever it needs, a library included, costs nothing to the others. To add one: its folder, its line in `STYLES`, its picture in `Vignette.tsx` and its name in `locales/`.
import type { ComponentType } from "react";
import type { GoalId, IsoDate, Sky } from "@/domain/goal";
import type { Plan, Size } from "@/ui/layout";
import type { Light, Look, Reveal } from "@/ui/season";

export type LandProps = {
  plan: Plan;
  sky: Sky;
  delays: ReadonlyMap<GoalId, number>;
  tonight: ReadonlyMap<GoalId, number> | null;
  today: IsoDate;
  look: Look;
  /** What is there without waiting for the stars; null: what they show only. */
  reveal: Reveal | null;
  /** It comes after another season or light: what this evening has already shown again is not played once more. */
  hasTurned: boolean;
};
/** The weather of this style, in front of the valley and behind the hill. The snow comes from the app. */
export type WeatherProps = { today: IsoDate; look: Look };
export type HillProps = { size: Size; index: number; period: number; look: Look; today: IsoDate };

export type Rgb = readonly [red: number, green: number, blue: number];
/** `grain`: how large the dust can be. */
export type Milk = Readonly<{ edge: Rgb; heart: Rgb; dust: Rgb; light: number; grain: number }>;

/** What a style decides. It must free by itself, when its components leave the page, what React does not: timers, listeners, the memory of a graphics card. */
export type Style = Readonly<{
  /** Its style sheet, on the page as long as it is chosen. */
  css: string;
  Land: ComponentType<LandProps>;
  Hill: ComponentType<HillProps>;
  Weather?: ComponentType<WeatherProps>;
  /** Downloads what it needs for this season and light: what was there before stays until then. It never fails. */
  ready?(look: Look): Promise<void>;
  /** The background of the sky, for CSS. The weather can change it from one day to the next. */
  skyIn(look: Look, today: IsoDate): string;
  /** The colour of the browser around the page. */
  themeIn(look: Look, today: IsoDate): string;
  /** The colours of the interface that follow the season, as CSS variables. */
  interfaceIn(look: Look): Readonly<Record<`--tn-${string}`, string>>;
  /** The hill, under the words. */
  hillIn(look: Look): string;
  /** The Milky Way along the links: what waits, and what is lit. */
  milk: Readonly<Record<"cold" | "warm", Milk>>;
  /** The small stars that are not goals. */
  dust: Rgb;
  /** The glow above the horizon. */
  glow: Rgb;
  snow: Readonly<Record<Light, Rgb>>;
}>;

const STYLES = {
  classic: () => import("./classic"),
  paper: () => import("./paper"),
  diorama: () => import("./diorama"),
} satisfies Record<string, () => Promise<{ style: Style }>>;
export type StyleName = keyof typeof STYLES;
export const STYLE_NAMES = Object.keys(STYLES) as StyleName[];
const FIRST: StyleName = "classic";

export type Loaded = Readonly<{ name: StyleName; style: Style }>;
export const loadStyle = async (name: StyleName): Promise<Loaded> => ({ name, style: (await STYLES[name]()).style });
/** The style this browser remembers. The first one takes the place of one that is gone, or cannot be downloaded. */
export async function openStyle(kept: string | null): Promise<Loaded> {
  const name = STYLE_NAMES.find((one) => one === kept) ?? FIRST;
  return loadStyle(name).catch((error: unknown) => {
    if (name === FIRST) throw error;
    return loadStyle(FIRST);
  });
}
