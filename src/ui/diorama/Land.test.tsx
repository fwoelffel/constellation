import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Goal, IsoDate, Sky } from "@/domain/goal";
import { foundOf, isByWater, type Kind } from "@/ui/found";
import { Land } from "./Land";
import { GROUNDS, isWooded, picturesOf, placeOf, shoreAt, SIZES, STAGE, STANDS, streamAt } from "./pictures";
import { crest, planSky, type Size } from "@/ui/layout";
import { LIGHTS, timeOf, type Light, type Reveal } from "@/ui/season";
import { spotOf } from "@/ui/valley";

const DESKTOP = { w: 1440, h: 860 };
const PHONE = { w: 390, h: 844 };
const star = (id: string, parentIds: readonly string[], patch: Partial<Goal> = {}): Goal => ({
  id,
  title: `Star ${id}`,
  due: null,
  done: true,
  parentIds: [...parentIds],
  ...patch,
});
/** Constellations of four stars, whose places on the ground are drawn from their ids. */
const skyOf = (seed: number, constellations = 1, patch: (i: number) => Partial<Goal> = () => ({})): Sky =>
  Array.from({ length: constellations * 4 }, (_, i) => star(`s${seed}-${i}`, i % 4 ? [`s${seed}-${i - (i % 4)}`] : [], patch(i)));
const SEEDS = Array.from({ length: 32 }, (_, i) => i);

const spot = (text: string) => {
  const [, x, y] = /translate\((-?[\d.]+)(?:px)?,? (-?[\d.]+)(?:px)?\)/.exec(text)!;
  return { x: Number(x), y: Number(y) };
};
const far = (text: string) => [...text.matchAll(/--tn-far:(-?[\d.]+)px/g)].map(([, value]) => Number(value));
const isWalk = (scene: string) => scene.includes("skewY");
const isSkating = (scene: string) => scene.includes("tn-fallen");

it("stands the things of the hill before its slope, at every size", () => {
  for (const size of [DESKTOP, PHONE, { w: 640, h: 900 }, { w: 768, h: 1024 }, { w: 1024, h: 600 }, { w: 1920, h: 1080 }, { w: 2560, h: 1300 }]) {
    const { spot, small } = spotOf(size);
    // The widest to the right is the boulder: 65 px.
    for (const aside of [-50, 0, 35, 65]) expect(crest(size, spot + aside * small) - crest(size, spot), `${aside} at ${size.w}`).toBeLessThan(14);
  }
});

