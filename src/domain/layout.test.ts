import { describe, expect, it } from "vitest";
import { BASE_SKY, girthOf, girthsOf, hasOverlap, placeStar, prepareTidy, skySize, STAR_BOX, tidy, type Placed, type Point } from "./layout";

// Deterministic pseudo-random generator (mulberry32), so failures can be replayed.
function random(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Random DAG: parents always come before their children, some stars have two parents.
function graph(seed: number, size: number): Placed[] {
  const next = random(seed);
  const stars: Placed[] = [];
  for (let i = 0; i < size; i++) {
    const parents = new Set<string>();
    if (i > 0 && next() < 0.8) parents.add(`s${Math.floor(next() * i)}`);
    if (i > 2 && next() < 0.17) parents.add(`s${Math.floor(next() * i)}`);
    stars.push({ id: `s${i}`, parentIds: [...parents], x: 0, y: 0 });
  }
  return stars;
}

const overlap = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) < STAR_BOX.width && Math.abs(a.y - b.y) < STAR_BOX.above + STAR_BOX.below;

function expectClean(stars: readonly Point[]) {
  const size = skySize(stars);
  stars.forEach((a, i) => {
    expect(a.x - STAR_BOX.width / 2).toBeGreaterThanOrEqual(0);
    expect(a.y - STAR_BOX.above).toBeGreaterThanOrEqual(0);
    expect(a.x + STAR_BOX.width / 2).toBeLessThanOrEqual(size.width);
    expect(a.y + STAR_BOX.below).toBeLessThanOrEqual(size.height);
    stars.slice(i + 1).forEach((b) => expect(overlap(a, b), `${JSON.stringify(a)} / ${JSON.stringify(b)}`).toBe(false));
  });
}

function oneByOne(shape: readonly Placed[]): Placed[] {
  const placed: Placed[] = [];
  for (const star of shape) placed.push({ ...star, ...placeStar(placed, star.parentIds[0] ?? null) });
  return placed;
}

