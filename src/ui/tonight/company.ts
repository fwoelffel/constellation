// Who comes to the valley this evening: one scene at most under each constellation, so that it stays peaceful.
import type { IsoDate } from "@/domain/goal";
import { chance, seedOf } from "../chance";

/** How often each scene is drawn, next to the others. */
const SCENES = { skaters: 3, sledge: 2, snowman: 2, picnic: 3, bathers: 3, rower: 2, walkers: 3, jumper: 2, campfire: 1, kite: 1, passer: 2 };
export type Company = keyof typeof SCENES;

/**
 * Their order is drawn for the evening, whether they can come or not: the first who find room do.
 * The near view and the whole sky do not have the same room, nor always the same people.
 */
export const companyOf = <T,>(day: IsoDate, place: string, sceneOf: (who: Company) => T | null): { who: Company; scene: T } | null => {
  const luck = (who: Company) => chance(seedOf(day + place + who)) ** (1 / SCENES[who]);
  for (const who of (Object.keys(SCENES) as Company[]).toSorted((a, b) => luck(b) - luck(a))) {
    const scene = sceneOf(who);
    if (scene) return { who, scene };
  }
  return null;
};