describe("the valley", () => {
  /** What the valley shows on this day: what the stars bring, and the drawing of each scene with people. */
  function see(sky: Sky, day: IsoDate, size: Size = DESKTOP, whole = false, light: Light = "night", reveal: Reveal | null = null) {
    const plan = planSky(sky, size, whole);
    const html = renderToStaticMarkup(
      <Land plan={plan} sky={sky} delays={new Map()} tonight={null} today={day} look={{ time: timeOf(day), light }} reveal={reveal} hasTurned={false} />,
    );
    const things = html
      .split('<g class="tn-find"')
      .slice(1)
      .map((text) => ({ ...spot(text), k: Number(/scale\(([\d.]+)\)/.exec(text)![1]), isLit: text.startsWith(' data-lit="true"') }));
    const people = html.split("tn-people")[1]!.split("</svg>")[0]!;
    const scenes = people.split(/<g class="tn-come"[^>]*>/).slice(1);
    return { plan, html, things, scenes };
  }

  it("waits for the stars in the dark by night, and in pencil on a ground in full colours by day", () => {
    const sky = skyOf(1, 1, (i) => ({ done: i === 1 }));
    const [night, day] = (["night", "day"] as const).map((light) => see(sky, "2027-07-01", DESKTOP, false, light).html);
    expect([night!.includes("<mask"), night!.includes("tn-sketch")]).toEqual([true, false]);
    expect([day!.includes("<mask"), day!.includes("tn-sketch")]).toEqual([false, true]);
  });

  describe.each(["2027-01-18", "2027-04-06", "2027-07-03", "2027-10-10"])("the levels of the valley on %s", (day) => {
    // a few skies: each one is drawn several times
    const FEW = SEEDS.slice(0, 8);
    const dark = (seed: number) => skyOf(seed, 2, () => ({ done: false }));
    const at = (sky: ReturnType<typeof skyOf>, reveal: Reveal | null) => see(sky, day, DESKTOP, false, "night", reveal);

    it("wait for the stars, unless another is chosen", () => {
      for (const { html, scenes } of FEW.map((seed) => at(dark(seed), null)))
        expect([html.includes("<mask"), html.includes("data-shown"), scenes.length]).toEqual([true, false, 0]);
    });

    it("show the ground in full colour, with nobody", () => {
      for (const { html, things, scenes } of FEW.map((seed) => at(dark(seed), "colours")))
        expect([html.includes("<mask"), html.includes("data-shown"), scenes.length, things.some((one) => one.isLit)]).toEqual([false, true, 0, false]);
    });

    it("light everything and bring people when full of life", () => {
      const all = FEW.map((seed) => at(dark(seed), "life"));
      for (const { html, things } of all) expect([html.includes("<mask"), things.every((one) => one.isLit)]).toEqual([false, true]);
      expect(all.flatMap(({ scenes }) => scenes).length).toBeGreaterThan(0);
    });

    it("give in colours the people that the lit stars bring, no more and no less", () => {
      for (const seed of FEW) {
        const some = skyOf(seed, 2, (i) => ({ done: i % 4 === seed % 4 }));
        expect(at(some, "colours").scenes, `sky ${seed}`).toEqual(at(some, null).scenes);
      }
    });

    it("have nobody move when a star lights up in a valley full of life", () => {
      for (const seed of FEW) {
        const lit = skyOf(seed, 2, (i) => ({ done: i === 1, markedOn: day }));
        expect(at(lit, "life").scenes, `sky ${seed}`).toEqual(at(dark(seed), "life").scenes);
      }
    });
  });

  describe("people of the valley", () => {
    it("find room on a phone too", () => {
      const walks = SEEDS.flatMap((seed) => see(skyOf(seed), "2027-10-10", PHONE).scenes.filter(isWalk));
      expect(walks.length).toBeGreaterThan(4);
    });

    it.each([false, true])("stay in the light of a star (whole sky: %s)", (whole) => {
      for (const seed of SEEDS) {
        const { things, scenes } = see(skyOf(seed, 2, (i) => ({ done: i % 4 === seed % 4 })), "2027-10-10", DESKTOP, whole);
        for (const walk of scenes.filter(isWalk)) {
          const [{ x, y }, [long = 0]] = [spot(walk), far(walk)];
          const isLit = (at: number) =>
            things.some((one) => one.isLit && Math.hypot((at - one.x) / (230 * one.k), (y - one.y) / (120 * one.k)) < 1);
          expect([x - long, x, x + long].map(isLit), `sky ${seed}`).toEqual([true, true, true]);
        }
      }
    });

    it("skate beside a jetty, never through it", () => {
      let count = 0;
      for (const seed of SEEDS) {
        const sky = skyOf(seed);
        const { html, things, scenes } = see(sky, "2027-01-18");
        // Without walkers, only the jetties are drawn behind the people.
        const jetties = things.slice(0, html.split("tn-people")[0]!.split('<g class="tn-find"').length - 1);
        expect(jetties.length, `sky ${seed}`).toBe(sky.map(foundOf).filter((what) => what.includes("jetty")).length);
        for (const rink of scenes.filter(isSkating)) {
          const [{ x, y }, [rx = 0, ry = 0]] = [spot(rink), far(rink)];
          // The deck, from its foot to its end, 50 units further.
          for (const jetty of jetties)
            for (let at = 0; at <= 50; at += 5)
              for (const side of [-20, 16]) {
                const [dx, dy] = [jetty.x + side * jetty.k - x, jetty.y - at * jetty.k - y];
                expect(Math.hypot(dx / rx, dy / ry), `sky ${seed}`).toBeGreaterThan(1);
              }
          if (jetties.length > 0) count++;
        }
      }
      expect(count).toBeGreaterThan(1);
    });

    it("are above the hill in a low window", () => {
      const size = { w: 960, h: 520 };
      for (const day of ["2027-01-18", "2027-07-03", "2027-07-01"])
        for (const seed of SEEDS) {
          const { plan, scenes } = see(skyOf(seed), day, size);
          for (const scene of scenes) {
            const { x, y } = spot(scene);
            expect(y, `sky ${seed} on ${day}`).toBeLessThan(crest(size, x - plan.stops[0]!.centre + size.w / 2, false));
          }
        }
    });

    it("do not walk nor skate through those of another constellation", () => {
      for (const [day, isOne] of [["2027-10-10", isWalk], ["2027-01-18", isSkating]] as const)
        for (const seed of SEEDS) {
          const ways = see(skyOf(seed, 4), day, DESKTOP, true)
            .scenes.filter(isOne)
            .map((scene) => ({ ...spot(scene), long: far(scene)[0]! }));
          for (const [i, a] of ways.entries())
            for (const b of ways.slice(i + 1))
              if (Math.abs(a.y - b.y) < 6) expect(Math.abs(a.x - b.x), `sky ${seed} on ${day}`).toBeGreaterThan(a.long + b.long);
        }
    });

    it("stay where they are when a star lights up", () => {
      for (const day of ["2027-01-18", "2027-04-06", "2027-07-01", "2027-10-10"])
        for (const seed of SEEDS) {
          const lights = (patch: Partial<Goal>) => skyOf(seed, 2, (i) => (i % 4 === 3 ? patch : { done: i % 4 !== 2 }));
          const before = see(lights({ done: false }), day).scenes;
          const after = see(lights({ done: true, markedOn: day }), day).scenes;
          for (const scene of before) expect(after.includes(scene), `sky ${seed} on ${day}`).toBe(true);
        }
    }, 60_000); // the whole valley, drawn many times: slow on the CI
  });
});