const tidied = (shape: readonly Placed[]): Placed[] => {
  const points = tidy(shape);
  expect(points.size).toBe(shape.length);
  return shape.map((star) => ({ ...star, ...points.get(star.id)! }));
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const star = (id: string, x: number, y: number, ...parentIds: string[]): Placed => ({ id, x, y, parentIds });

// Proper segment intersection (shared endpoints do not count).
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

const cases = Array.from({ length: 20 }, (_, i) => [i + 1, 30 - (i % 4) * 7] as const);

describe("layout constants and skySize", () => {
  it("exposes the star box and the base sky", () => {
    expect(STAR_BOX).toEqual({ width: 150, above: 18, below: 62 });
    expect(BASE_SKY).toEqual({ width: 960, height: 744 });
  });

  it("is at least the base sky and grows to hold every box with an 8 px margin", () => {
    expect(skySize([])).toEqual(BASE_SKY);
    expect(skySize([{ x: 300, y: 200 }])).toEqual(BASE_SKY);
    expect(skySize([{ x: 1600, y: 100 }, { x: 200, y: 1000 }])).toEqual({ width: 1683, height: 1070 });
  });
});

describe("placeStar", () => {
  it("puts the first star at the centre", () => {
    expect(distance(placeStar([], null), { x: 480, y: 372 })).toBeLessThanOrEqual(30);
  });

  it("keeps a new main star far from the others", () => {
    const first = star("a", 640, 380);
    expect(distance(placeStar([first], null), first)).toBeGreaterThan(300);
  });

  it("puts a sub-goal about 130 px from its parent", () => {
    const parent = star("p", 640, 380);
    const point = placeStar([parent], "p");
    expect(distance(point, parent)).toBeGreaterThanOrEqual(110);
    expect(distance(point, parent)).toBeLessThanOrEqual(160);
  });

  it("does not draw the new link through a title nor across another link", () => {
    const stars = [star("p", 500, 360), star("wall", 660, 360), star("top", 500, 140), star("far", 840, 500, "top")];
    const point = placeStar(stars, "p");
    const parent = stars[0]!;
    expect(crosses(parent, point, stars[2]!, stars[3]!)).toBe(false);
    const hits = stars.slice(1).filter((s) =>
      Array.from({ length: 101 }, (_, i) => i / 100).some((t) => {
        const x = parent.x + (point.x - parent.x) * t;
        const y = parent.y + (point.y - parent.y) * t;
        return Math.abs(x - s.x) < STAR_BOX.width / 2 && y > s.y - STAR_BOX.above && y < s.y + STAR_BOX.below;
      }));
    expect(hits).toEqual([]);
  });

  it("grows the sky when there is no room left", () => {
    const full: Placed[] = [];
    for (let y = 26; y + 62 <= 744; y += 90) {
      for (let x = 83; x + 75 <= 1280; x += 160) full.push(star(`f${x}-${y}`, x, y));
    }
    const point = placeStar(full, null);
    expectClean([...full, star("new", point.x, point.y)]);
    expect(skySize([...full, point]).height).toBeGreaterThan(744);
  });

  it.each(cases)("never overlaps when stars are added one by one (seed %i, %i stars)", (seed, size) => {
    expectClean(oneByOne(graph(seed, size)));
  });

  it("is deterministic", () => {
    expect(oneByOne(graph(42, 25))).toEqual(oneByOne(graph(42, 25)));
  });
});

describe("tidy", () => {
  it.each(cases)("fits the base sky without overlap (seed %i, %i stars)", { timeout: 30_000 }, (seed, size) => {
    const stars = tidied(graph(seed, size));
    expectClean(stars);
    expect(skySize(stars)).toEqual(BASE_SKY);
  });

  it("is deterministic and does not mutate its input", { timeout: 30_000 }, () => {
    const shape = graph(7, 22);
    const before = JSON.stringify(shape);
    expect([...tidy(shape)]).toEqual([...tidy(shape)]);
    expect(JSON.stringify(shape)).toBe(before);
  });

  it("untangles a small tree", () => {
    const tree = [
      star("r", 0, 0), star("a", 0, 0, "r"), star("b", 0, 0, "r"),
      star("a1", 0, 0, "a"), star("b1", 0, 0, "b"), star("a2", 0, 0, "a"), star("b2", 0, 0, "b"),
    ];
    const stars = tidied(tree);
    const at = new Map(stars.map((s) => [s.id, s]));
    const links = stars.flatMap((s) => s.parentIds.map((p) => [at.get(p)!, s] as const));
    const crossings = links.flatMap((l, i) => links.slice(i + 1).filter((m) => crosses(l[0], l[1], m[0], m[1])));
    expect(crossings).toHaveLength(0);
  });

  it("enlarges the sky beyond 30 stars and still keeps boxes apart", { timeout: 60_000 }, () => {
    const stars = tidied(graph(3, 75));
    expectClean(stars);
    const size = skySize(stars);
    expect(size.width * size.height).toBeGreaterThan(BASE_SKY.width * BASE_SKY.height);
  });

  it("handles an empty sky", () => {
    expect(tidy([]).size).toBe(0);
  });
});

it("preparing a layout little by little gives the same places", () => {
  const chain = (prefix: string) =>
    Array.from({ length: 9 }, (_, i) => ({ id: `${prefix}${i}`, x: 0, y: 0, parentIds: i > 0 ? [`${prefix}${i - 1}`] : [] }));
  let calls = 0;
  while (prepareTidy(chain("ahead"))) calls++;
  expect(calls).toBeGreaterThan(10);
  expect([...tidy(chain("ahead")).values()]).toEqual([...tidy(chain("at once")).values()]);
});

describe("girth", () => {
  const family = (size: number) => [star("p", 0, 0), ...Array.from({ length: size }, (_, i) => star(`c${i}`, 0, 0, "p"))];

  it("grows a little with each direct sub-goal, up to three times", () => {
    expect([0, 1, 5, 20, 50].map(girthOf)).toEqual([1, 1.1, 1.5, 3, 3]);
    expect(girthsOf([...family(5), star("grandchild", 0, 0, "c0")]).get("p")).toBe(1.5);
  });

  it("gets its room when the sky is tidied, title included", () => {
    const shape = [...family(25), star("alone", 0, 0)];
    const girths = girthsOf(shape);
    const stars = tidied(shape).map((placed) => ({ ...placed, girth: girths.get(placed.id)! }));
    expect(hasOverlap(stars)).toBe(false);
    expect(Math.min(...stars.map(({ y, girth }) => y - 18 * girth))).toBeGreaterThanOrEqual(0);
  });

  it("gets its room when a goal is added next to it", () => {
    const stars = [star("p", 480, 300), ...Array.from({ length: 20 }, (_, i) => star(`c${i}`, 80 + i * 200, 1500, "p"))];
    const point = placeStar(stars, "p");
    expect(hasOverlap([{ x: 480, y: 300, girth: 3 }, point])).toBe(false);
  });
});
