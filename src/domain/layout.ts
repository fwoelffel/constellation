import type { GoalId } from "./goal";

export const STAR_BOX = { width: 150, above: 18, below: 62 }; // star + title on 3 lines
export const BASE_SKY = { width: 960, height: 744 }; // 1280 x 800 minus the top bar and the panel
export type Point = Readonly<{ x: number; y: number }>;
export type Placed = Point & Readonly<{ id: GoalId; parentIds: readonly GoalId[] }>;

type Size = { width: number; height: number };
type Sized = Point & Readonly<{ girth?: number }>; // how many times larger than a star without sub-goals
type Girths = ReadonlyMap<GoalId, number>;
type Family = Readonly<{ id: GoalId; parentIds: readonly GoalId[] }>;
type Link<T> = readonly [parent: T, child: T];

const MARGIN = 8;
const GROWTH = 0.1; // for each sub-goal
const GIRTH_MAX = 3;
const NEWCOMER = ""; // the id of a star that has none yet
const LINK_LENGTH = 130;

// New stars are searched on a grid, with a little air between boxes.
const GRID_STEP = 20;
const GRID_GAP = 6;
const GROWTH_STEP = 80;
const NEW_LINK_THROUGH_TITLE = 300;
const LINK_THROUGH_NEW_TITLE = 300;
const NEW_CROSSING = 150;
const CLEARANCE_CAP = 300; // a main star this far from the others is open enough
const CENTRE_PULL = 0.1; // among equally open places, a main star takes the most central one

// Full re-layout: force simulation from several seeded starts, best score wins.
const STARTS = 30;
const ITERATIONS = 200;
const COLLIDE_AFTER = 80; // stars pass through each other first, so links can untangle
const FINAL_COLLISIONS = 60;
const REPULSION = 500;
const SPRING = 0.2;
const GRAVITY = { x: 0.03, y: 0.07 }; // stronger vertically: the sky is wider than tall
const DAMPING = 0.6;
const COLLISION_GAP = { x: 10, y: 8 };
const SCORE = { overlap: 1000, throughTitle: 30, crossing: 10, lengthDivisor: 100 };
const STARS_PER_SCREEN = 30;

/** A star grows with its number of direct sub-goals. */
export const girthOf = (subGoals: number) => Math.min(GIRTH_MAX, 1 + GROWTH * subGoals);

export function girthsOf(stars: readonly Family[]): Girths {
  const children = new Map<GoalId, number>();
  for (const { parentIds } of stars) for (const id of parentIds) children.set(id, (children.get(id) ?? 0) + 1);
  return new Map(stars.map(({ id }) => [id, girthOf(children.get(id) ?? 0)]));
}

const grow = <T extends Family>(stars: readonly T[], girths: Girths) =>
  stars.map((star) => ({ ...star, girth: girths.get(star.id) ?? 1 }));

const above = ({ girth = 1 }: Sized) => STAR_BOX.above * girth;
const below = ({ girth = 1 }: Sized) => STAR_BOX.below + STAR_BOX.above * (girth - 1); // the title goes down

export function skySize(stars: readonly Sized[]): Size {
  return {
    width: Math.max(BASE_SKY.width, ...stars.map((s) => s.x + STAR_BOX.width / 2 + MARGIN)),
    height: Math.max(BASE_SKY.height, ...stars.map((s) => Math.ceil(s.y + below(s) + MARGIN))),
  };
}

const overlaps = (a: Sized, b: Sized, gap = 0) =>
  Math.abs(a.x - b.x) < STAR_BOX.width + gap &&
  Math.abs(a.y - b.y) < (a.y < b.y ? below(a) + above(b) : below(b) + above(a)) + gap;

export const hasOverlap = (stars: readonly Sized[]) => stars.some((a, i) => stars.slice(i + 1).some((b) => overlaps(a, b)));

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Where a star centre may go for its box to stay inside a sky of this size.
const centreBounds = ({ width, height }: Size, over: number, under: number) => ({
  left: STAR_BOX.width / 2 + MARGIN,
  right: Math.floor(width - STAR_BOX.width / 2 - MARGIN),
  top: Math.ceil(over + MARGIN),
  bottom: Math.floor(height - under - MARGIN),
});

