import type { Elastic } from "./elastic";

type Point = Readonly<{ x: number; y: number }>;

const FURTHEST = 0.4;
const CLOSEST = 2.5;
const READABLE = 0.75;
const LEAN = 1.15; // towards an open star
// Around the whole sky: the zoom buttons are down there, larger for fingers.
const MARGIN = { x: 16, y: matchMedia("(pointer: coarse)").matches ? 60 : 48 };
const FLIGHT_MS = 700;
const SLOP = 4; // px before a press becomes a drag

const glide = (n: number) => (n < 0.5 ? 4 * n ** 3 : 1 - (2 - 2 * n) ** 3 / 2);
const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Camera = ReturnType<typeof createCamera>;

/**
 * Moves over the sky. Its place is the native scroll of `room`, so focus and assistive technologies still
 * bring a star into view; its height is --zoom, that the style sheet turns into sizes.
 */
export function createCamera(room: HTMLElement, elastic: Pick<Elastic, "grab" | "hold" | "release">) {
  const sky = room.querySelector<HTMLElement>(".sky")!;
  let zoom = 1;
  let beyond: Point = { x: 0, y: 0 }; // what can be seen past the edges of the sky
  let request = 0;
  let isSettled = false; // the first place is not a move
  const settling = requestAnimationFrame(() => (isSettled = true));

  const isTravelling = () => room.parentElement!.querySelector(".voyage canvas") !== null;
  const middle = (): Point => ({ x: room.clientWidth / 2, y: room.clientHeight / 2 });

  // What was in view before a star opened, to go back there: `place` is in the corner of the room.
  type View = Readonly<{ place: Point; height: number; beyond: Point }>;
  const corner = { x: 0, y: 0 };
  let before: View | null = null;
  let seen: View | null = null; // at the click under way
  let flight: "there" | "back" | null = null;
  let land = () => {};

  /** The point of the sky at a point of the room. */
  function under(point: Point): Point {
    const [box, view] = [sky.getBoundingClientRect(), room.getBoundingClientRect()];
    return { x: (point.x - box.left + view.left) / zoom, y: (point.y - box.top + view.top) / zoom };
  }

  function put(place: Point, at: Point, to = zoom) {
    if (to !== zoom) room.style.setProperty("--zoom", `${(zoom = to)}`);
    room.scrollTo({ left: beyond.x + place.x * zoom - at.x, top: beyond.y + place.y * zoom - at.y, behavior: "instant" });
  }

  function seeBeyond(next: Point) {
    beyond = next;
    room.style.setProperty("--beyond-x", `${next.x}px`);
    room.style.setProperty("--beyond-y", `${next.y}px`);
  }

  const fitting = () => {
    const { width, height } = sky.getBoundingClientRect();
    const [spareX, spareY] = [room.clientWidth - 2 * MARGIN.x, room.clientHeight - 2 * MARGIN.y];
    return Math.min(1, (spareX * zoom) / width, (spareY * zoom) / height);
  };
  const within = (value: number) => Math.min(CLOSEST, Math.max(Math.min(FURTHEST, fitting()), value));

  function stop() {
    cancelAnimationFrame(request);
    if (flight === "back") before = null; // interrupted: that is where someone wants to be
    flight = null;
    goal = zoom;
    anchor = null;
  }

  /** Calls `step` with the time since the last frame, until it returns false. */
  function run(step: (elapsed: number) => boolean) {
    cancelAnimationFrame(request);
    let last: number | null = null;
    const frame = (now: number) => {
      const elapsed = Math.min(now - (last ?? now), 50);
      last = now;
      if (step(elapsed)) request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
  }

  // Zooming: the point of the sky under the pointer stays there.
  let goal = 1;
  let anchor: { at: Point; place: Point } | null = null;

  function zoomTo(next: number, at: Point) {
    if (flight) stop();
    if (!anchor || Math.hypot(anchor.at.x - at.x, anchor.at.y - at.y) > 2) anchor = { at, place: under(at) };
    const { place } = anchor;
    goal = within(next);
    if (isStill()) {
      put(place, at, goal);
      return stop();
    }
    run((elapsed) => {
      const rest = Math.log(goal / zoom);
      const isThere = Math.abs(rest) < 0.002;
      put(place, at, isThere ? goal : zoom * Math.exp(rest * (1 - Math.exp(-elapsed / 60))));
      if (isThere) stop();
      return !isThere;
    });
  }

  function flyTo(place: Point, height: number, at = middle(), onArrival = () => {}) {
    stop();
    if (isStill() || !isSettled) {
      put(place, at, height);
      goal = zoom;
      return onArrival();
    }
    const [from, low] = [under(at), zoom];
    let time = 0;
    flight = "there";
    land = () => {
      put(place, at, height);
      stop();
      onArrival();
    };
    run((elapsed) => {
      if (pointers.size > 0) return true; // or the star under a press would slip away from its click
      time = Math.min(FLIGHT_MS, time + elapsed);
      const n = glide(time / FLIGHT_MS);
      if (time === FLIGHT_MS) {
        land();
        return false;
      }
      goal = low * (height / low) ** n; // a zoom taken on the way starts from there
      put({ x: from.x + (place.x - from.x) * n, y: from.y + (place.y - from.y) * n }, at, goal);
      return true;
    });
  }

  const zoomBy = (factor: number) => !isTravelling() && zoomTo(goal * factor, middle());

  function showAll() {
    if (isTravelling()) return;
    const { width, height } = sky.getBoundingClientRect();
    const [place, whole] = [{ x: width / zoom / 2, y: height / zoom / 2 }, fitting()];
    flyTo(place, whole, middle(), () => {
      if (before) return;
      seeBeyond({ x: 0, y: 0 });
      put(place, middle());
    });
  }

  const view = (): View => ({ place: under(corner), height: zoom, beyond });

  /** Puts a star in the middle, a little closer. */
  function show(star: HTMLElement) {
    const [box, frame] = [star.getBoundingClientRect(), room.getBoundingClientRect()];
    const isVisible =
      box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom;
    if ((isStill() || isTravelling()) && isVisible && zoom >= READABLE) return;
    if (flight === "back") flight = "there";
    before ??= seen ?? view();
    const { place } = view();
    seeBeyond({ x: room.clientWidth / 2, y: room.clientHeight / 2 }); // or a star near an edge cannot be in the middle
    put(place, corner);
    // Where it rests: it may be on its springs.
    const centre = { x: star.offsetLeft + star.offsetWidth / 2, y: star.offsetTop + star.offsetHeight / 2 };
    flyTo(centre, before.height < READABLE ? 1 : Math.min(CLOSEST, before.height * LEAN));
  }

  /** Goes back to what was in view before. */
  function leave() {
    if (!before) return;
    // The room may have another size by now: where the sky will be is measured, not guessed.
    const [there, here] = [before, view()];
    const jumpTo = ({ place, height, beyond }: View) => {
      seeBeyond(beyond);
      put(place, corner, height);
    };
    jumpTo(there);
    const { place } = view();
    jumpTo(here);
    flyTo(place, there.height, corner, () => {
      jumpTo(there);
      before = null;
    });
    if (flight) flight = "back";
  }

  // Dragging with a mouse, a pen or a finger, and pinching with two.
  const pointers = new Map<number, Point>();
  let isDragging = false;
  let pressed: Element | null = null; // the star under the first finger
  let isHolding = false;
  let pinch: { place: Point; spread: number; zoom: number } | null = null;
  let trail: (Point & { time: number })[] = [];

  const local = (event: MouseEvent): Point => {
    const view = room.getBoundingClientRect();
    return { x: event.clientX - view.left, y: event.clientY - view.top };
  };
  const spread = ([a, b]: Point[]) => Math.hypot(a!.x - b!.x, a!.y - b!.y);
  const between = ([a, b]: Point[]) => ({ x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 });

  function letGo(speed?: Point) {
    if (isHolding) elastic.release(speed);
    isHolding = false;
  }

  function onDown(event: PointerEvent) {
    if (event.button !== 0 || isTravelling()) return;
    if (!flight || pointers.size > 0) stop(); // a press alone does not end a flight: it may be a double click
    if (pointers.size === 0) {
      isDragging = false;
      pressed = (event.target as Element).closest(".star");
    }
    letGo(); // a second finger pinches
    pointers.set(event.pointerId, local(event));
    trail = [];
    const fingers = [...pointers.values()];
    pinch = fingers.length === 2
      ? { place: under(between(fingers)), spread: Math.max(1, spread(fingers)), zoom }
      : null;
  }

  function onMove(event: PointerEvent) {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const now = local(event);
    if (!isDragging) {
      if (!pinch && Math.hypot(now.x - before.x, now.y - before.y) < SLOP) return;
      isDragging = true;
      if (flight) stop();
      isHolding = !pinch && pressed !== null && elastic.grab(pressed, under(before));
      room.classList.add("panning");
    }
    if (flight) stop(); // it started under the hand
    // Not on the press: a captured click never reaches the star.
    if (!room.hasPointerCapture(event.pointerId)) room.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, now);
    if (pinch) {
      const fingers = [...pointers.values()];
      put(pinch.place, between(fingers), within((pinch.zoom * spread(fingers)) / pinch.spread));
      goal = zoom;
    } else if (pointers.size === 1) {
      if (isHolding) elastic.hold(under(now));
      else room.scrollBy({ left: before.x - now.x, top: before.y - now.y, behavior: "instant" });
      trail = [...trail.filter(({ time }) => event.timeStamp - time < 80), { ...now, time: event.timeStamp }];
    }
  }

  function onUp(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    pinch = null;
    if (pointers.size > 0 || !isDragging) return;
    room.classList.remove("panning");
    // The end of a drag is not a click on the star that happens to be there.
    const ignore = (click: Event) => click.stopPropagation();
    window.addEventListener("click", ignore, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", ignore, true));

    const [first, last] = [trail[0], trail.at(-1)];
    if (!first || !last || last.time === first.time || event.timeStamp - last.time > 60 || isStill()) return letGo();
    const span = last.time - first.time;
    if (isHolding) {
      return letGo({ x: ((last.x - first.x) / span / zoom) * 1000, y: ((last.y - first.y) / span / zoom) * 1000 });
    }
    let [vx, vy] = [first.x - last.x, first.y - last.y].map((d) => d / span) as [number, number];
    let [left, top] = [room.scrollLeft, room.scrollTop]; // whole numbers in some browsers: slow moves would stall
    run((elapsed) => {
      room.scrollTo({ left: (left += vx * elapsed), top: (top += vy * elapsed), behavior: "instant" });
      const drag = Math.exp(-elapsed / 300);
      [vx, vy] = [vx * drag, vy * drag];
      return Math.hypot(vx, vy) > 0.02;
    });
  }

  function onWheel(event: WheelEvent) {
    event.preventDefault(); // or a pinch zooms the whole page
    if (isTravelling()) return;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      stop();
      room.scrollLeft += event.deltaX * unit;
      return;
    }
    // Browsers report a pinch on a trackpad as a small wheel move with Ctrl.
    zoomTo(goal * Math.exp(-event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.002)), local(event));
  }

  function onKey(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "+" || event.key === "=") zoomBy(1.4);
    else if (event.key === "-") zoomBy(1 / 1.4);
    else if (event.key === "0") showAll();
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  room.addEventListener("pointerdown", onDown, { signal });
  room.addEventListener("pointermove", onMove, { signal });
  room.addEventListener("pointerup", onUp, { signal });
  room.addEventListener("pointercancel", onUp, { signal });
  room.addEventListener("wheel", onWheel, { signal, passive: false });
  room.addEventListener("keydown", onKey, { signal });
  // The browser brings what gets the focus into view: not to be undone by the rest of a flight.
  document.addEventListener("keydown", ({ key }) => key === "Tab" && flight && land(), { signal, capture: true });
  // What opens a star is a click, even from the keyboard. Its card then takes some of the room, and moves the sky.
  document.addEventListener("click", () => {
    seen = view();
    setTimeout(() => (seen = null));
  }, { signal, capture: true });

  // The first stars are in the middle of the sky, which may be wider than the room beside the notebook.
  room.scrollLeft = (room.scrollWidth - room.clientWidth) / 2;

  function dispose() {
    listeners.abort();
    cancelAnimationFrame(request);
    cancelAnimationFrame(settling);
    for (const name of ["--zoom", "--beyond-x", "--beyond-y"]) room.style.removeProperty(name);
  }

  return { zoomBy, showAll, show, leave, dispose };
}
