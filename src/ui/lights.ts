import type { GoalId } from "@/domain/goal";

/** What a done star throws on the clouds behind it. Places are px of the sky. */
export type Light = { x: number; y: number; size: number; level: number; wait: number };
/** `wait`: seconds before it lights up. null: it was already lit. */
export type Source = Readonly<{ x: number; y: number; size: number; power: number; wait: number | null }>;

const FLARE = 2.6; // a star that has just been lit, before it settles at its power

const near = (from: number, to: number, seconds: number, time: number) => to + (from - to) * Math.exp(-seconds / time);

/**
 * Moves the lights towards their sources. True while something is still changing.
 * `isTied`: the lights stay on their sources, without the slight delay that makes them feel like glowing gas.
 */
export function follow(
  lights: Map<GoalId, Light>, sources: ReadonlyMap<GoalId, Source>, seconds: number, isTied = false,
): boolean {
  let isChanging = false;
  for (const [id, source] of sources) {
    let light = lights.get(id);
    if (!light) {
      light = { x: source.x, y: source.y, size: source.size, level: 0, wait: source.wait ?? 0 };
      lights.set(id, light);
    }
    if (isTied) Object.assign(light, { x: source.x, y: source.y, size: source.size, wait: 0 });
    if (light.wait > 0) {
      light.wait -= seconds;
      if (light.wait <= 0) light.level = FLARE * source.power;
      isChanging = true;
      continue;
    }
    light.level = near(light.level, source.power, seconds, isTied ? 0.1 : 0.55);
    light.x = near(light.x, source.x, seconds, 0.09);
    light.y = near(light.y, source.y, seconds, 0.09);
    light.size = near(light.size, source.size, seconds, 0.09);
    const isThere =
      Math.abs(light.level - source.power) < 0.01 &&
      Math.abs(light.size - source.size) < 0.01 &&
      Math.hypot(light.x - source.x, light.y - source.y) < 0.5;
    if (isThere) Object.assign(light, { x: source.x, y: source.y, size: source.size, level: source.power });
    else isChanging = true;
  }
  for (const [id, light] of lights) {
    if (sources.has(id)) continue;
    light.level = near(light.level, 0, seconds, 0.25);
    if (light.level < 0.01) lights.delete(id);
    isChanging = true;
  }
  return isChanging;
}
