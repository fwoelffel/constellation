import { STAR_BOX } from "@/domain/layout";
import type { Elastic } from "./elastic";
import { isTouch } from "./touch";

type Point = Readonly<{ x: number; y: number }>;

const FURTHEST = 0.4;
const CLOSEST = 2.5;
const READABLE = 0.75;
const LEAN = 1.15; // towards an open star
const MARGIN = { x: 16, y: 48 }; // around the whole sky: the zoom buttons are down there
// The same for fingers, around the stars alone: a phone has no room for the empty edges of the sky.
// Half a title on each side, and one under the last star, above larger buttons.
const EDGES = { x: STAR_BOX.width / 2 + 4, top: 28, bottom: 60 + STAR_BOX.below };
const FAINTEST = 0.1;
const AFTER_PINCH_MS = 200;
const REACH = 24; // px around a star that a finger can miss it by
const FLIGHT_MS = 700;
const SLOP = 4; // px before a press becomes a drag
const TREMBLE = 12; // the same for a finger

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
  type View = Readonly<{ place: Point; height: number; beyond: Point; isWhole: boolean }>;
  const corner = { x: 0, y: 0 };
  let before: View | null = null;
  let seen: View | null = null; // at the click under way
  let flight: "there" | "back" | null = null;
  let land = () => {};
  let isWhole = false; // everything is in view, and stays so when the room changes. Only for fingers.
  let measured = middle(); // for which size of the room the sky was last put in place

  /** The point of the sky at a point of the room. */
  function under(point: Point): Point {
    const [box, view] = [sky.getBoundingClientRect(), room.getBoundingClientRect()];
    return { x: (point.x - box.left + view.left) / zoom, y: (point.y - box.top + view.top) / zoom };
  }

  function put(place: Point, at: Point, to = zoom) {
    measured = middle();
    if (to !== zoom) room.style.setProperty("--zoom", `${(zoom = to)}`);
    room.scrollTo({ left: beyond.x + place.x * zoom - at.x, top: beyond.y + place.y * zoom - at.y, behavior: "instant" });
  }

  function seeBeyond(next: Point) {
    beyond = next;
    room.style.setProperty("--beyond-x", `${next.x}px`);
    room.style.setProperty("--beyond-y", `${next.y}px`);
  }

  /** The view of everything: `place`, in the sky, goes to `at`, in the room. */
  function whole(): { place: Point; height: number; at: Point } {
    const stars = [...sky.querySelectorAll<HTMLElement>(".star")];
    if (!isTouch() || stars.length === 0) {
      const { width, height } = sky.getBoundingClientRect();
      const [spareX, spareY] = [room.clientWidth - 2 * MARGIN.x, room.clientHeight - 2 * MARGIN.y];
      return {
        place: { x: width / zoom / 2, y: height / zoom / 2 },
        height: Math.min(1, (spareX * zoom) / width, (spareY * zoom) / height),
        at: middle(),
      };
    }
    const [xs, ys] = [stars.map((star) => star.offsetLeft + star.offsetWidth / 2), stars.map((star) => star.offsetTop + STAR_BOX.above)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const spare = { x: room.clientWidth - 2 * EDGES.x, y: room.clientHeight - EDGES.top - EDGES.bottom };
    return {
      place: { x: (left + right) / 2, y: (top + bottom) / 2 },
      height: Math.max(FAINTEST, Math.min(1, spare.x / (right - left), spare.y / (bottom - top))),
      at: { x: room.clientWidth / 2, y: EDGES.top + Math.max(0, spare.y) / 2 },
    };
  }

  /** Lets any point of the sky go to the middle, without moving what is in view. */
  function loosen() {
    const { place } = view();
    seeBeyond(middle());
    put(place, corner);
  }

  function frame() {
    seeBeyond(middle());
    const { place, height, at } = whole();
    put(place, at, height);
    goal = zoom;
    isWhole = true;
  }

  const within = (value: number) => Math.min(CLOSEST, Math.max(Math.min(FURTHEST, whole().height), value));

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
    isWhole = false;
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
    const { place, height, at } = whole();
    if (isTouch()) loosen();
    flyTo(place, height, at, () => {
      if (before) return;
      if (isTouch()) return frame();
      seeBeyond({ x: 0, y: 0 });
      put(place, at);
    });
  }

  const view = (): View => ({ place: under(corner), height: zoom, beyond, isWhole });

  /** Puts a star in the middle, a little closer. */
  function show(star: HTMLElement) {
    const [box, frame] = [star.getBoundingClientRect(), room.getBoundingClientRect()];
    const isVisible =
      box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom;
    if ((isStill() || isTravelling()) && isVisible && zoom >= READABLE) return;
    if (flight === "back") flight = "there";
    before ??= seen ?? view();
    isWhole = false;
    loosen(); // or a star near an edge cannot be in the middle
    // Where it rests: it may be on its springs.
    const centre = { x: star.offsetLeft + star.offsetWidth / 2, y: star.offsetTop + star.offsetHeight / 2 };
    flyTo(centre, before.height < READABLE ? 1 : Math.min(CLOSEST, before.height * LEAN), middle(), () => {
      // The room may have changed on the way: the keyboard of a phone went away, for instance.
      seeBeyond(middle());
      put(centre, middle());
    });
  }

  /** Goes back to what was in view before. */
  function leave() {
    if (!before) return;
    if (before.isWhole) {
      loosen();
      const { place, height, at } = whole();
      flyTo(place, height, at, () => {
        before = null;
        frame();
      });
      if (flight) flight = "back";
      return;
    }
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
  let squeezing = 0;
  let pinchedAt = 0;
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
      // The box of a star is mostly empty, but for satellites that come and go: a finger there moves the sky.
      const target = event.target as Element;
      const isBeside = !target.closest(".glyph") || target.closest(".satellites");
      pressed = event.pointerType === "touch" && isBeside ? null : target.closest(".star");
    }
    letGo(); // a second finger pinches
    pointers.set(event.pointerId, local(event));
    trail = [];
    pinch = startPinch();
  }

  function startPinch() {
    const fingers = [...pointers.values()];
    return fingers.length === 2 ? { place: under(between(fingers)), spread: Math.max(1, spread(fingers)), zoom } : null;
  }

  /** Once per frame: each finger tells its own moves, and a zoom is a lot of work for a phone. */
  function squeeze() {
    cancelAnimationFrame(squeezing);
    squeezing = 0;
    const fingers = [...pointers.values()];
    if (!pinch || fingers.length !== 2) return;
    put(pinch.place, between(fingers), within((pinch.zoom * spread(fingers)) / pinch.spread));
    goal = zoom;
    isWhole = false;
  }

  function onMove(event: PointerEvent) {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const now = local(event);
    if (!isDragging) {
      if (!pinch && Math.hypot(now.x - before.x, now.y - before.y) < (event.pointerType === "touch" ? TREMBLE : SLOP)) return;
      isDragging = true;
      if (flight) stop();
      isHolding = !pinch && pressed !== null && elastic.grab(pressed, under(before));
      if (!isHolding) isWhole = false;
      room.classList.add("panning");
    }
    if (flight) stop(); // it started under the hand
    // Not on the press: a captured click never reaches the star.
    if (!room.hasPointerCapture(event.pointerId)) room.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, now);
    if (pinch) {
      squeezing ||= requestAnimationFrame(squeeze);
    } else if (pointers.size === 1) {
      if (isHolding) elastic.hold(under(now));
      else room.scrollBy({ left: before.x - now.x, top: before.y - now.y, behavior: "instant" });
      trail = [...trail.filter(({ time }) => event.timeStamp - time < 80), { ...now, time: event.timeStamp }];
    }
  }

  function onUp(event: PointerEvent) {
    if (squeezing) squeeze();
    if (!pointers.delete(event.pointerId)) return;
    if (pinch) pinchedAt = event.timeStamp;
    pinch = startPinch(); // a palm may have come and gone
    if (pointers.size > 0 || !isDragging) return;
    room.classList.remove("panning");
    // The end of a drag is not a click on the star that happens to be there.
    const ignore = (click: Event) => click.stopPropagation();
    window.addEventListener("click", ignore, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", ignore, true));

    if (event.timeStamp - pinchedAt < AFTER_PINCH_MS) return letGo(); // the second finger only follows the first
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
      isWhole = false;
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

  /** From afar, a star is smaller than a finger: the nearest one takes the tap. */
  function onClick(event: MouseEvent) {
    const { target, clientX, clientY, detail } = event;
    if (!isTouch() || detail === 0) return; // from the keyboard, or from here
    const near = [...sky.querySelectorAll<HTMLElement>(".star")].map((star) => {
      const { x, y, width, height } = star.querySelector(".glyph")!.getBoundingClientRect();
      return { star, away: Math.hypot(x + width / 2 - clientX, y + height / 2 - clientY) };
    }).filter(({ away }) => away <= REACH).sort((a, b) => a.away - b.away)[0];
    if (!near || near.star.contains(target as Element)) return;
    event.stopPropagation();
    near.star.click();
  }

  // A panel, a rotation or a keyboard changes the room: what was in the middle stays there.
  const resizing = new ResizeObserver(() => {
    const [was, is] = [measured, middle()];
    if (!isTouch() || flight || (was.x === is.x && was.y === is.y)) return;
    if (isWhole) return frame();
    const place = under(was);
    seeBeyond(is);
    put(place, is);
  });

  const listeners = new AbortController();
  const { signal } = listeners;
  room.addEventListener("pointerdown", onDown, { signal });
  room.addEventListener("pointermove", onMove, { signal });
  room.addEventListener("pointerup", onUp, { signal });
  room.addEventListener("pointercancel", onUp, { signal });
  room.addEventListener("wheel", onWheel, { signal, passive: false });
  room.addEventListener("keydown", onKey, { signal });
  room.addEventListener("click", onClick, { signal, capture: true });
  // The browser brings what gets the focus into view: not to be undone by the rest of a flight.
  document.addEventListener("keydown", ({ key }) => key === "Tab" && flight && land(), { signal, capture: true });
  // Safari does it a little later: Enter may come first, and the way back would miss the star.
  let isAwaited = false;
  room.addEventListener("focusin", () => (isAwaited = true), { signal });
  room.addEventListener("scroll", () => (isAwaited = false), { signal });
  // What opens a star is a click, even from the keyboard. Its card then takes some of the room, and moves the sky.
  document.addEventListener("click", ({ target, detail }) => {
    const star = isAwaited && detail === 0 && !before && (target as Element).closest(".star:focus");
    if (star) star.scrollIntoView({ block: "nearest", inline: "nearest" });
    seen = view();
    setTimeout(() => (seen = null));
  }, { signal, capture: true });

  // The first stars are in the middle of the sky, which may be wider than the room beside the notebook.
  room.scrollLeft = (room.scrollWidth - room.clientWidth) / 2;
  if (isTouch()) frame();
  resizing.observe(room);

  function dispose() {
    listeners.abort();
    resizing.disconnect();
    cancelAnimationFrame(request);
    cancelAnimationFrame(settling);
    cancelAnimationFrame(squeezing);
    for (const name of ["--zoom", "--beyond-x", "--beyond-y"]) room.style.removeProperty(name);
  }

  return { zoomBy, showAll, show, leave, dispose };
}
