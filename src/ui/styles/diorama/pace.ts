// Whether this device keeps up. Frames are only counted for a moment after a key or a finger, while the sky may turn: at rest, nothing runs.
import { useSyncExternalStore } from "react";

/** 0: all of it. 1: a third of what flies and falls. 2: nothing flies nor falls any more, and the hill is less fine. What the valley is made of stays the same. */
export type Spare = 0 | 1 | 2;
let spare: Spare = 0;
const readers = new Set<() => void>();
let frame = 0;

/** The longest frame most of them hold in, in ms: under 30 images a second, it shows. */
const SLOW = 34;
export const isSlow = (frames: readonly number[]) => frames.length >= 12 && frames.toSorted((a, b) => a - b)[Math.floor(frames.length * 0.6)]! > SLOW;

function count() {
  if (frame || spare === 2) return;
  const [start, frames] = [performance.now(), [] as number[]];
  let last = start;
  const next = () => {
    const now = performance.now();
    frames.push(now - last);
    last = now;
    if (now - start < 1200) return void (frame = requestAnimationFrame(next));
    frame = 0;
    if (!isSlow(frames.slice(1))) return;
    spare = spare === 0 ? 1 : 2;
    for (const tell of readers) tell();
  };
  frame = requestAnimationFrame(next);
}
const subscribe = (tell: () => void) => {
  if (readers.size === 0) for (const type of ["pointerdown", "keydown"]) addEventListener(type, count);
  readers.add(tell);
  return () => {
    readers.delete(tell);
    if (readers.size > 0) return;
    for (const type of ["pointerdown", "keydown"]) removeEventListener(type, count);
    cancelAnimationFrame(frame);
    frame = 0;
  };
};
/** It only goes up, and starts again with the page. */
export const useSpare = () =>
  useSyncExternalStore(
    subscribe,
    () => spare,
    (): Spare => 0,
  );
