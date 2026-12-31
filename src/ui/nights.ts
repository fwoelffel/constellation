// What takes its time: the light that climbs, and the nights that go by.
import { useEffect, useRef, useState } from "react";
import type { GoalId, Sky } from "@/domain/goal";
import { isStill, RUN, type Wave } from "./Scene";

const HOLD = 260; // a star flares before its light leaves

/** Newly lit stars answer one after the other, as far from the first as the light has to go. */
export function waveOf(before: Sky, after: Sky, origin: GoalId): Wave | null {
  const wasDone = new Set(before.filter((g) => g.done).map((g) => g.id));
  const fresh = new Set(after.filter((g) => g.done && !wasDone.has(g.id)).map((g) => g.id));
  if (fresh.size === 0) return null;
  const steps = new Map([[origin, 0]]);
  for (const [id, step] of steps)
    for (const goal of after) {
      const isLinked = goal.parentIds.includes(id) || after.find((g) => g.id === id)?.parentIds.includes(goal.id);
      if (isLinked && fresh.has(goal.id) && !steps.has(goal.id)) steps.set(goal.id, step + 1);
    }
  const delays = new Map([...fresh].map((id) => [id, (steps.get(id) ?? 0) * (HOLD + RUN)]));
  const runs = after.flatMap((goal) =>
    fresh.has(goal.id) ? goal.parentIds.map((to) => ({ from: goal.id, to, delay: delays.get(goal.id)! + HOLD })) : [],
  );
  return { key: performance.now(), delays, runs };
}

/** The days since the last visit go by when the app opens, a little longer after a long absence. */
export function useNights(since: number) {
  const [from] = useState(since); // once: a change made later in the evening does not play them again
  const [day, setDay] = useState(() => (isStill() ? 0 : from));
  const frame = useRef(0);
  useEffect(() => {
    if (from === 0 || isStill()) return;
    const begin = performance.now() + 600;
    const length = Math.min(4200, 1400 + 500 * Math.log2(-from / 7));
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - begin) / length);
      setDay(from * (1 - (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)));
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [from]);
  /** A day chosen meanwhile ends the nights, or they would write over it. */
  const choose = (chosen: number) => {
    cancelAnimationFrame(frame.current);
    setDay(chosen);
  };
  return [day, choose] as const;
}