// Never empty: the sky grows downwards until there is room.
function freePlaces(taken: readonly Sized[], size: Size, girth: number): Point[] {
  const star = { x: 0, y: 0, girth };
  for (let height = size.height; ; height += GROWTH_STEP) {
    const { left, right, top, bottom } = centreBounds({ width: size.width, height }, above(star), below(star));
    const places: Point[] = [];
    for (let x = left; x <= right; x += GRID_STEP) {
      for (let y = top; y <= bottom; y += GRID_STEP) {
        if (!taken.some((other) => overlaps(other, { x, y, girth }, GRID_GAP))) places.push({ x, y });
      }
    }
    if (places.length > 0) return places;
  }
}

const lowestBy = <T>(items: readonly T[], cost: (item: T) => number): T =>
  items
    .map((item) => ({ item, cost: cost(item) }))
    .reduce((best, next) => (next.cost < best.cost ? next : best)).item;

function linksOf<T extends Placed>(stars: readonly T[]): Link<T>[] {
  const byId = new Map(stars.map((star) => [star.id, star]));
  return stars.flatMap((child) =>
    child.parentIds.flatMap((parentId) => {
      const parent = byId.get(parentId);
      return parent ? [[parent, child] as const] : [];
    }),
  );
}

// Does the segment run through the title under this star? (Liang-Barsky clipping)
function crossesTitle(from: Point, to: Point, star: Sized): boolean {
  const left = star.x - STAR_BOX.width / 2 + 12;
  const right = star.x + STAR_BOX.width / 2 - 12;
  const top = star.y + 12;
  const bottom = star.y + below(star) - 6;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let enter = 0;
  let leave = 1;
  for (const [p, q] of [
    [-dx, from.x - left],
    [dx, right - from.x],
    [-dy, from.y - top],
    [dy, bottom - from.y],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    if (p < 0) enter = Math.max(enter, q / p);
    else leave = Math.min(leave, q / p);
  }
  return leave > enter;
}

const side = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

const segmentsCross = (a: Point, b: Point, c: Point, d: Point) =>
  side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);

// Only the new star is placed: existing stars never move on their own.
export function placeStar(
  known: readonly Placed[],
  parentId: GoalId | null,
  id: GoalId = NEWCOMER,
  girths = girthsOf([...known, { id, parentIds: parentId === null ? [] : [parentId] }]),
): Point {
  if (known.length === 0) return { x: BASE_SKY.width / 2, y: BASE_SKY.height / 2 };
  const stars = grow(known, girths);
  const girth = girths.get(id) ?? 1;
  const parent = stars.find((star) => star.id === parentId);
  const links = linksOf(stars);
  const size = skySize(stars);
  const centre = { x: size.width / 2, y: size.height / 2 };

  const cost = (place: Point) => {
    const through = links.filter(([a, b]) => crossesTitle(a, b, { ...place, girth })).length;
    const base = through * LINK_THROUGH_NEW_TITLE;
    if (!parent) {
      const clearance = Math.min(CLEARANCE_CAP, ...stars.map((star) => distance(star, place)));
      return base - clearance + distance(centre, place) * CENTRE_PULL;
    }

    const titles = stars.filter((star) => star !== parent && crossesTitle(parent, place, star)).length;
    const crossings = links.filter(
      // Links sharing the parent meet the new one there, which is not a crossing.
      ([a, b]) => a !== parent && b !== parent && segmentsCross(parent, place, a, b),
    ).length;
    return (
      base +
      titles * NEW_LINK_THROUGH_TITLE +
      crossings * NEW_CROSSING +
      Math.abs(distance(parent, place) - LINK_LENGTH)
    );
  };

  return lowestBy(freePlaces(stars, size, girth), cost);
}

type Node = { id: GoalId; parentIds: readonly GoalId[]; x: number; y: number; girth: number };

