import type { GoalId } from "@/domain/goal";
import { VAST } from "./motion";

type Point = Readonly<{ x: number; y: number }>;
type Seen = Point & Readonly<{ near: number }>; // 1 at the distance of the axis, more when closer
export type Link = Readonly<{ key: string; parentId: GoalId; childId: GoalId; isLit: boolean; isCut: boolean; isFar: boolean }>;
export type Chart = Readonly<{
  zoom: number;
  isWhole: boolean; // every galaxy at once
  stars: ReadonlyMap<GoalId, Point & { element: HTMLElement; titled: number; scale: number; opacity: number; filter: string; size: string }>;
  links: readonly Link[];
}>;

const TRIP_MS = 1200; // on the clock of the trip, which all the moments below are given in
const PACE = 0.75; // that clock against the real one: a whole turn needs some time
const TRAIL_MS = 50; // how long light stays on the retina
const LONGEST = 110; // px of a trail
const REFOCUS_MS = 420; // an open goal had the others out of focus
const DUST = 200;
const EYE = 1300; // px from the viewer to the axis the sky turns around
const VOLUME = 420; // px the stars spread before and behind that axis

const drawn = new Map<string, number>(); // how visible each link is, for a trip that starts during another one
let tilt = 0; // of the axis the sky turns around, from the vertical

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** What goes behind the axis gets fainter. */
const dimmed = (near: number) => Math.min(1, near) ** 2;
/** How far `time` is between two moments, from 0 to 1. */
const span = (time: number, start: number, end: number) => clamp((time - start) / (end - start));
const speedUp = (n: number) => n ** 3;
const slowDown = (n: number) => 1 - (1 - n) ** 4;
const swing = (n: number) => n ** 3 * (n * (6 * n - 15) + 10);
const glide = (n: number) => (n < 0.5 ? 8 * n ** 4 : 1 - (2 - 2 * n) ** 4 / 2);

type Traveller = {
  element: HTMLElement;
  words: readonly HTMLElement[];
  rest: Point; // where the element is without a transform
  isLit: boolean;
  isStaying: boolean;
  at: (time: number) => Seen;
  scale: (time: number) => number;
  opacity: (time: number) => number;
  wording: (time: number) => number; // words are not light: they are gone before the rush, and back once it is over
};

const refocus = (element: Element, frames: PropertyIndexedKeyframes) => element.animate(frames, { duration: REFOCUS_MS, easing: "ease-out" });

/**
 * Entering a galaxy goes forward: what is left behind rushes past, what is ahead grows from the distance.
 * Going back to the whole sky is the same trip backwards. Stars seen from both ends glide, links attached.
 * Meanwhile the sky turns once around an axis that is never the same: only a whole turn brings back a star that has not moved.
 */
