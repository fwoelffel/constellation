// The sky turns around you, always sideways: a constellation leaves on one side while the next one comes from the other, or back.
import { chance } from "./chance";
import type { Rgb } from "./styles";
import type { Plan, Size, Spot } from "./layout";

/** A part of the sky seen at once. `place`: where it is on the wheel, in steps from one constellation to the next; `cam`: where the view is centred in it. */
type Side = Readonly<{ place: number; cam: number }>;
/** By hill. What is not on the wheel, or a step away, is out of sight. */
export type Wheel = Readonly<{ at: number; sides: ReadonlyMap<number, Side> }>;
/** A place in the land, and the hill it is seen from. */
export type Perch = Spot & Readonly<{ hill: number }>;

/** From one centre of the view to the other, all it sees is in front of the same hill. */
function reachOf({ stops, size: { w: W } }: Plan, hill: number) {
  const own = stops.filter((stop) => stop.hill === hill);
  return { low: own[0]!.x0 + W / 2, high: own.at(-1)!.x0 + own.at(-1)!.w - W / 2 };
}

/** What a view centred there faces. `past`: how far it is on its way to the next hill, from 0 to 1. */
export function aimOf(plan: Plan, cam: number) {
  const { stops, whole, size } = plan;
  if (whole || stops.length === 0) return { hill: 0, cam, past: 0 };
  const hill = stops.findLast((stop) => reachOf(plan, stop.hill).low <= cam + 0.01)?.hill ?? 0;
  const { high } = reachOf(plan, hill);
  const past = Math.max(0, cam - high) / size.w;
  return past < 0.001 ? { hill, cam, past: 0 } : { hill, cam: high, past };
}

/** The view never rests between two hills: it goes on `way`, or to the nearest. */
export function settle(plan: Plan, cam: number, way = 0) {
  const { hill, past, cam: before } = aimOf(plan, cam);
  if (past === 0) return cam;
  return way > 0 || (way === 0 && past > 0.5) ? reachOf(plan, hill + 1).low : before;
}

/** What was left behind is forgotten. */
const seenIn = ({ at, sides }: Wheel) => [...sides].filter(([, { place }]) => Math.abs(place - at) < 1);

/** At rest in front of a view. */
export function facing(wheel: Wheel, plan: Plan, cam: number): Wheel {
  const { hill, cam: near } = aimOf(plan, cam);
  const place = wheel.sides.get(hill)?.place ?? Math.round(wheel.at);
  return { at: place, sides: new Map([[hill, { place, cam: near }]]) };
}

/** A hand on the sky. In px: where the view was centred when it took it, where the land was then, still on its way, and how far from the middle of the view it was. */
export type Grip = Readonly<{ from: number; land: number; x: number }>;
/** Under a hand, the sky follows: what is under it stays under it. `start`: the wheel as the hand took it, even on its way. */
export function held(start: Wheel, plan: Plan, { from, x }: Grip, cam: number): Wheel {
  if (plan.stops.length === 0) return start;
  const { hill } = aimOf(plan, from);
  const { low, high } = reachOf(plan, hill);
  const near = Math.min(Math.max(cam, low), high); // a wide constellation is crossed before the sky turns
  const angleAt = (view: number) => Math.atan((x + from - view) / depthOf(plan));
  const side = start.sides.get(hill) ?? { place: Math.round(start.at), cam: from };
  const sides = new Map([...seenIn(start), [hill, { place: side.place, cam: side.cam + near - from }]]);
  const next = hill + Math.sign(cam - near);
  const place = side.place + next - hill;
  if (![...sides.values()].some((other) => other.place === place) && plan.stops.some((stop) => stop.hill === next)) {
    const { low: first, high: last } = reachOf(plan, next);
    sides.set(next, { place, cam: next > hill ? first : last });
  }
  return { at: start.at + (angleAt(near) - angleAt(cam)) / STEP, sides };
}

/** Where the hand has the land and the sky, and when, in ms. */
export type Moment = Readonly<{ time: number; land: number; at: number }>;
/** How fast the hand was going as it let go: 1 would end the way to `goal` in `duration`. 0 when it had stopped, or goes elsewhere. */
export function paceOf(moments: readonly Moment[], what: "land" | "at", goal: number, duration: number, now: number) {
  const [first, last] = [moments[0], moments.at(-1)];
  if (!first || !last || last.time === first.time || last[what] === goal || now - last.time > 80) return 0;
  const speed = (last[what] - first[what]) / (last.time - first.time);
  return Math.max(0, (speed * duration) / (goal - last[what]));
}

/** The way to another view: one step, however far it is. What is still in the sky from another trip goes on with it, the same way. */
export function towards({ at, sides }: Wheel, plan: Plan, cam: number): (progress: number) => Wheel {
  const { hill } = aimOf(plan, cam);
  const seen = seenIn({ at, sides }).toSorted(([, a], [, b]) => a.place - b.place);
  const known = seen.find(([key]) => key === hill)?.[1];
  const [first, last] = [seen[0], seen.at(-1)];
  const place = known?.place ?? (!first || !last ? at + 1 : hill > last[0] ? last[1].place + 1 : first[1].place - 1);
  const from = known?.cam ?? cam;
  return (n) => ({
    at: n === 1 ? place : at + (place - at) * n,
    sides: new Map([...seen, [hill, { place, cam: from + (cam - from) * n }]]),
  });
}