it.each([["2027-01-18", DESKTOP], ["2027-07-03", DESKTOP], ["2027-01-18", PHONE], ["2027-07-03", PHONE]] as const)(
  "the people on the lake are on the water of its pictures, before no tree (%s, %o)",
  (day, size) => {
    let count = 0;
    for (const seed of SEEDS) {
      const sky = skyOf(seed);
      const plan = planSky(sky, size, false);
      const html = renderToStaticMarkup(
        <Land plan={plan} sky={sky} delays={new Map()} tonight={null} today={day} look={{ time: timeOf(day), light: "day" }} reveal={null} hasTurned={false} />,
      );
      const s = size === PHONE ? 1 : (size.h - plan.horizon) / STAGE.deep;
      const lefts = (name: string) => [...html.matchAll(new RegExp(`/${name}-[^"]*" x="(-?\\d+)"`, "g"))].map(([, x]) => Number(x));
      const [meadows, glens] = [lefts("meadow"), lefts("glen")];
      expect(meadows.length).toBeGreaterThan(0);
      const isTree = (x: number) => {
        const glen = glens.find((left) => x > left + 80 * s && x < left + 680 * s);
        return glen === undefined ? isWooded("meadow", (x - meadows[0]!) / s) : isWooded("glen", (x - glen) / s + GROUNDS.glen.x);
      };
      const people = html.split("tn-people")[1]!.split("</svg>")[0]!;
      for (const scene of people.split(/<g class="tn-come"[^>]*>/).slice(1)) {
        if (!/tn-fallen|tn-row|tn-stroke/.test(scene)) continue;
        const { x, y } = spot(scene);
        const [rx = 0, second = 0] = far(scene);
        const ry = isSkating(scene) ? second : 0;
        expect(y - ry, `sky ${seed}`).toBeGreaterThan(plan.horizon + (STAGE.lake - STAGE.horizon) * s);
        for (let at = -1; at <= 1; at += 0.05) expect(isTree(x + at * rx), `sky ${seed}`).toBe(false);
        count++;
      }
    }
    expect(count, "how many were seen").toBeGreaterThan(2);
  },
);

