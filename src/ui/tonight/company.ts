// Who comes to the valley this evening: one scene at most under each constellation, so that it stays peaceful.
import type { IsoDate } from "@/domain/goal";
import { chance, seedOf } from "../chance";

/** How often each scene is drawn, next to the others. */
const SCENES = { skaters: 3, sledge: 2, snowman: 2, picnic: 3, bathers: 3, rower: 2, walkers: 3, jumper: 2, campfire: 1, kite: 1, passer: 2 };
export type Company = keyof typeof SCENES;

/** Their order is drawn for the evening, whether they can come or not: a star that lights up elsewhere changes nobody. */
export const companyOf = (day: IsoDate, place: string, canCome: (who: Company) => boolean): Company | null => {
  const luck = (who: Company) => chance(seedOf(day + place + who)) ** (1 / SCENES[who]);
  return (Object.keys(SCENES) as Company[]).toSorted((a, b) => luck(b) - luck(a)).find(canCome) ?? null;
};