export function travel(stage: HTMLElement, from: Chart, to: Chart): () => void {
  const night = stage.parentElement!;
  const { width, height } = night.getBoundingClientRect();
  const centre = { x: width / 2, y: height / 2 };
  const reach = Math.hypot(centre.x, centre.y);
  const isForward = !to.isWhole;
  // Clearly another axis than the last one, for the surprise. Half a turn more is the same axis, turning the other way.
  tilt += Math.PI * (0.25 + 0.5 * Math.random() + Math.round(Math.random()));
  const [across, along] = [Math.cos(tilt), Math.sin(tilt)];

  const canvas = document.createElement("canvas");
  const density = Math.min(devicePixelRatio, 2);
  canvas.width = width * density;
  canvas.height = height * density;
  const context = canvas.getContext("2d")!;
  const styles = getComputedStyle(night);
  const [warm, glow, todo, cold] = ["--warm", "--glow", "--todo", "--cold"].map((name) => styles.getPropertyValue(name)) as [string, string, string, string];
  stage.replaceChildren(canvas);
  stage.style.setProperty("--zoom", `${from.zoom}`); // for the stars it takes in; the new sky starts at 1

  const turn = (time: number) => 2 * Math.PI * swing(span(time, 0, TRIP_MS));
  /** Seen while the sky turns around its axis. `z`: how far behind that axis, or before it. */
  const turned = (place: Point, z: number, time: number): Seen => {
    const [cos, sin] = [Math.cos(turn(time)), Math.sin(turn(time))];
    const behind = z * Math.sin(Math.PI * span(time, 0, TRIP_MS)); // the sky is flat at both ends
    const [dx, dy] = [place.x - centre.x, place.y - centre.y];
    const [away, up] = [dx * across + dy * along, dy * across - dx * along]; // from the axis, and on it
    const near = EYE / Math.max(EYE + behind * cos - away * sin, EYE * 0.62);
    const [u, v] = [(away * cos + behind * sin) * near, up * near];
    return { x: centre.x + u * across - v * along, y: centre.y + u * along + v * across, near };
  };
  const anyDepth = () => (Math.random() * 2 - 1) * VOLUME;

  /** `depth` 1 is the place itself, less is towards the horizon, more is towards the viewer. */
  const seenFrom = (place: Point, depth: number): Point => {
    const [dx, dy] = [place.x - centre.x, place.y - centre.y];
    const distance = Math.hypot(dx, dy) || 1;
    const shift = (Math.max(distance, 140) * (depth - 1)) / distance; // even the central ones move
    return { x: place.x + (dx || 1) * shift, y: place.y + dy * shift };
  };

  const travellers = new Map<GoalId, Traveller>();
  const base = (element: HTMLElement) => ({
    element,
    words: [...element.querySelectorAll<HTMLElement>(".title, .badge")],
    isLit: element.classList.contains("achieved"),
  });

  for (const [id, star] of from.stars) {
    if (to.stars.has(id)) continue;
    const element = star.element.cloneNode(true) as HTMLElement;
    element.removeAttribute("data-goal");
    element.removeAttribute("data-blur");
    element.dataset.leaving = id; // its light goes with it
    element.classList.remove("ignite", "dying", "fresh", "open");
    element.querySelectorAll(".explosion, .burst").forEach((light) => light.remove());
    element.style.left = `${star.x}px`;
    element.style.top = `${star.y}px`;
    stage.append(element);
    const z = anyDepth();
    const depth = (time: number) => 1 + (isForward ? 1.5 : -0.6) * speedUp(span(time, 0, 760));
    travellers.set(id, {
      ...base(element),
      rest: star,
      isStaying: false,
      at: (time) => turned(seenFrom(star, depth(time)), z, time),
      scale: (time) => star.scale * Math.min(depth(time), 2.4),
      opacity: (time) => star.opacity * (1 - span(time, isForward ? 380 : 120, isForward ? 760 : 600)),
      wording: (time) => star.titled * (1 - span(time, 0, 180)),
    });
  }

  for (const [id, star] of to.stars) {
    const start = from.stars.get(id);
    const z = anyDepth();
    if (start) {
      const progress = (time: number) => glide(span(time, 60, 1080));
      travellers.set(id, {
        ...base(star.element),
        rest: star,
        isStaying: true,
        at: (time) => {
          const n = progress(time);
          const place = { x: start.x + (star.x - start.x) * n, y: start.y + (star.y - start.y) * n };
          return turned(place, z, time);
        },
        scale: (time) => start.scale + (1 - start.scale) * progress(time),
        opacity: (time) => start.opacity + (1 - start.opacity) * span(time, 0, 300),
        wording: (time) => start.titled * (1 - span(time, 0, 180)) + span(time, 930, 1120),
      });
      continue;
    }
    // The nearest to the centre come first.
    const late = 330 + 140 * clamp(Math.hypot(star.x - centre.x, star.y - centre.y) / reach);
    const depth = (time: number) => 1 + (isForward ? -0.6 : 1) * (1 - slowDown(span(time, late, TRIP_MS)));
    travellers.set(id, {
      ...base(star.element),
      rest: star,
      isStaying: false,
      at: (time) => turned(seenFrom(star, depth(time)), z, time),
      scale: (time) => Math.min(depth(time), 2),
      opacity: (time) => span(time, late, late + 260),
      wording: (time) => span(time, 930, 1120),
    });
  }

  const before = new Set(from.links.map(({ key }) => key));
  const after = new Set(to.links.map(({ key }) => key));
  const seen = new Map(drawn);
  drawn.clear();
  const first = ({ key }: Link) => seen.get(key) ?? 1;
  const links = [
    ...from.links
      .filter(({ key }) => !after.has(key))
      .map((link) => ({ link, alpha: (t: number) => first(link) * (1 - span(t, 0, 320)) })),
    ...to.links.map((link) => ({
      link,
      alpha: (t: number) => (before.has(link.key) ? first(link) + (1 - first(link)) * span(t, 0, 320) : span(t, 720, 1080)),
    })),
  ];

  // Larger than the view: what is outside comes in as the sky turns.
  const dust = Array.from({ length: DUST }, () => ({
    x: centre.x + (Math.random() * 2 - 1) * width, y: centre.y + (Math.random() * 2 - 1) * width, z: anyDepth(), light: 0.25 + 0.6 * Math.random(),
  }));

  function streak(tail: Point, head: Point, color: string, thickness: number, alpha: number) {
    const length = Math.hypot(head.x - tail.x, head.y - tail.y);
    if (alpha <= 0 || length < 1) return;
    const kept = Math.min(1, LONGEST / length);
    tail = { x: head.x + (tail.x - head.x) * kept, y: head.y + (tail.y - head.y) * kept };
    const fade = context.createLinearGradient(tail.x, tail.y, head.x, head.y);
    fade.addColorStop(0, `${color}00`);
    fade.addColorStop(1, color);
    line(tail, head, fade, thickness, alpha);
  }

  function line(a: Point, b: Point, color: string | CanvasGradient, thickness: number, alpha: number, dots: number[] = []) {
    context.setLineDash(dots);
    context.globalAlpha = alpha;
    context.strokeStyle = color;
    context.lineWidth = thickness;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
  }

  function draw(time: number) {
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    context.lineCap = "round";
    // The clouds follow.
    canvas.dataset.progress = `${time / TRIP_MS}`;
    canvas.dataset.turn = `${turn(time)}`;
    canvas.dataset.tilt = `${tilt}`;

    const presence = Math.sin(Math.PI * span(time, 0, TRIP_MS));
    for (const { z, light, ...place } of dust) {
      const head = turned(place, z, time);
      streak(turned(place, z, time - TRAIL_MS), head, "#cfd9ff", head.near, light * presence * dimmed(head.near));
    }

    const handover = 1 - span(time, 1080, TRIP_MS); // the real links are back by then
    for (const { link, alpha } of links) {
      drawn.set(link.key, alpha(time));
      const [parent, child] = [travellers.get(link.parentId)!, travellers.get(link.childId)!];
      const [a, b] = [parent.at(time), child.at(time)];
      const strength = alpha(time) * handover * (link.isFar ? 0.4 : 1) * dimmed((a.near + b.near) / 2);
      if (link.isCut) line(a, b, cold, 0.9, strength * 0.7);
      else line(a, b, link.isLit ? warm : todo, link.isLit ? 1.8 : 2.1, strength * (link.isLit ? 0.9 : 1), link.isLit ? [] : [0, 7]);
    }

    for (const star of travellers.values()) {
      const place = star.at(time);
      const scale = star.scale(time) * place.near;
      const opacity = star.opacity(time) * dimmed(place.near);
      if (!star.isStaying) {
        streak(star.at(time - TRAIL_MS), place, star.isLit ? glow : "#a9b8ea", 2 * scale, opacity * 0.7);
      }
      star.element.style.transform = `translate(${place.x - star.rest.x}px, ${place.y - star.rest.y}px) scale(${scale})`;
      star.element.style.opacity = `${opacity}`;
      const opacityOfWords = `${star.wording(time)}`;
      for (const word of star.words) word.style.opacity = opacityOfWords;
    }
  }

  const sky = night.querySelector<HTMLElement>(".sky");
  if (sky) {
    sky.style.animation = "none"; // this is its entrance
    sky.style.overflow = "clip"; // stars on their way in must not make it scroll
  }
  const effects = [
    ...[...night.querySelectorAll(".links, .flows")].map((links) => links.animate([{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }], TRIP_MS)),
    night.animate(
      [
        { transform: "none", opacity: 1, easing: "ease-in" },
        { transform: `scale(${isForward ? 1.7 : 0.8})`, opacity: 0, offset: 0.45, easing: "step-end" },
        { transform: `scale(${isForward ? 0.8 : 1.4})`, opacity: 0, offset: 0.55, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
        { transform: "none", opacity: 1 },
      ],
      { duration: TRIP_MS, pseudoElement: "::before" },
    ),
  ];
  for (const [id, { filter, size }] of from.stars.size > VAST ? [] : from.stars) {
    const { element } = travellers.get(id)!;
    if (filter !== "none") effects.push(refocus(element, { filter: [filter, "none"] }));
    if (size !== "none") effects.push(refocus(element.querySelector(".glyph")!, { scale: [size, "1"] }));
  }
  for (const { element, words } of travellers.values()) {
    element.style.willChange = "transform, opacity";
    for (const { style } of words) {
      style.transition = "none"; // each frame says where it is
      style.willChange = "opacity"; // or each step of the fade draws the text again
    }
  }

  function stop() {
    cancelAnimationFrame(request);
    effects.forEach((effect) => effect?.cancel());
    stage.replaceChildren();
    if (sky) sky.style.overflow = "";
    for (const { element, words } of travellers.values()) {
      for (const { style } of [element, ...words]) style.transform = style.opacity = style.willChange = style.transition = "";
    }
  }

  // A slow frame slows the trip down instead of skipping a part of it, but never more than four times: some machines have only slow ones.
  let time = 0;
  let last: number | null = null;
  function frame(now: number) {
    const elapsed = now - (last ?? now);
    time += Math.max(Math.min(elapsed, 50), elapsed / 4) * PACE;
    last = now;
    if (time >= TRIP_MS) {
      drawn.clear();
      return stop();
    }
    draw(time);
    for (const effect of effects) if (effect) effect.currentTime = time;
    request = requestAnimationFrame(frame);
  }
  for (const effect of effects) effect?.pause();
  draw(0);
  let request = requestAnimationFrame(frame);
  return stop;
}