// mulberry32: seeded, so the same sky always tidies the same way.
function seededRandom(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function forEachPair<T>(items: readonly T[], visit: (a: T, b: T) => void): void {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) visit(items[i]!, items[j]!);
  }
}

// Tens of millions of pairs for a hundred stars: plain arrays and loops, or opening a galaxy makes one wait.
type Bodies = Record<"x" | "y" | "vx" | "vy" | "above" | "below", Float64Array>;

function keepInside({ x, y, above, below }: Bodies, size: Size): void {
  for (let i = 0; i < x.length; i++) {
    const { left, right, top, bottom } = centreBounds(size, above[i]!, below[i]!);
    x[i] = Math.max(left, Math.min(right, x[i]!));
    y[i] = Math.max(top, Math.min(bottom, y[i]!));
  }
}

// Pushes overlapping boxes apart along the axis that needs the smaller move.
function collide(bodies: Bodies, size: Size): void {
  const { x, y, above, below } = bodies;
  const width = STAR_BOX.width + COLLISION_GAP.x;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < x.length; i++) {
      for (let j = i + 1; j < x.length; j++) {
        const dx = x[j]! - x[i]!;
        const overlapX = width - Math.abs(dx);
        if (overlapX <= 0) continue;
        const dy = y[j]! - y[i]!;
        const height = dy > 0 ? below[i]! + above[j]! : below[j]! + above[i]!;
        const overlapY = height + COLLISION_GAP.y - Math.abs(dy);
        if (overlapY <= 0) continue;
        if (overlapX / STAR_BOX.width < overlapY / height) {
          const push = ((dx < 0 ? -1 : 1) * overlapX) / 2;
          x[i]! -= push;
          x[j]! += push;
        } else {
          const push = ((dy < 0 ? -1 : 1) * overlapY) / 2;
          y[i]! -= push;
          y[j]! += push;
        }
      }
    }
  }
  keepInside(bodies, size);
}

// One step of the simulation; heat goes from 1 down to 0.
function applyForces({ x, y, vx, vy }: Bodies, links: readonly (readonly [number, number])[], size: Size, heat: number): void {
  for (let i = 0; i < x.length; i++) {
    for (let j = i + 1; j < x.length; j++) {
      const dx = x[j]! - x[i]! || 0.1;
      const dy = y[j]! - y[i]! || 0.1;
      const force = (REPULSION * heat) / Math.max(100, dx * dx + dy * dy);
      vx[i]! -= dx * force;
      vy[i]! -= dy * force;
      vx[j]! += dx * force;
      vy[j]! += dy * force;
    }
  }
  for (const [a, b] of links) {
    const dx = x[b]! - x[a]!;
    const dy = y[b]! - y[a]!;
    const length = Math.hypot(dx, dy) || 1;
    const force = ((length - LINK_LENGTH) / length) * heat * SPRING;
    vx[a]! += dx * force;
    vy[a]! += dy * force;
    vx[b]! -= dx * force;
    vy[b]! -= dy * force;
  }
  for (let i = 0; i < x.length; i++) {
    vx[i] = (vx[i]! + (size.width / 2 - x[i]!) * GRAVITY.x * heat) * DAMPING;
    vy[i] = (vy[i]! + (size.height / 2 - y[i]!) * GRAVITY.y * heat) * DAMPING;
    x[i]! += vx[i]!;
    y[i]! += vy[i]!;
  }
}