/** What is wrong with the places of what the stars bring, as it is drawn: read from the page, for the test to know nothing of how they were chosen. */
function faultsOf(sky: Sky, size: Size, whole: boolean, day: IsoDate) {
  const plan = planSky(sky, size, whole);
  const html = renderToStaticMarkup(
    <Land plan={plan} sky={sky} delays={new Map()} tonight={null} today={day} look={{ time: timeOf(day), light: "day" }} reveal="life" hasTurned={false} />,
  );
  const pictures = (name: string) =>
    [...html.matchAll(new RegExp(`/${name}-[^"]*" x="(-?[\\d.]+)" y="(-?[\\d.]+)" width="[\\d.]+" height="([\\d.]+)"`, "g"))].map(([, x, y, h]) => ({ x: Number(x), y: Number(y), h: Number(h) }));
  const [meadows, glens, brooks] = [pictures("meadow"), pictures("glen"), pictures("brook")];
  const s = meadows[0]!.h / GROUNDS.meadow.h;
  const stage = (y: number) => GROUNDS.meadow.y + (y - meadows[0]!.y) / s;
  const page = (v: number) => meadows[0]!.y + (v - GROUNDS.meadow.y) * s;
  // The meadow is cut in parts, which change under the middle of a glen.
  const parts = [...html.matchAll(/<svg x="(-?[\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*viewBox[^>]*>.*?\/meadow-[^"]*" x="(-?[\d.]+)"/g)].map(([, x, w, left]) => ({ from: Number(x), to: Number(x) + Number(w), left: Number(left) }));
  const shore = (x: number) => page(shoreAt((x - (parts.findLast(({ from }) => x >= from) ?? parts[0]!).left) / s));
  const streams = [...glens.map(({ x }) => ({ ground: "glen" as const, left: x - GROUNDS.glen.x * s })), ...brooks.map(({ x }) => ({ ground: "brook" as const, left: x - GROUNDS.brook.x * s }))];
  const waterAt = (y: number) =>
    streams.flatMap(({ ground, left }) => {
      const water = streamAt(ground, stage(y));
      return water ? [{ from: left + (water.at - water.half) * s, to: left + (water.at + water.half) * s }] : [];
    });
  const trees = [
    ...glens.flatMap(({ x }) => STANDS.glen.map((one) => ({ one, left: x - GROUNDS.glen.x * s }))),
    ...parts.flatMap(({ from, to, left }) =>
      Array.from({ length: Math.ceil((to - left) / (GROUNDS.meadow.w * s)) }, (_, i) => left + i * GROUNDS.meadow.w * s).flatMap((start) =>
        STANDS.meadow.map((one) => ({ one, left: start })).filter(({ one: [u] }) => {
          const x = start + u * s;
          return x >= from && x < to && !glens.some((glen) => x > glen.x + 105 * s && x < glen.x + 660 * s);
        }),
      ),
    ),
  ].map(({ one: [u, v, half, high], left }) => ({ from: left + (u - 0.8 * half) * s, to: left + (u + 0.8 * half) * s, y: page(v), high: high * s }));
  const kinds = new Map(Object.keys(SIZES).map((kind) => [placeOf("waiting-day", kind)!.box.slice(0, 4).join(" "), kind as Kind]));
  const things = html
    .split('<g class="tn-find"')
    .slice(1)
    .map((text) => {
      const kind = kinds.get(/viewBox="([^"]+)"/.exec(text)![1]!)!;
      const { x, y } = spot(text);
      const k = Number(/scale\(([\d.]+)\)/.exec(text)![1]);
      const [left, right, up, down] = SIZES[kind];
      return { kind, x, y, k, left: x - left * k, right: x + right * k, top: y - up * k, bottom: y + down * k };
    });
  const { spot: bench, small } = spotOf(size);
  const faults: string[] = [];
  const near = 1; // px: what is written on the page is rounded
  for (const [i, one] of things.entries()) {
    const say = (what: string) => faults.push(`${one.kind} at ${Math.round(one.x)},${Math.round(one.y)} ${what}`);
    const ends = [one.left, one.x, one.right];
    for (const other of things.slice(i + 1))
      if (one.right > other.left + near && one.left < other.right - near && one.bottom > other.top + near && one.top < other.bottom - near) say(`goes through ${other.kind}`);
    const water = [one.top, one.y, one.bottom].flatMap(waterAt).filter(({ from, to }) => one.right > from + near && one.left < to - near);
    if (one.kind === "bridge") {
      const [river] = waterAt(one.y).filter(({ from, to }) => Math.abs((from + to) / 2 - one.x) < 2);
      if (!river) say("has no water under it");
      else if (one.left > river.from || one.right < river.to) say("stops over the water");
    } else if (water.length > 0) say("is in a stream");
    if (isByWater(one.kind) && one.kind !== "willow") {
      if (Math.abs(one.y - shore(one.x)) > 14 * one.k + 4) say("is not on the shore");
    } else if (ends.some((x) => one.top < shore(x) - near)) say("is in the lake");
    if (trees.some(({ from, to, y, high }) => one.right > from + near && one.left < to - near && one.top < y - 0.05 * high - near && one.bottom > y - 0.85 * high + near)) say("is in a tree or a fence");
    // Facing its constellation: where it is on the hill of any other does not count.
    const isUp = plan.stops.some(({ centre, w, hill }) => {
      const x = whole ? one.x : one.x - centre + size.w / 2;
      const isBehindBench = (whole || hill % 4 === 0) && x > bench - 125 * small && x < bench + 80 * small;
      return (x > 0 && x < size.w && one.y < crest(size, x) - (isBehindBench ? 70 * small : 0)) || (!whole && w > size.w);
    });
    if (!isUp) say("is out of sight");
  }
  // Those who are on the ground: what moves along a way is looked at from one end of it to the other.
  for (const scene of html.split("tn-people")[1]!.split("</svg>")[0]!.split(/<g class="tn-come"[^>]*>/).slice(1)) {
    if (/tn-fallen|tn-row|tn-stroke|tn-leap/.test(scene)) continue; // on the lake
    const [{ x, y }, [long = 0]] = [spot(scene), isWalk(scene) ? far(scene) : []];
    const slope = Math.tan((Number(/skewY\((-?[\d.]+)/.exec(scene)?.[1] ?? 0) * Math.PI) / 180);
    const other = things.find((one) => !isWalk(scene) && one.kind !== "bridge" && x > one.left && x < one.right && y > one.top && y < one.bottom);
    if (other) faults.push(`people at ${Math.round(x)},${Math.round(y)} are in the ${other.kind}`);
    for (let at = -1; at <= 1; at += 0.1) {
      const [u, v] = [x + at * long, y + at * long * slope];
      const isWet = waterAt(v).some(({ from, to }) => u > from && u < to);
      if (isWet || trees.some(({ from, to, y: foot, high }) => u > from && u < to && v < foot - 0.05 * high - near && v > foot - 0.85 * high + near)) {
        faults.push(`people at ${Math.round(u)},${Math.round(v)} are in ${isWet ? "a stream" : "a tree or a fence"}`);
        break;
      }
    }
  }
  for (const mirror of html.split('class="tn-mirror"').slice(1)) {
    const x = Number(/translateX\((-?[\d.]+)px/.exec(mirror)![1]);
    if ([...mirror.split("</g>")[0]!.matchAll(/cy="([\d.]+)"/g)].some(([, y]) => Number(y) > shore(x))) faults.push(`a reflection at ${Math.round(x)} is on the ground`);
  }
  return { faults, things };
}
describe("what the stars bring goes through nothing", () => {
  const sizes = { "a phone": { w: 393, h: 659 }, "a tall phone": { w: 393, h: 793 }, "a tablet": { w: 768, h: 1024 }, "a computer": DESKTOP };
  it.each(Object.keys(sizes).flatMap((name) => [true, false].map((whole) => [name, whole] as const)))("on %s (whole sky: %s)", (name, whole) => {
    const all: string[] = [];
    let count = 0;
    for (const many of name === "a tablet" ? [1, 4, 8, 13, 20] : [1, 4, 8, 13, 20, 30]) // held upright, a tablet has little ground above its hill
      for (const seed of SEEDS.slice(0, 12)) {
        const sky = Array.from({ length: many }, (_, i) => star(`${many}-${seed}-${i}`, i % 5 ? [`${many}-${seed}-${i - (i % 5)}`] : []));
        const day = (["2027-01-18", "2027-04-20", "2027-07-03", "2027-10-10"] as const)[seed % 4]!;
        const { faults, things } = faultsOf(sky, sizes[name as keyof typeof sizes], whole, day);
        count += things.length;
        all.push(...faults.map((fault) => `${many} stars, ${seed}: ${fault}`));
      }
    expect(count).toBeGreaterThan(500);
    expect(all).toEqual([]);
  });
});

it("waits for every picture that is drawn before it changes the season or the light", () => {
  for (const light of LIGHTS)
    for (const time of [0, 1, 2, 3, 3.4])
      for (const size of [DESKTOP, PHONE])
        for (const whole of [false, true]) {
          const look = { time, light };
          const sky = skyOf(1, 3, (i) => ({ done: i % 2 === 0 }));
          const html = renderToStaticMarkup(
            <Land plan={planSky(sky, size, whole)} sky={sky} delays={new Map()} tonight={null} today="2027-07-01" look={look} reveal={null} hasTurned={false} />,
          );
          const { ground, rest } = picturesOf(look, size === PHONE);
          const drawn = new Set([...html.matchAll(/<image href="([^"]+)"/g)].map(([, url]) => url!));
          expect(drawn.size).toBeGreaterThan(3);
          expect([...drawn].filter((url) => ![...ground, ...rest].includes(url))).toEqual([]);
        }
});
