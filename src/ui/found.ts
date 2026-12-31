// What each star brings to the valley. The sentences name it and every style draws it, so they share this choice.
import type { Goal } from "@/domain/goal";
import { chance, seedOf } from "./chance";
import { t } from "./language";

const MAIN = ["house", "mill", "farm", "observatory", "cottage"] as const;
const SUB = [
  "bridge",
  "jetty",
  "stones",
  "firs",
  "sheep",
  "oak",
  "orchard",
  "hay",
  "reeds",
  "birches",
  "gate",
  "poplars",
  "boat",
  "willow",
  "flowers",
  "hives",
] as const;
export type Kind = (typeof MAIN)[number] | (typeof SUB)[number];
/** A main star shows a home with its lamp; the others, the rest. */
const POOLS = { main: MAIN, sub: SUB };

export const isByWater = (kind: Kind) => ["jetty", "boat", "reeds", "stones", "willow"].includes(kind);

const LOT = 2933; // the draw that repeats itself least in the demo; changing it changes every valley
/** What a star shows on the ground: drawn from its own id, so that no other star ever changes it, nor a reload. */
export const kindOf = ({ id, parentIds }: Goal): Kind => {
  const pool = POOLS[parentIds.length === 0 ? "main" : "sub"];
  return pool[Math.floor(chance(seedOf(id) + LOT) * pool.length)]!;
};
export const foundOf = (goal: Goal): string => t(`found.${kindOf(goal)}`);
