import type { GoalId } from "@/domain/goal";
import { COLLAPSE_MS, type Turn } from "./motion";
import { advance, atHome, isResting, type Body, type Feel } from "./springs";

type Point = Readonly<{ x: number; y: number }>;
type Star = { element: HTMLElement; left: string; top: string; home: Point; body: Body; isMoved: boolean };

const HOLDING: Feel = { home: 8, bond: 220, drag: 14 }; // the constellation comes along
const FREE: Feel = { home: 130, bond: 220, drag: 10 }; // springs back
const MOVING: Feel = { home: 48, bond: 60, drag: 10.5 }; // long ways: hardly any overshoot
const STRIKE = 250; // px per second given to the neighbours of a star that lights up
const BLAST = 460; // the same, right beside a star that explodes
const BLAST_REACH = 380; // px
const BLAST_PACE = 0.7; // ms per px: the wave takes its time
const OVER_MS = 1300; // the last shard has burnt out
const FASTEST = 1500;

export type Elastic = ReturnType<typeof createElastic>;

/**
 * Gives the stars a mass and the links some spring. React decides where stars are; this only moves them away
 * from there for a while, and leaves nothing on the page once they are back.
 */
export function createElastic(sky: HTMLElement) {
  const room = sky.closest(".sky-scroll")!;
  let stars = new Map<GoalId, Star>();
  let links: { element: SVGElement; flow: HTMLElement; parent: Star; child: Star }[] = [];
  let lit: ReadonlyMap<GoalId, Turn> = new Map();
  let feel = FREE;
  let request = 0;
  let held: { star: Star; offset: Point } | null = null;
  const strikes = new Set<ReturnType<typeof setTimeout>>();

  // Under the trip between two galaxies, stars already move.
  const canMove = () =>
    !matchMedia("(prefers-reduced-motion: reduce)").matches && !room.parentElement!.querySelector(".voyage canvas");

  const place = (left: string, top: string): Point => ({
    x: (parseFloat(left) / 100) * sky.offsetWidth,
    y: (parseFloat(top) / 100) * sky.offsetHeight,
  });

  /** Where the sky starts in the room, in px of the sky. */
  function measure(): Point {
    const [inner, outer] = [sky.getBoundingClientRect(), room.getBoundingClientRect()];
    const zoom = inner.width / sky.offsetWidth || 1;
    return { x: (inner.left - outer.left) / zoom, y: (inner.top - outer.top) / zoom };
  }
  let origin = measure();

  function put(element: Element, x: string, y: string, { left, top, home, body, isMoved }: Star) {
    element.setAttribute(x, isMoved ? `${home.x + body.x}` : left);
    element.setAttribute(y, isMoved ? `${home.y + body.y}` : top);
  }

  /** For what flows along a link, from the child to its parent. */
  function aim({ flow, parent, child }: (typeof links)[number]) {
    const [dx, dy] = [parent.home.x + parent.body.x - child.home.x - child.body.x, parent.home.y + parent.body.y - child.home.y - child.body.y];
    flow.style.setProperty("--angle", `${Math.atan2(dy, dx)}rad`);
    flow.style.setProperty("--span", `${Math.hypot(dx, dy)}px`);
    flow.style.translate = child.isMoved ? `${child.body.x}px ${child.body.y}px` : "";
  }

  function draw() {
    const wasMoved = new Set([...stars.values()].filter((star) => star.isMoved));
    for (const star of stars.values()) {
      star.isMoved = !isResting(star.body);
      if (star.isMoved) star.element.style.transform = `translate(${star.body.x}px, ${star.body.y}px)`;
      else if (wasMoved.has(star)) star.element.style.transform = "";
    }
    const isDrawn = (star: Star) => star.isMoved || wasMoved.has(star);
    for (const link of links) {
      const { element, parent, child } = link;
      if (!isDrawn(parent) && !isDrawn(child)) continue;
      aim(link);
      for (const line of element.querySelectorAll("line")) {
        const [start, end] = line.hasAttribute("data-down") ? [parent, child] : [child, parent];
        put(line, "x1", "y1", start);
        put(line, "x2", "y2", end);
      }
    }
  }

  function run() {
    if (request) return;
    let last: number | null = null;
    const frame = (now: number) => {
      const seconds = Math.min(now - (last ?? now), 33) / 1000; // a slow frame slows down, it does not jump
      last = now;
      if (seconds > 0) advance([...stars.values()].map(({ body }) => body), links.map(({ parent, child }) => [parent.body, child.body]), feel, seconds);
      draw();
      request = [...stars.values()].some((star) => star.isMoved) || seconds === 0 ? requestAnimationFrame(frame) : 0;
      if (!request) for (const { body } of stars.values()) Object.assign(body, atHome());
    };
    request = requestAnimationFrame(frame);
  }

  function later(ms: number, action: () => void) {
    const timer = setTimeout(() => {
      strikes.delete(timer);
      action();
    }, ms);
    strikes.add(timer);
  }

  function push(body: Body, dx: number, dy: number, speed: number) {
    const away = Math.hypot(dx, dy) || 1;
    body.vx += (dx / away) * speed;
    body.vy += (dy / away) * speed;
  }

  /** The neighbours of a star that lights up feel it. */
  function strike(id: GoalId) {
    const star = stars.get(id);
    if (!star || !canMove()) return;
    for (const { parent, child } of links) {
      if (parent !== star && child !== star) continue;
      const other = parent === star ? child : parent;
      push(other.body, other.home.x - star.home.x, other.home.y - star.home.y, STRIKE);
    }
    if (!held && !request) feel = FREE;
    run();
  }

  /** Everything around a star that explodes is blown away, the nearest first. */
  function blast({ x, y }: Point) {
    for (const { home, body } of stars.values()) {
      const [dx, dy] = [home.x - x, home.y - y];
      const away = Math.hypot(dx, dy);
      if (away > BLAST_REACH) continue;
      later(COLLAPSE_MS + away * BLAST_PACE, () => {
        if (!canMove()) return;
        push(body, dx, dy, BLAST * (1 - away / BLAST_REACH));
        if (!held && !request) feel = FREE;
        run();
      });
    }
  }

  /** Puts an explosion where its star was, with what is left of its links. */
  function explode(element: SVGElement, { x, y }: Point) {
    element.setAttribute("transform", `translate(${x} ${y})`);
    for (const line of element.querySelectorAll<SVGElement>("[data-tie]")) {
      const other = stars.get(line.dataset.tie!);
      if (!other) continue;
      line.setAttribute("x1", `${other.home.x + other.body.x - x}`);
      line.setAttribute("y1", `${other.home.y + other.body.y - y}`);
    }
    if (canMove()) blast({ x, y });
    later(OVER_MS, () => (element.style.display = "none")); // or it would play again when motion is allowed again
  }

  /** After each render: what changed place goes there on its springs. `turns` are the stars lit by hand. */
  function commit(turns: ReadonlyMap<GoalId, Turn>) {
    const before = stars;
    const from = origin;
    origin = measure(); // a sky that gets smaller also scrolls
    stars = new Map(
      [...sky.querySelectorAll<HTMLElement>("[data-goal]")].map((element) => {
        const id = element.dataset.goal!;
        const { left, top } = element.style;
        const star: Star = { element, left, top, home: place(left, top), body: atHome(), isMoved: false };
        const old = before.get(id);
        if (old) {
          star.body = old.body;
          star.isMoved = old.isMoved;
        }
        return [id, star];
      }),
    );
    const isGoing = canMove() && [...stars].some(([id, { left, top }]) => {
      const old = before.get(id);
      return old && (old.left !== left || old.top !== top);
    });
    const flows = sky.querySelectorAll<HTMLElement>(".flow");
    links = [...sky.querySelectorAll<SVGElement>("[data-child]")].map((element, index) => ({
      element, flow: flows[index]!, parent: stars.get(element.dataset.parent!)!, child: stars.get(element.dataset.child!)!,
    }));
    links.forEach(aim);
    if (held) {
      const star = stars.get(held.star.element.dataset.goal!);
      held = star ? { ...held, star } : null;
    }
    if (isGoing) {
      for (const [id, { home, body }] of stars) {
        const old = before.get(id);
        if (!old || body.isHeld) continue;
        body.x += from.x + old.home.x - origin.x - home.x;
        body.y += from.y + old.home.y - origin.y - home.y;
      }
      if (!held) feel = MOVING;
      run();
    }
    for (const element of sky.querySelectorAll<SVGElement>("[data-gone]:not([transform])")) {
      const old = before.get(element.dataset.gone!);
      if (!old) continue; // it was not in this galaxy
      // The last star has nothing to stay in line with: it keeps its place on screen.
      const home = isGoing || stars.size === 0 ? { x: from.x + old.home.x - origin.x, y: from.y + old.home.y - origin.y } : place(old.left, old.top);
      explode(element, { x: home.x + old.body.x, y: home.y + old.body.y });
    }
    if (request) draw(); // React may just have put some of them back

    for (const [id, turn] of turns) {
      if (lit.get(id) === turn) continue;
      later(turn.time, () => strike(id));
    }
    lit = turns;
  }

  /** Takes a star at a point of the sky. False if it cannot be moved. */
  function grab(element: Element, { x, y }: Point): boolean {
    const star = [...stars.values()].find((other) => other.element === element);
    if (!star || !canMove()) return false;
    held = { star, offset: { x: star.body.x - x, y: star.body.y - y } };
    star.body.isHeld = true;
    star.element.classList.add("held");
    feel = HOLDING;
    run();
    return true;
  }

  function hold({ x, y }: Point) {
    if (held) Object.assign(held.star.body, { x: x + held.offset.x, y: y + held.offset.y });
  }

  /** Lets the star go, with the speed of the hand in px per second. */
  function release(speed: Point = { x: 0, y: 0 }) {
    if (!held) return;
    const slow = Math.min(1, FASTEST / (Math.hypot(speed.x, speed.y) || 1));
    Object.assign(held.star.body, { isHeld: false, vx: speed.x * slow, vy: speed.y * slow });
    held.star.element.classList.remove("held");
    held = null;
    feel = FREE;
  }

  // A larger window stretches the sky: places move, stars do not travel.
  const follow = () => {
    origin = measure();
    for (const star of stars.values()) star.home = place(star.left, star.top);
    links.forEach(aim);
  };
  const resizing = new ResizeObserver(follow);
  resizing.observe(sky);
  resizing.observe(sky.parentElement!); // zoomed
  room.addEventListener("scroll", follow);

  function dispose() {
    resizing.disconnect();
    room.removeEventListener("scroll", follow);
    cancelAnimationFrame(request);
    strikes.forEach(clearTimeout);
  }

  return { commit, grab, hold, release, dispose };
}