/** The same wheel once the sky has changed: hills are counted from the first constellation. */
export function recounted(wheel: Wheel, was: Plan, plan: Plan): Wheel {
  if (plan.whole) return wheel; // seen from afar, all of it is on one side
  const { sides } = wheel;
  const hillOf = (hill: number) => {
    const kept = was.stops.find(({ root, hill: own }) => own === hill && plan.stopOf.has(root.id));
    return kept && plan.stops[plan.stopOf.get(kept.root.id)!]!.hill;
  };
  return {
    ...wheel,
    sides: new Map(
      [...sides].flatMap(([hill, side]) => {
        const now = hillOf(hill);
        return now === undefined ? [] : [[now, side] as const];
      }),
    ),
  };
}

const STEP = (110 / 180) * Math.PI; // from one constellation to the next: the others are out of sight, on each side
/** From your eyes to the picture of the sky, in px: the shorter, the more it stretches on the sides. */
const depthOf = ({ horizon, size }: Plan) => horizon + size.w * 0.1;
/** From -1 to 1, 0 in front of you; Infinity when it is not on the wheel. */
export const turnOf = ({ at, sides }: Wheel, hill: number) => (sides.get(hill)?.place ?? Infinity) - at;

type Ray = readonly [right: number, up: number, ahead: number];
/** Where a ray from your eyes meets the picture, once the sky has turned; null when it is beside you or behind. */
function meet(plan: Plan, [right, up, ahead]: Ray, turn: number): Spot | null {
  const [cos, sin] = [Math.cos(turn * STEP), Math.sin(turn * STEP)];
  const far = ahead * cos - right * sin;
  if (far < 0.05 * Math.sqrt(right * right + up * up + ahead * ahead)) return null;
  const k = depthOf(plan) / far;
  return { x: plan.size.w / 2 + (right * cos + ahead * sin) * k, y: plan.horizon - up * k };
}
/** Where a place is on screen; null when it is out of sight. */
export function seenAt(plan: Plan, wheel: Wheel, { x, y }: Spot, hill: number, late = 0): Spot | null {
  const turn = turnOf(wheel, hill);
  if (Math.abs(turn) >= 1) return null;
  const right = x - wheel.sides.get(hill)!.cam;
  if (turn + late === 0) return { x: plan.size.w / 2 + right, y };
  return meet(plan, [right, plan.horizon - y, depthOf(plan)], turn + late);
}

/** All around you, as only a part of it is seen at once. */
const DUST = Array.from({ length: 2600 }, (_, i) => {
  const [up, angle] = [2 * chance(i * 1.7 + 3) - 1, chance(i * 2.3 + 11) * 2 * Math.PI];
  const flat = Math.sqrt(1 - up * up);
  return { ray: [flat * Math.cos(angle), up, flat * Math.sin(angle)] as const, light: 0.2 + 0.6 * chance(i * 3.1 + 7) ** 3 };
});
const TRAIL = 2; // frames of light that stay on the retina
const OUT = 60; // px out of the view from where a trail can still reach it

/** While the sky turns, its dust leaves trails; the painted one comes back as it stops. `moved`: how far since the last frame. */
export function drawTrails(view: Element, plan: Plan, wheel: Wheel, spots: Iterable<Perch>, moved: number, dust: Rgb) {
  const { size, horizon } = plan;
  const [still, canvas] = [view.querySelector<HTMLElement>(".tn-still")!, view.querySelector<HTMLCanvasElement>(".tn-trails")!];
  const presence = Math.min(1, Math.abs(wheel.at - Math.round(wheel.at)) * 12);
  still.style.opacity = presence === 0 ? "" : `${1 - presence}`;
  canvas.hidden = presence === 0;
  if (presence === 0) return;
  const pen = penOf(canvas, size, horizon);
  const late = Math.sign(moved) * Math.min(Math.abs(moved) * TRAIL, 0.05);
  const streak = (thickness: number, light: number, seen: (late: number) => Spot | null) => {
    const head = seen(0);
    if (!head || head.y > horizon || head.y < -OUT || head.x < -OUT || head.x > size.w + OUT) return;
    const [middle, tail] = [seen(late / 2), seen(late)];
    if (!middle || !tail) return;
    pen.globalAlpha = light * presence * Math.min(1, (horizon - head.y) / (horizon * 0.3));
    pen.lineWidth = thickness;
    pen.beginPath();
    pen.moveTo(tail.x, tail.y);
    pen.quadraticCurveTo(2 * middle.x - (tail.x + head.x) / 2, 2 * middle.y - (tail.y + head.y) / 2, head.x + 0.1, head.y); // still, it is a dot
    pen.stroke();
  };
  const isDay = !!view.closest('[data-light="day"]');
  pen.strokeStyle = `rgb(${dust.join()})`;
  if (!isDay) for (const { ray, light } of DUST) streak(0.8 + light, light, (behind) => meet(plan, ray, behind - wheel.at));
  pen.strokeStyle = isDay ? "#a8500c" : "#fff2d4"; // `--tn-star`
  for (const spot of spots) streak(2.4, 0.4, (behind) => seenAt(plan, wheel, spot, spot.hill, behind));
}

function penOf(canvas: HTMLCanvasElement, { w }: Size, h: number) {
  const density = Math.min(devicePixelRatio, 2);
  const [width, height] = [Math.round(w * density), Math.round(h * density)];
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const pen = canvas.getContext("2d")!;
  pen.setTransform(density, 0, 0, density, 0, 0);
  pen.clearRect(0, 0, w, h);
  pen.lineCap = "round";
  return pen;
}
