// The sky turns around you: a constellation goes over your head while the next one rises from the land, or the other way to go back.
import { chance } from "../chance";
import type { Plan, Size, Spot } from "./layout";

/** A part of the sky seen at once. `place`: where it is on the wheel, in steps from one constellation to the next; `cam`: where the view is centred in it. */
type Side = Readonly<{ place: number; cam: number }>;
/** By hill. What is not on the wheel, or a step away, is out of sight. `pole`: what it turns around, in half views on the left. */
export type Wheel = Readonly<{ at: number; pole: number | null; sides: ReadonlyMap<number, Side> }>;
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

/** Clearly another pole than the last one, for the surprise: a near one bends the way of the stars. On the left, where the land goes. */
export const poleAfter = (last: number | null, luck: number) => (last !== null && last < 1.6 ? 1.8 + 0.6 * luck : 1.05 + 0.4 * luck);

/** Under a hand, the sky follows: sideways. */
export function held(wheel: Wheel, plan: Plan, cam: number): Wheel {
  const { hill, cam: near, past } = aimOf(plan, cam);
  const next = wheel.sides.get(hill + 1);
  const place = wheel.sides.get(hill)?.place ?? (next ? next.place - 1 : Math.round(wheel.at));
  const sides = new Map([[hill, { place, cam: near }]]);
  if (past > 0) sides.set(hill + 1, { place: place + 1, cam: reachOf(plan, hill + 1).low });
  return { at: place + past, pole: null, sides };
}

/** The way to another view: one step, however far it is. What is still in the sky from another trip goes on with it, the same way. */
export function towards({ at, pole, sides }: Wheel, plan: Plan, cam: number, luck = 0): (progress: number) => Wheel {
  const { hill } = aimOf(plan, cam);
  const seen = [...sides].filter(([, { place }]) => Math.abs(place - at) < 1).toSorted(([, a], [, b]) => a.place - b.place);
  const known = seen.find(([key]) => key === hill)?.[1];
  const [first, last] = [seen[0], seen.at(-1)];
  const place = known?.place ?? (!first || !last ? at + 1 : hill > last[0] ? last[1].place + 1 : first[1].place - 1);
  const from = known?.cam ?? cam;
  const next = seen.every(([, side]) => side.place === at) ? poleAfter(pole, luck) : pole;
  return (n) => ({
    at: n === 1 ? place : at + (place - at) * n,
    pole: next,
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

const STEP = (110 / 180) * Math.PI; // from one constellation to the next: the one before is behind you, the one after under your feet
/** From your eyes to the picture of the sky, in px: the shorter, the more it stretches overhead. */
const depthOf = ({ horizon, size }: Plan) => horizon + size.w * 0.1;
/** From -1 to 1, 0 in front of you; Infinity when it is not on the wheel. */
export const turnOf = ({ at, sides }: Wheel, hill: number) => (sides.get(hill)?.place ?? Infinity) - at;

type Ray = readonly [right: number, up: number, ahead: number];
/** What the sky turns around: a point of the horizon, on the left; upright under a hand. */
function axisOf(plan: Plan, pole: Wheel["pole"]): Ray {
  if (pole === null) return [0, -1, 0];
  const [left, ahead] = [pole * (plan.size.w / 2), depthOf(plan)];
  const far = Math.hypot(left, ahead);
  return [-left / far, 0, ahead / far];
}
/** Where a ray from your eyes meets the picture, once the sky has turned; null when it is beside you or behind. */
function meet(plan: Plan, [right, up, ahead]: Ray, [a, b, c]: Ray, turn: number): Spot | null {
  const [cos, sin] = [Math.cos(turn * STEP), -Math.sin(turn * STEP)];
  const along = (a * right + b * up + c * ahead) * (1 - cos);
  const far = ahead * cos + (a * up - b * right) * sin + c * along;
  if (far < 0.05 * Math.hypot(right, up, ahead)) return null;
  const k = depthOf(plan) / far;
  return {
    x: plan.size.w / 2 + (right * cos + (b * ahead - c * up) * sin + a * along) * k,
    y: plan.horizon - (up * cos + (c * right - a * ahead) * sin + b * along) * k,
  };
}
/** Where a place is on screen; null when it is out of sight. */
export function seenAt(plan: Plan, wheel: Wheel, { x, y }: Spot, hill: number, late = 0): Spot | null {
  const turn = turnOf(wheel, hill);
  if (Math.abs(turn) >= 1) return null;
  const right = x - wheel.sides.get(hill)!.cam;
  if (turn + late === 0) return { x: plan.size.w / 2 + right, y };
  return meet(plan, [right, plan.horizon - y, depthOf(plan)], axisOf(plan, wheel.pole), turn + late);
}

/** All around you, as only a part of it is seen at once. */
const DUST = Array.from({ length: 2600 }, (_, i) => {
  const [up, angle] = [2 * chance(i * 1.7 + 3) - 1, chance(i * 2.3 + 11) * 2 * Math.PI];
  const flat = Math.sqrt(1 - up * up);
  return { ray: [flat * Math.cos(angle), up, flat * Math.sin(angle)] as const, light: 0.2 + 0.6 * chance(i * 3.1 + 7) ** 3 };
});
const TRAIL = 2; // frames of light that stay on the retina

/** While the sky turns, its dust leaves trails; the painted one comes back as it stops. `moved`: how far since the last frame. */
export function drawTrails(view: Element, plan: Plan, wheel: Wheel, spots: Iterable<Perch>, moved: number) {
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
    if (!head || head.y > horizon) return;
    const [middle, tail] = [seen(late / 2), seen(late)];
    if (!middle || !tail) return;
    pen.globalAlpha = light * presence * Math.min(1, (horizon - head.y) / (horizon * 0.3));
    pen.lineWidth = thickness;
    pen.beginPath();
    pen.moveTo(tail.x, tail.y);
    pen.quadraticCurveTo(2 * middle.x - (tail.x + head.x) / 2, 2 * middle.y - (tail.y + head.y) / 2, head.x + 0.1, head.y); // still, it is a dot
    pen.stroke();
  };
  pen.strokeStyle = "#dee8cd";
  const axis = axisOf(plan, wheel.pole);
  for (const { ray, light } of DUST) streak(0.8 + light, light, (behind) => meet(plan, ray, axis, behind - wheel.at));
  pen.strokeStyle = "#fff2d4";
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
