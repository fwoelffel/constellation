import type { Goal, GoalId } from "@/domain/goal";
import { girthsOf, STAR_BOX } from "@/domain/layout";

const LETTER = 7; // px, a little more than the average
const WIDTH = 150;
const LINE = 14;
const GLYPH = 26; // between the top of a star and its title

/**
 * The zoom from which each title has room, as on a map: titles keep their size on screen while the sky shrinks.
 * Main goals come first, then those with the most sub-goals.
 */
export function titleZooms(shown: readonly Goal[], girths = girthsOf(shown)): ReadonlyMap<GoalId, number> {
  const children = new Map<GoalId, number>();
  for (const id of shown.flatMap((goal) => goal.parentIds)) children.set(id, (children.get(id) ?? 0) + 1);
  const weight = (goal: Goal) => (goal.parentIds.length === 0 ? 1000 : 0) + (children.get(goal.id) ?? 0);
  const boxes = shown
    .map((goal) => {
      const length = goal.title.length * LETTER;
      const extra = STAR_BOX.above * (girths.get(goal.id)! - 1); // it shrinks with the sky, unlike a title
      return { ...goal, extra, weight: weight(goal), width: Math.min(WIDTH, length), height: GLYPH + Math.ceil(length / WIDTH) * LINE };
    })
    .sort((a, b) => b.weight - a.weight);
  return new Map(
    boxes.map((box, i) => {
      const zooms = boxes.slice(0, i).map((other) => {
        const upper = box.y < other.y ? box : other;
        return Math.min(
          (box.width + other.width) / 2 / Math.abs(box.x - other.x),
          upper.height / Math.max(0, Math.abs(box.y - other.y) - box.extra - other.extra),
        );
      });
      return [box.id, Math.min(1, Math.max(0, ...zooms))]; // at 1 the layout has made room for all
    }),
  );
}