function simulate(stars: readonly Placed[], girths: Girths, size: Size, seed: number): Node[] {
  const random = seededRandom(seed);
  const zeros = () => new Float64Array(stars.length);
  const grown = grow(stars, girths);
  const bodies: Bodies = {
    x: zeros(), y: zeros(), vx: zeros(), vy: zeros(), above: Float64Array.from(grown, above), below: Float64Array.from(grown, below),
  };
  for (let i = 0; i < stars.length; i++) {
    bodies.x[i] = size.width * (0.1 + 0.8 * random());
    bodies.y[i] = size.height * (0.1 + 0.8 * random());
  }
  const rank = new Map(stars.map((star, i) => [star, i]));
  const links = linksOf(stars).map(([parent, child]) => [rank.get(parent)!, rank.get(child)!] as const);
  for (let i = 0; i < ITERATIONS; i++) {
    applyForces(bodies, links, size, 1 - i / ITERATIONS);
    if (i > COLLIDE_AFTER) collide(bodies, size);
  }
  for (let i = 0; i < FINAL_COLLISIONS; i++) collide(bodies, size);
  bodies.x.forEach((x, i) => (bodies.x[i] = Math.round(x)));
  bodies.y.forEach((y, i) => (bodies.y[i] = Math.round(y)));
  keepInside(bodies, size);
  return grown.map(({ id, parentIds, girth }, i) => ({ id, parentIds, girth, x: bodies.x[i]!, y: bodies.y[i]! }));
}

// Lower is better.
function score(nodes: readonly Node[]): number {
  const links = linksOf(nodes);
  let total = 0;
  forEachPair(nodes, (a, b) => {
    if (overlaps(a, b)) total += SCORE.overlap;
  });
  for (const [a, b] of links) {
    total += distance(a, b) / SCORE.lengthDivisor;
    total += nodes.filter((n) => n !== a && n !== b && crossesTitle(a, b, n)).length * SCORE.throughTitle;
  }
  forEachPair(links, ([a, b], [c, d]) => {
    const shared = a === c || a === d || b === c || b === d;
    if (!shared && segmentsCross(a, b, c, d)) total += SCORE.crossing;
  });
  return total;
}

// Collisions can fail to converge in a crowded sky: move whatever still overlaps to the nearest free place.
function separate(nodes: readonly Node[], size: Size): void {
  const settled: Node[] = [];
  for (const node of nodes) {
    if (settled.some((other) => overlaps(other, node))) {
      Object.assign(node, lowestBy(freePlaces(settled, size, node.girth), (place) => distance(node, place)));
    }
    settled.push(node);
  }
}

const KEPT = 40;
type Draft = { candidates: Node[][]; places?: ReadonlyMap<GoalId, Point> };
const drafts = new Map<string, Draft>();

// Depends on the goals, their links and their sizes only: a galaxy that has not changed is laid out once.
function draftOf(stars: readonly Placed[], girths: Girths): Draft {
  const key = JSON.stringify(stars.map(({ id, parentIds }) => [id, parentIds, girths.get(id)]));
  const draft = drafts.get(key) ?? { candidates: [] };
  drafts.delete(key); // the oldest one goes first
  drafts.set(key, draft);
  if (drafts.size > KEPT) drafts.delete(drafts.keys().next().value!);
  return draft;
}

function addCandidate(stars: readonly Placed[], girths: Girths, { candidates }: Draft): Size {
  const scale = Math.sqrt(Math.max(1, stars.length / STARS_PER_SCREEN));
  const size = { width: BASE_SKY.width * scale, height: BASE_SKY.height * scale };
  if (candidates.length < STARTS) candidates.push(simulate(stars, girths, size, candidates.length + 1));
  return size;
}

/** Does a small part of the work of `tidy` ahead of time. False when there is nothing left to do. */
export function prepareTidy(stars: readonly Placed[], girths = girthsOf(stars)): boolean {
  const draft = draftOf(stars, girths);
  if (draft.places) return false;
  if (draft.candidates.length < STARTS) addCandidate(stars, girths, draft);
  else tidy(stars, girths);
  return true;
}

/** `girths` also counts the sub-goals that are out of view. */
export function tidy(stars: readonly Placed[], girths = girthsOf(stars)): ReadonlyMap<GoalId, Point> {
  const draft = draftOf(stars, girths);
  if (draft.places) return draft.places;
  let size = addCandidate(stars, girths, draft);
  while (draft.candidates.length < STARTS) size = addCandidate(stars, girths, draft);
  const best = lowestBy(draft.candidates, score);
  separate(best, size);
  draft.candidates = [];
  return (draft.places = new Map(best.map(({ id, x, y }) => [id, { x, y }])));
}
