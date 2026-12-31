// The valley under the sky, like a small painted model. All of it is always there: bare by night, where each lit star shows the part under it, and in pencil by day, where each gives its colours to what it brings.
import { memo, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Goal, GoalId, IsoDate, Sky } from "@/domain/goal";
import { chance, seedOf } from "./chance";
import { crest, hasRoom, isPhone, ridge, type Plan, type Size, type Spot } from "./layout";
import { t } from "./language";
import { companyOf, type Company } from "./company";
import { crown, crownShades, SHADES, shadesOf, skin, type Skin } from "./facets";
import { FALLING, hasWindow, Life } from "./Life";
import { isByWater, LAMPS, Motif, POOLS, type Kind } from "./motifs";
import { airIn, bareGround, bareThing, bright, groundTone, hillIn, mix, PAPER, paintsIn, PENCIL, shaded, thingTone, type Look, type Tone } from "./palette";
import { Bathers, Campfire, Jumper, Kite, Picnic, Rower, Skaters, Sledge, Snowman, Walkers, type Patch, type Rink, type Run, type Walk } from "./People";
import { Cat, Firefly, Geese, Mist, Swallows } from "./Nature";
import { isStill, Turning } from "./Scene";
import { comesOn, ownSeason, shareOf, type Reveal, type Season } from "./season";

const LOT = 2933; // the draw that repeats itself least in the demo; changing it changes every valley
/** What a star shows on the ground: drawn from its own id, so that no other star ever changes it, nor a reload. */
const kindOf = ({ id, parentIds }: Goal): Kind => {
  const pool = POOLS[parentIds.length === 0 ? "main" : "sub"];
  return pool[Math.floor(chance(seedOf(id) + LOT) * pool.length)]!;
};
export const foundOf = (goal: Goal): string => t(`found.${kindOf(goal)}`);

/** For the paths: a tenth of a pixel is enough, and thousands of points stay light. */
const n = (value: number) => value.toFixed(1);
/** The points of a skyline from one side to the other, to put after the M of a path. */
const line = (width: number, height: (x: number) => number, step = 12) => {
  const points: string[] = [];
  for (let x = -step; x <= width + step; x += step) points.push(`${n(x)} ${n(height(x))}`);
  return points.join("L");
};

/** What lies in the grass: the flowers of spring, the leaves of autumn. */
const FLECKS: readonly { season: Season; colors: readonly string[] }[] = [
  { season: "spring", colors: [...FALLING.spring, "#f4dc7e"] },
  { season: "autumn", colors: FALLING.autumn },
];

/** What people like to have a picnic by, the best first. */
const PICNIC: readonly Kind[] = ["orchard", "flowers", "oak"];
/** Where the bench and the telescope are on the hill, or what stands there instead, and their scale. */
const spotOf = (size: Size) =>
  isPhone(size) ? { spot: 0.84 * size.w, small: 0.5 } : { spot: 0.655 * size.w, small: Math.min(1, size.h / 815) };
/** All of the ground, instead of the stars that light it. */
const ALL = "all";
/** How long the light of a star takes to spread on the ground, in ms. */
const DAWN = 2800;
/** How wide a mask is, in px: Safari paints all of it, even out of view. A round number, for no seam to show between two when zoomed. */
const STRIP = 400;
/** What the light of a star shows of the ground around what it brings there: an ellipse, a little above its foot. */
const POOL = { rx: 230, ry: 120, up: 4 };
/** A smooth way through the points. */
function curve(points: readonly Spot[]) {
  const way: Spot[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    for (let t = 0; t < 1; t += 0.05) {
      const at = (p: number, q: number, r: number, s: number) =>
        0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3);
      way.push({ x: at(a.x, b.x, c.x, d.x), y: at(a.y, b.y, c.y, d.y) });
    }
  }
  return way;
}
/** A way through the points, as wide as its distance allows and flattened by it. */
function ribbon(points: readonly Spot[], width: (y: number) => number, isFromLake = false) {
  const way = curve(points);
  const side = (sign: number) =>
    way.map(({ x, y }, i) => {
      const [before, after] = [way[Math.max(0, i - 1)]!, way[Math.min(way.length - 1, i + 1)]!];
      const [dx, dy] = [after.x - before.x, after.y - before.y];
      const long = Math.hypot(dx, dy) || 1;
      const w = width(y) * sign * (isFromLake ? Math.min(1, 0.25 + i / 26) : 1);
      return `${n(x - (dy / long) * w)} ${n(y + (dx / long) * w * 0.36)}`;
    });
  return way.length > 0 ? `M${side(1).join("L")}L${side(-1).toReversed().join("L")}z` : "";
}

/** What a star shows on the ground. `k`: its scale; `depth`: from 0 on the far side of the lake to 1 at your feet. */
type Thing = { key: string; stop: number; goal: Goal; kind: Kind; x: number; y: number; k: number; depth: number };

/** The part of the valley that people take, for two scenes not to meet. */
type Box = Readonly<{ left: number; right: number; top: number; bottom: number }>;
/** Where people can be, near what a star shows. */
type Place<T> = Readonly<{ at: T; box: Box; host: string }>;

type LandProps = {
  plan: Plan;
  sky: Sky;
  delays: ReadonlyMap<GoalId, number>;
  tonight: ReadonlyMap<GoalId, number> | null;
  today: IsoDate;
  look: Look;
  /** What is there without waiting for the stars; null: what they show only. */
  reveal: Reveal | null;
  /** It comes after another season or light: what this evening has already shown again is not played once more. */
  hasTurned: boolean;
};
export const Land = memo(function Land({ plan, sky, delays, tonight, today, look, reveal, hasTurned }: LandProps) {
  /** What has already come back on the ground: another level of the valley does not play it once more either. */
  const [played, setPlayed] = useState({ reveal, tonight: hasTurned ? tonight : null, delays: null as typeof delays | null });
  if (played.reveal !== reveal) setPlayed({ reveal, tonight, delays });
  const [back, setBack] = useState(played.tonight); // the evening whose light is on the ground again
  useEffect(() => {
    if (!tonight) return;
    const first = setTimeout(() => setBack(tonight), Math.min(...tonight.values()));
    return () => clearTimeout(first);
  }, [tonight]);
  const { time, light } = look;
  const isDay = light === "day";
  const isLively = reveal === "life";
  /** Whether what this star brings lives: its lamp, its reflection, its people. */
  const isOn = (goal: Goal) => goal.done || isLively;
  const paints = paintsIn(time);
  const on = groundTone(light);
  const air = airIn(light);
  const { size, width, horizon, scale: k, whole } = plan;
  const { w: W, h: H } = size;
  const phone = isPhone(size);
  const id = `${whole ? "tn-whole" : "tn-near"}-${light}-${time}`; // two of them are there at once while one fades
  const depth = H - horizon;
  const lake = phone ? 34 : Math.min(66, depth * 0.17);
  const shore = (x: number) =>
    horizon + lake * (0.92 + 0.3 * Math.sin(x / (260 * k) + 1.2) + 0.16 * Math.sin(x / (97 * k)) + 0.05 * Math.sin(x / (31 * k)));
  /** The ground between the lake (`t` = 0) and the bottom of the screen (1), in soft waves. */
  const fold = (t: number, x: number) =>
    shore(x) * (1 - t) + H * t + t * depth * (0.09 * Math.sin(x / (330 * k) + t * 9) + 0.05 * Math.sin(x / (118 * k) + t * 21));
  /** The nearer, the lower on the screen and the larger. */
  const sizeAt = (y: number) => k * (0.56 + 1.3 * Math.max(0, (y - horizon) / depth));

  /** Where the view is centred when you face this constellation. */
  const homeOf = (stop: number) => (whole ? W / 2 : plan.stops[stop]!.centre);
  /** What can still be seen above the hill, once this part is in front of you. */
  const floor = (x: number, stop: number) => Math.min(H - 14, crest(size, x - homeOf(stop) + W / 2, whole) - 8);

  // What a star shows is right under it, or next to it when another one already stands there; near or far, so that the valley has depth.
  const things: Thing[] = plan.stops.flatMap(({ goals, x0, w, root }, stop) => {
    // Face to face with a constellation, the home of its main star stands in the open, large; a shared star shows its part here too.
    const hasView =
      goals.length > 1 || plan.stops.every((other, i) => i === stop || Math.abs(other.centre - x0 - w / 2) >= W / 2);
    const isOpen = !whole && !phone && w <= W * 1.3 && hasView;
    const guests = plan.guests.filter((g) => g.stop === stop).map(({ key, goal, x }) => ({ key, goal, x }));
    const all = [...goals.map((goal) => ({ key: goal.id, goal, x: plan.xs.get(goal.id)! })), ...guests].toSorted(
      (a, b) => a.x - b.x,
    );
    const row = all.filter(({ goal }) => !isOpen || goal !== root);
    if (isOpen)
      for (const [i, one] of row.entries())
        one.x = one.x * 0.4 + 0.6 * (x0 + w * (row.length === 1 ? 0.3 : 0.05 + (0.9 * i) / (row.length - 1)));
    const room = Math.min(158 * k, (w * 0.95) / row.length);
    for (let round = 0; round < 60; round++) {
      for (const [i, b] of row.entries()) {
        const a = row[i - 1];
        const lack = a ? room - (b.x - a.x) : 0;
        if (a && lack > 0) {
          a.x -= lack / 2;
          b.x += lack / 2;
        }
      }
      for (const one of row) one.x = Math.min(Math.max(one.x, x0 + room / 2), x0 + w - room / 2);
    }
    if (isOpen) row.push({ key: root.id, goal: root, x: x0 + w / 2 + W * 0.335 });
    return row.map(({ key, goal, x }, i) => {
      const isHome = isOpen && goal === root;
      const kind = kindOf(goal);
      const top = shore(x);
      const far = isHome
        ? 0.58
        : isByWater(kind)
          ? kind === "willow"
            ? 0.06
            : 0
          : isOpen && x > x0 + w / 2 + W * 0.14
            ? 0.14 + 0.1 * (i % 2)
            : 0.2 + 0.62 * ((i * 0.618 + stop * 0.37) % 1); // the golden ratio keeps neighbours at different depths
      const low = floor(x, stop);
      // On a narrow strip of land, things stand on it rather than behind the hill.
      const y = isByWater(kind) ? top + 5 * k + far * depth : top + Math.max(12 * k, Math.min((low - top) * far, depth * 0.62));
      return {
        key,
        stop,
        goal,
        kind,
        x,
        y,
        k: sizeAt(y) * (whole ? Math.max(0.64, Math.min(1, room / (78 * k))) : 1.14),
        depth: (y - horizon) / depth,
      };
    });
  });
  // One path, from house to house and over the bridges.
  const halts = things
    .filter(({ kind }) => LAMPS[kind] || kind === "bridge")
    .toSorted((a, b) => a.x - b.x)
    .map(({ x, y, k: s, kind }) => ({ x: x + (kind === "bridge" ? 0 : -6 * s), y: y + (kind === "bridge" ? -2 : 7) * s }));
  const road: Spot[] =
    halts.length === 0
      ? []
      : [
          { x: -80, y: fold(0.3, 0) },
          ...halts.flatMap((halt, i) => {
            const next = halts[i + 1];
            if (!next) return [halt];
            const x = (halt.x + next.x) / 2;
            return [
              halt,
              {
                x,
                y: Math.max(
                  shore(x) + 9 * k,
                  (halt.y + next.y) / 2 + (i % 2 ? -1 : 1) * Math.min(26 * k, Math.abs(next.x - halt.x) * 0.08),
                ),
              },
            ];
          }),
          { x: width + 80, y: fold(0.36, width) },
        ];
  const path = road.length > 0 ? ribbon(road, (y) => 7.5 * sizeAt(y)) : "";
  const track = curve(road);
  const isOnRoad = ({ x, y }: Spot) => {
    const i = track.findIndex((one) => one.x > x);
    const [a, b] = [track[i - 1], track[i]];
    return !!a && !!b && Math.abs(a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) - y) < 11 * sizeAt(y);
  };
  // In full winter, the lake is frozen.
  const isFrozen = shareOf(time, "winter") === 1;
  const isIn = (season: Season) => shareOf(time, season) > 0.5;
  /** Where this part of the valley is on the screen, once you face its constellation. */
  const seenAt = (x: number, stop: number) => x - homeOf(stop) + W / 2;
  const isSeen = (x: number, stop: number) => seenAt(x, stop) > 16 && seenAt(x, stop) < W - 16;
  /** What stands on the hill, a bench and a telescope for the first, hides what is there. */
  const { spot, small } = spotOf(size);
  const isBehindBench = (seen: number) => seen > spot - 125 * small && seen < spot + 80 * small;
  const isAboveHill = ({ x, y }: Spot, stop: number, more = 4) => y < floor(x, stop) - more;
  /** The scale of what stands at this height, next to this thing. */
  const near = (thing: Thing, y: number) => (thing.k * sizeAt(y)) / sizeAt(thing.y);
  /** Those of these kinds, in this order. */
  const among = (lit: readonly Thing[], kinds: readonly Kind[]) => kinds.flatMap((kind) => lit.filter((thing) => thing.kind === kind));
  const nextTo = (hosts: readonly Thing[]) =>
    things.filter((one) => hosts.some((host) => Math.abs(host.x - one.x) < 520 * k));
  /** The stars whose light is looked at, and the places already taken. */
  let lights: readonly Thing[] = [];
  const taken: Box[] = [];
  const isLit = ({ x, y }: Spot) =>
    lights.length === things.length ||
    lights.some((one) => Math.hypot((x - one.x) / (POOL.rx * one.k), (y - one.y + POOL.up * one.k) / (POOL.ry * one.k)) < 0.9);
  const isFree = (box: Box) =>
    taken.every((one) => box.left > one.right || box.right < one.left || box.top > one.bottom || box.bottom < one.top);
  const decks = things.filter(({ kind }) => kind === "jetty");
  /** A part of the lake beside one of these, off the banks and the jetties, `reach` as wide on each side, for something `half` as long. */
  const rinkOf = (hosts: readonly Thing[], reach = 150, half = 6): Place<Rink> | null => {
    const top = horizon + 9;
    for (const part of [1, 0.7, 0.5])
      for (const thing of hosts)
        for (const off of [0.75, -0.75, 0, 1.25, -1.25, 1.5, -1.5]) {
          const rx = Math.min(reach * k, W * 0.2) * part;
          const x = thing.x + off * rx;
          const deep = Math.min(...Array.from({ length: 13 }, (_, i) => shore(x + (i / 6 - 1) * rx))) - top;
          const [y, ry] = [top + deep * 0.55, deep * 0.32];
          const s = near(thing, y);
          const box = { left: x - rx - half * s, right: x + rx + half * s, top: y - ry - 17 * s, bottom: y + ry };
          const isOnDeck = decks.some((deck) => {
            const dx = Math.max(deck.x - 24 * deck.k - x, 0, x - deck.x - 18 * deck.k);
            const dy = Math.max(deck.y - 50 * deck.k - y, 0, y - deck.y);
            return Math.hypot(dx / (rx + half * s), dy / ry) < 1;
          });
          if (deep < 16 || isOnDeck || !isFree(box) || !isSeen(x - rx, thing.stop) || !isSeen(x + rx, thing.stop)) continue;
          if ([-1, 0, 1].every((at) => isAboveHill({ x: x + at * rx, y: y + ry }, thing.stop))) return { at: { x, y, rx, ry, k: s }, box, host: thing.key };
        }
    return null;
  };
  /** Whether this is on the ground, in the light, in the view and above the hill. */
  const isOpen = (at: Spot, stop: number) =>
    isSeen(at.x, stop) && at.y > shore(at.x) + 6 * k && isAboveHill(at, stop, isBehindBench(seenAt(at.x, stop)) ? 85 * small : 4) && isLit(at);
  /** Whether somebody can stay there, with nothing in the way nor in front. */
  const isClear = (at: Spot, stop: number, around: readonly Thing[]) =>
    isOpen(at, stop) &&
    around.every(
      (one) =>
        Math.abs(one.x - at.x) > 70 * one.k ||
        (one.kind !== "bridge" && (at.y < one.y - 72 * one.k || at.y > one.y + 28 * one.k)), // a stream goes on under a bridge
    );
  /** A straight way along the lake near one of these, the longest that crosses no stream and goes through nothing. */
  const walkOf = (hosts: readonly Thing[]): Place<Walk> | null => {
    const around = nextTo(hosts);
    for (const reach of [180, 140, 100, 70])
      for (const host of hosts)
        for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5])
          for (const down of [16, 24, 34]) {
            const far = Math.min(reach * k, W * 0.24);
            const x = host.x + off * far;
            const [a, b] = [shore(x - far) + down * k, shore(x + far) + down * k];
            const y = (a + b) / 2;
            const level = (at: number) => y + ((b - a) / 2) * at;
            const s = near(host, y);
            const box = { left: x - far * 1.16, right: x + far * 1.16, top: Math.min(a, b) - 17 * s, bottom: Math.max(a, b) };
            const isWay = Array.from({ length: 19 }, (_, i) => (i / 9 - 1) * 1.16).every((at) => {
              const spot = { x: x + at * far, y: level(at) };
              return (
                isOpen(spot, host.stop) &&
                around.every(
                  (one) =>
                    Math.abs(one.x - spot.x) > 50 * one.k ||
                    (one.kind !== "bridge" && Math.abs(one.y - spot.y) > 5 * one.k),
                )
              );
            });
            if (isWay && isFree(box)) return { at: { x, y, far, tilt: (Math.atan2(b - a, 2 * far) * 180) / Math.PI, k: s }, box, host: host.key };
          }
    return null;
  };
  /** Room for a few people near one of these, who need this much on the left and on the right. */
  const patchOf = (hosts: readonly Thing[], left: number, right: number): Place<Patch> | null => {
    const around = nextTo(hosts);
    for (const host of hosts)
      for (const down of [8, 20, 34, -6, -22, -38])
        for (const off of [-90, 90, -120, 120, -155, 155, -40, 40, 0]) {
          const [x, y] = [host.x + off * host.k, host.y + down * host.k];
          const s = near(host, y);
          const box = { left: x - left * s, right: x + right * s, top: y - 17 * s, bottom: y + 3 * s };
          const all = [-left, -left / 2, 0, right].map((dx) => ({ x: x + dx * s, y }));
          if (isFree(box) && all.every((at) => isClear(at, host.stop, around) && !isOnRoad(at))) return { at: { x, y, k: s }, box, host: host.key };
        }
    return null;
  };
  /** A slope near a lit home or lit firs, the longest where nothing stands in the way nor in front. */
  const runOf = (lit: readonly Thing[]): Place<Run> | null => {
    const hosts = lit.filter(({ kind }) => LAMPS[kind] || kind === "firs");
    const around = nextTo(hosts);
    for (const long of [150, 120, 90])
      for (const thing of hosts)
        for (const up of [0.3, 0.2, 0.4, 0.1])
          for (const off of [-60, 60, -100, 100, -140, 140, -190, 190])
            for (const side of [-1, 1]) {
              const x = thing.x + off * thing.k;
              const y = shore(x) + 14 * k + (thing.y - shore(x)) * up;
              const s = near(thing, y);
              const [from, to] = [{ x, y }, { x: x + side * long * s, y: y + 0.31 * long * s }];
              const box = { left: Math.min(x, to.x), right: Math.max(x, to.x), top: y - 17 * s, bottom: to.y };
              const way = Array.from({ length: 13 }, (_, i) => i / 12);
              if (isFree(box) && way.every((t) => isClear({ x: x + (to.x - x) * t, y: y + (to.y - y) * t }, thing.stop, around)))
                return { at: { from, to, k: s }, box, host: thing.key };
            }
    return null;
  };
  /** A jetty in view from its foot to where the jump ends. */
  const jumpOf = (lit: readonly Thing[]): Place<Thing> | null => {
    for (const at of among(lit, ["jetty"])) {
      const box = { left: at.x - 75 * at.k, right: at.x + 12 * at.k, top: at.y - 60 * at.k, bottom: at.y };
      if (isSeen(at.x - 65 * at.k, at.stop) && isSeen(at.x + 10 * at.k, at.stop) && isAboveHill(at, at.stop) && isFree(box)) return { at, box, host: at.key };
    }
    return null;
  };
  /** What is drawn around here only moves in view. */
  const moves = (x: number, reach: number) => ({ "data-x": n(x), "data-reach": n(reach) });
  type Scene = { box?: Box; host: string; drawing?: ReactNode; walk?: Walk };
  const glow = `url(#${id}-lamp)`;
  /** Who could be there with these stars. A place is only looked for when its turn comes. */
  const sceneOf = (who: Company, lit: readonly Thing[], stop: number): Scene | null => {
    const at = <T,>(place: Place<T> | null | false, draw: (at: T) => ReactNode) =>
      place ? { box: place.box, host: place.host, drawing: draw(place.at) } : null;
    const byJetty = [...among(lit, ["jetty"]), ...lit];
    const homes = lit.filter(({ kind }) => LAMPS[kind]);
    switch (who) {
      case "passer": {
        const home = lit.find(({ kind }) => hasWindow(kind));
        return home ? { host: home.key } : null;
      }
      case "skaters":
        return at(isFrozen && rinkOf(byJetty), (rink) => <Skaters rink={rink} />);
      case "sledge":
        return at(isFrozen && runOf(lit), (run) => <Sledge run={run} />);
      case "snowman":
        return at(isFrozen && patchOf(homes, 46, 14), (patch) => <Snowman patch={patch} />);
      case "picnic":
        return at(isIn("spring") && patchOf(among(lit, PICNIC), 18, 18), (patch) => <Picnic patch={patch} glow={glow} />);
      case "kite":
        return at(isIn("spring") && patchOf(among(lit, ["jetty", "flowers"]), 14, 10), (patch) => <Kite patch={patch} side={seenAt(patch.x, stop) < W / 2 ? 1 : -1} />);
      case "bathers":
        return at(isIn("summer") && rinkOf(byJetty, 110), (rink) => <Bathers rink={rink} />);
      case "rower":
        return at(isIn("summer") && rinkOf(among(lit, ["boat", "jetty"]), 210, 21), (rink) => <Rower rink={rink} glow={glow} />);
      case "jumper":
        return at(isIn("summer") && jumpOf(lit), (jetty) => <Jumper jetty={jetty} />);
      case "campfire":
        return at(isIn("summer") && patchOf(homes, 24, 30), (patch) => <Campfire patch={patch} glow={glow} />);
      case "walkers": {
        const walk = isIn("autumn") ? walkOf(among(lit, ["oak", "bridge", "gate"])) : null;
        return walk && { ...at(walk, (way) => <Walkers walk={way} glow={glow} />)!, walk: walk.at };
      }
    }
  };
  /** Under each constellation, who is there this evening. The stars lit before today choose first, so that one lit now moves nobody. */
  const company = new Map<number, Scene & { key: string }>();
  for (const isOld of [true, false]) {
    lights = things.filter(({ goal }) => isLively || (goal.done && !(isOld && goal.markedOn === today)));
    for (const [stop, { root }] of plan.stops.entries()) {
      if (company.has(stop)) continue;
      const lit = lights.filter((thing) => thing.stop === stop);
      const come = companyOf(today, root.id, (who) => sceneOf(who, lit, stop));
      if (!come) continue;
      if (come.scene.box) taken.push(come.scene.box);
      company.set(stop, { ...come.scene, key: `${root.id}-${come.who}-${come.scene.host}` });
    }
  }
  const walks = [...company.values()].flatMap(({ walk }) => walk ?? []);
  /** A jetty is always behind people, and so is what is further than those who walk by. The others only come where nothing is behind them. */
  const isBehind = ({ kind, x, y }: Thing) =>
    kind === "jetty" ||
    walks.some((walk) => Math.abs(x - walk.x) < walk.far * 1.16 + 60 * k && y < walk.y + (x - walk.x) * Math.tan((walk.tilt * Math.PI) / 180));
  const homes = new Set([...company.values()].filter(({ drawing }) => !drawing).map(({ host }) => host));
  /** The middle of each view, for those who cross it: only one where two of them overlap. */
  const views = plan.stops
    .map((_, stop) => homeOf(stop))
    .reduce<number[]>((kept, x) => (kept.some((one) => Math.abs(one - x) < W) ? kept : [...kept, x]), []);
  /** Over the lake, to the side of the view that is further. */
  const flightOf = ({ goal, kind, x, y, k: s, stop }: Thing) => {
    if (kind !== "reeds" || !isOn(goal) || shareOf(time, "winter") > 0.5 || !comesOn(today, `heron${goal.id}`, 0.2)) return null;
    const seen = seenAt(x, stop);
    const more = 40 + Math.max(0, plan.stops[stop]!.w - W) / 2; // the view turns to the ends of a wide constellation
    return { x: (seen < W / 2 ? W - seen + more : -seen - more) / s, y: (horizon - 45 * k - y) / s };
  };
  const shareLit = (count: number) => count / Math.max(1, sky.length);
  const share = shareLit(sky.filter(isOn).length);
  const isBack = !tonight || tonight === back || isStill();
  /** The stars that light the ground, in one string: it only fades to another drawing when they change. */
  const lit = JSON.stringify(sky.filter((g) => g.done && (isBack || !tonight.has(g.id))).map((g) => g.id));
  /** By day, the ground does not wait for the stars. */
  const ground = isDay || reveal ? ALL : lit;
  const shareIn = (by: string) => (by === ALL ? 1 : shareLit(JSON.parse(by).length));
  const delay = (goal: Goal, more = 0) =>
    ({ "--tn-delay": `${(tonight?.get(goal.id) ?? delays.get(goal.id) ?? 0) + 200 + more}ms` }) as CSSProperties;
  const flags = (goal: Goal) => ({
    "data-lit": isOn(goal) || undefined,
    "data-tonight": (!isLively && tonight !== played.tonight && tonight?.has(goal.id) && goal.done) || undefined,
  });

  const streams = things
    .filter(({ kind }) => kind === "bridge")
    .map(({ x, y, k: s }) =>
      ribbon(
        [
          { x: x + 10 * s, y: shore(x + 10 * s) - 1 },
          { x: x - 6 * s, y: (shore(x) + y) / 2 },
          { x, y: y - 2 * s },
          { x: x + 34 * s, y: y + 30 * s },
          { x: x - 10 * s, y: y + 74 * s },
          { x: x + 40 * s, y: H + 40 },
        ],
        (at) => 17 * sizeAt(at),
        true,
      ),
    );

  /** Places drawn at random, the same at each drawing. */
  const scatter = (count: number, w: number) => Array.from({ length: Math.round(count) }, (_, i) => chance(i * 3.7 + count) * w);
  const FOLDS = [0, 0.2, 0.42, 0.68]; // the four slopes, from the lake to your feet
  /** Each slope in facets, under the crest of the next one. The nearer, the larger. */
  const slopes = FOLDS.map((t, i) => {
    const long = (FOLDS[i + 1] ?? 1) + 0.06 - t;
    return skin({ width, cell: (46 + 24 * i) * k, rows: [0, 0.3, 0.64, 1].map((part) => t + part * long), at: fold, seed: 300 * i, fall: 0.7 });
  });
  const grass = FOLDS.map((_, i) =>
    shadesOf(mix(paints.grass[1]!, paints.grass[2]!, 0.35 + 0.2 * i), mix(paints.grass[0]!, paints.grass[1]!, 0.26 * i)),
  );
  /** Bushes along the crest of a slope, in stretches: their shape, or their side in the light. */
  const hedges = (t: number, seed: number, isLight = false) =>
    scatter(width / (15 * k), width)
      .map((x, i) => {
        if (Math.sin(x / (210 * k) + seed * 5) < 0.1) return "";
        const y = fold(t, x) + 2;
        const r = sizeAt(y) * (4 + 6 * chance(i * 2.3 + seed));
        const top = `M${n(x - r)} ${n(y)}l${n(r * 0.24)} ${n(-r * 0.8)} ${n(r * 0.66)} ${n(-r * 0.36)}`;
        return isLight ? `${top} ${n(r * 0.2)} ${n(r * 0.6)}z` : `${top} ${n(r * 0.76)} ${n(r * 0.4)} ${n(r * 0.34)} ${n(r * 0.76)}z`;
      })
      .join("");
  /** A flower or a leaf in the grass, smaller than the head of who stands there. */
  const dot = (x: number, y: number) => {
    const r = sizeAt(y) * 0.95;
    return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
  };
  // While snow comes or goes, it lies in patches.
  const snow = shareOf(time, "winter");
  const patches = scatter(width / (7 * k), width)
    .map((x, i) => {
      if (chance(i * 1.9 + 60) > snow) return "";
      const y = fold(0.03 + 0.95 * chance(i * 2.1 + 8), x);
      const r = sizeAt(y) * (4 + 15 * chance(i + 21) ** 2);
      return `M${n(x - r)} ${n(y)}q${n(r * 0.4)} ${n(-r * 0.22)} ${n(r)} ${n(-r * 0.12)}t${n(r)} ${n(r * 0.12)}q${n(-r)} ${n(r * 0.26)} ${n(-2 * r)} 0z`;
    })
    .join("");
  const hills = skin({ width, cell: 25 * k, rows: [0, 0.42, 1], at: (t, x) => horizon + 2 - (ridge(x, k) + 2) * (1 - t), seed: 1500, fall: 0.3, relief: 0.3 });
  const farShades = shadesOf(paints.hills[1]!, paints.hills[0]!);
  const water = skin({ width, cell: 84 * k, rows: [0, 0.1, 0.24, 0.42, 0.68, 1], at: (t) => horizon - 1 + lake * 2 * t, seed: 1800, fall: 0.8, relief: 0.24 });
  const waterShades = shadesOf(paints.water[1]!, paints.water[0]!);
  const foothill = (x: number) =>
    horizon - k * (3 + 9 * (0.5 + 0.5 * Math.sin(x / (310 * k) + 2)) * (0.6 + 0.4 * Math.sin(x / (83 * k))));

  const strips = (w: number) => Array.from({ length: Math.ceil(w / STRIP) }, (_, i) => i);
  // Under every lit star, a wide and soft pool where the drawing shows. With all of them lit, nothing is left in the dark.
  const masks = (name: string, by: string, w: number, at: (thing: Thing) => { cx: number; cy: number; rx: number; ry: number }) => {
    if (by === ALL) return null;
    const shown = new Set(JSON.parse(by) as GoalId[]);
    const part = shareLit(shown.size);
    const pools = things.filter(({ goal }) => shown.has(goal.id)).map((thing) => ({ key: thing.key, ...at(thing) }));
    return strips(w).map((i) => {
      const strip = { x: i * STRIP, y: horizon - 120, width: STRIP, height: depth + 120 };
      return (
        <mask key={i} id={`${name}-${i}`} maskUnits="userSpaceOnUse" {...strip}>
          <rect {...strip} fill="#fff" opacity={part === 1 ? 1 : part * 0.42} />
          {pools
            .filter(({ cx, rx }) => cx + rx > strip.x && cx - rx < strip.x + STRIP)
            .map(({ key, ...pool }) => (
              <ellipse key={key} {...pool} fill={`url(#${id}-pool)`} />
            ))}
        </mask>
      );
    });
  };
  const masked = (drawing: string, name: string, by: string, w: number) =>
    by === ALL ? <use href={`#${id}-${drawing}`} /> : strips(w).map((i) => <use key={i} href={`#${id}-${drawing}`} mask={`url(#${name}-${i})`} />);

  /** A surface in facets, down to `foot`. Each has a thin line of its own colour, for no gap to show between two. */
  const faceted = ({ paths, edge }: Skin, shades: readonly string[], tone: Tone, foot: number) => (
    <>
      <path d={`M${edge}V${n(foot)}H0z`} fill={tone(shades[Math.floor(SHADES / 3)]!)} />
      {paths.map((d, i) => {
        const color = tone(shades[i]!);
        return <path key={i} d={d} fill={color} />;
      })}
    </>
  );
  // Ice, with the snow blown over it and the tracks of the skates.
  const ice = (
    <>
      <rect x="0" y={horizon - 1} width={width} height={lake * 2} fill={on("#d9e8f4")} opacity=".6" />
      {scatter(width / (110 * k), width).map((x, i) => {
        const [y, r] = [horizon + 8 + lake * 1.15 * chance(i + 5), (40 + 70 * chance(i)) * k];
        return <path key={i} d={`M${n(x - r)} ${n(y)}l${n(r * 0.7)}-3 ${n(r * 0.8)} 1 ${n(r * 0.5)} 2 ${n(-r)} 3z`} fill={on("#ffffff")} opacity=".5" />;
      })}
      <path
        d={scatter(width / (34 * k), width)
          .map((x, i) => {
            const [r, bow] = [(16 + 46 * chance(i + 2)) * k, 2 + 5 * chance(i + 6)];
            return `M${n(x - r)} ${n(horizon + 10 + lake * 1.15 * chance(i + 14))}q${n(r)} ${n(i % 2 ? bow : -bow)} ${n(2 * r)} 0`;
          })
          .join("")}
        fill="none"
        stroke={on("#ffffff")}
        strokeWidth=".9"
        strokeLinecap="round"
        opacity=".7"
      />
    </>
  );
  /** The far shore, with trees so small that they give the lake its size. */
  const farShore = (tone: Tone) => {
    const [dark, pale] = [mix(paints.hills[1]!, "#3f7566", 0.55), mix(paints.hills[1]!, "#7fae8c", 0.5)];
    const trees = scatter(width / (4.5 * k), width).map((x, i) => [x, foothill(x) + 1, k * (4 + 9 * chance(i + 3) ** 2)] as const);
    return (
      <>
        <path d={`M${line(width, foothill, 16)}V${horizon + 1}H0z`} fill={tone(dark)} />
        <path d={trees.map(([x, y, h]) => `M${n(x - h * 0.3)} ${n(y)}L${n(x)} ${n(y - h)}L${n(x + h * 0.3)} ${n(y)}z`).join("")} fill={tone(dark)} />
        <path d={trees.map(([x, y, h]) => `M${n(x - h * 0.3)} ${n(y)}L${n(x)} ${n(y - h)}V${n(y)}z`).join("")} fill={tone(pale)} />
      </>
    );
  };
  const bankBare = (
    <>
      {slopes.map((slope, i) => (
        <g key={i}>
          {faceted(slope, grass[i]!, bareGround, H)}
          {i > 0 && <path d={hedges(FOLDS[i]!, i - 1)} fill={bareGround(shaded(paints.bushes))} />}
        </g>
      ))}
      <path d={path} fill={bareGround(paints.path)} opacity=".8" />
      {streams.map((d, i) => (
        <path key={i} d={d} fill={bareGround(paints.water[1]!)} />
      ))}
    </>
  );

  const stand = (some: readonly Thing[]) =>
    some
      .toSorted((a, b) => a.y - b.y)
      .map((thing) => {
        const { key, goal, x, y, kind, k: s, depth: far } = thing;
        const isAway = flightOf(thing) !== null; // drawn with what lives there
        const lamps = LAMPS[kind];
        const season = ownSeason(time, seedOf(goal.id));
        return (
          <g
            key={key}
            className="tn-find"
            {...flags(goal)}
            data-shown={!!reveal || undefined}
            {...(!isLively && isBehind(thing) && goal.done && delays !== played.delays && delays.has(goal.id) && { "data-tonight": true })} // it may just have come here, which would light it at once
            style={{ ...delay(goal), transform: `translate(${n(x)}px, ${n(y)}px) scale(${s.toFixed(3)})` }}
          >
            <ellipse cx="4" cy="1" rx={isByWater(kind) ? 40 : 66} ry="9" fill={`url(#${id}-under)`} />
            {isDay ? (
              <g className="tn-sketch" stroke={PENCIL}>
                <Motif kind={kind} seed={seedOf(goal.id)} tone={() => PAPER} season={season} isHeronAway={isAway} />
              </g>
            ) : (
              <Motif kind={kind} seed={seedOf(goal.id)} tone={bareThing(far)} season={season} isHeronAway={isAway} />
            )}
            <g className="tn-shown">
              <Motif kind={kind} seed={seedOf(goal.id)} tone={thingTone(look, far)} season={season} isHeronAway={isAway} />
            </g>
            {lamps && (
              <g className="tn-lamp">
                {lamps.map(([lx, ly, lw, lh]) => (
                  <g key={lx}>
                    <circle cx={lx + lw / 2} cy={ly + lh / 2} r={46} fill={`url(#${id}-lamp)`} />
                    <path d={`M${lx} ${ly}h${lw}v${lh}h${-lw}z`} fill="#ffe2a0" />
                    <path d={`M${lx + lw / 2} ${ly}v${lh}`} stroke="#7a4f3a" strokeWidth="1" />
                  </g>
                ))}
              </g>
            )}
          </g>
        );
      });

  return (
    <>
      <div className="tn-layer tn-ground">
        <Turning of={ground} fade={DAWN}>
          {(by, turn) => {
            const name = `${id}-far-mask-${turn}`;
            return (
              <svg width={width} height={H} aria-hidden="true">
                <defs>
                  {masks(name, by, width, ({ goal }) => ({
                    cx: plan.xs.get(goal.id)!,
                    cy: horizon + 20 * k,
                    rx: (whole ? 170 : 270) * k,
                    ry: 150 * k,
                  }))}
                </defs>
                {by !== ALL && faceted(water, waterShades, bareGround, horizon + lake * 2)}
                <g opacity={shareIn(by) ** 0.6}>{faceted(water, waterShades, on, horizon + lake * 2)}</g>
                {isFrozen && <g opacity={0.25 + 0.75 * shareIn(by)}>{ice}</g>}
                {by !== ALL && faceted(hills, farShades, bareGround, horizon + 2)}
                {by !== ALL && farShore(bareGround)}
                {masked("far-lit", name, by, width)}
                <path d={`M${line(width, (x) => horizon + ridge(x, k) * 0.5, 16)}V${horizon}H0z`} fill={on(paints.hills[1]!)} opacity=".3" />
                {!isFrozen && masked("glints", name, by, width)}
              </svg>
            );
          }}
        </Turning>
      </div>
      <svg className="tn-layer" data-frozen={isFrozen || undefined} width={width} height={horizon + lake * 1.7} aria-hidden="true">
        {sky.map((goal) => {
          const isMain = goal.parentIds.length === 0;
          return (
            <g
              key={goal.id}
              className="tn-mirror"
              data-x={plan.xs.get(goal.id)}
              data-reach={50}
              {...flags(goal)}
              style={{ ...delay(goal, isMain ? 500 : 0), transform: `translateX(${n(plan.xs.get(goal.id)!)}px)` }}
            >
              {Array.from({ length: 8 }, (_, i) => (
                <ellipse
                  key={i}
                  cx={(chance(seedOf(goal.id) + i * 3) - 0.5) * 6 * k}
                  cy={horizon + 4 + (lake * 1.25 * (i + 0.3) ** 1.15) / 8}
                  rx={(2.6 + i * 1.5 + chance(seedOf(goal.id) + i) * 6) * k * (isMain ? 1.9 : 1)}
                  ry={0.9 + i * 0.12}
                  style={{ "--tn-turn": i } as CSSProperties}
                />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="tn-layer tn-ground">
        <Turning of={ground} fade={DAWN}>
          {(by, turn) => {
            const name = `${id}-bank-mask-${turn}`;
            return (
              <svg width={width} height={H} aria-hidden="true">
                <defs>
                  {masks(name, by, width, (thing) => ({
                    cx: thing.x,
                    cy: thing.y - POOL.up * thing.k,
                    rx: POOL.rx * thing.k,
                    ry: POOL.ry * thing.k,
                  }))}
                </defs>
                {by !== ALL && bankBare}
                {masked("bank-lit", name, by, width)}
              </svg>
            );
          }}
        </Turning>
      </div>
      <svg className="tn-layer" width={width} height={H} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-pool`}>
            <stop stopColor="#fff" />
            <stop offset=".42" stopColor="#fff" stopOpacity=".78" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-under`}>
            <stop stopColor={air.shadow} stopOpacity={light === "day" ? 0.36 : 0.6} />
            <stop offset=".5" stopColor={air.shadow} stopOpacity={light === "day" ? 0.16 : 0.28} />
            <stop offset="1" stopColor={air.shadow} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-mist`}>
            <stop stopColor={air.mist} stopOpacity=".3" />
            <stop offset="1" stopColor={air.mist} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-lamp`}>
            {/* In daylight, a lamp only warms its window. */}
            <stop stopColor="#ffdc96" stopOpacity={light === "day" ? 0.5 : 0.85} />
            <stop offset=".3" stopColor="#ffc873" stopOpacity={light === "day" ? 0.12 : 0.34} />
            <stop offset="1" stopColor="#ffc873" stopOpacity="0" />
          </radialGradient>
          {/* What the light shows of the ground. */}
          <g id={`${id}-far-lit`}>
            {faceted(hills, farShades, on, horizon + 2)}
            {farShore(on)}
          </g>
          <g id={`${id}-glints`}>
            <path
              d={scatter(width / (9 * k), width)
                .map((x, i) => {
                  const at = chance(i + 9);
                  return `M${n(x)} ${n(horizon + 3 + lake * 1.2 * at)}h${n((5 + 30 * chance(i + 4)) * (0.5 + at))}`;
                })
                .join("")}
              stroke={air.mist}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity=".5"
            />
          </g>
          <g id={`${id}-bank-lit`}>
            {slopes.map((slope, i) => (
              <g key={i}>
                {faceted(slope, grass[i]!, on, H)}
                <path d={`M${slope.edge}`} fill="none" stroke={on(bright(paints.grass[0]!, 0.5))} strokeWidth={1.2 + i * 0.3} opacity=".7" />
                {i > 0 && (
                  <>
                    <path d={hedges(FOLDS[i]!, i - 1)} fill={on(shaded(paints.bushes, 0.16))} />
                    <path d={hedges(FOLDS[i]!, i - 1, true)} fill={on(bright(paints.bushes, 0.24))} />
                  </>
                )}
              </g>
            ))}
            <path
              d={scatter(width / (8 * k), width)
                .map((x, i) => {
                  const y = fold(0.03 + 0.95 * chance(i + 2), x);
                  const s = sizeAt(y) * 1.2;
                  return `M${n(x - s)} ${n(y)}l${n(-1.6 * s)} ${n(-5 * s)} ${n(2.4 * s)} ${n(3 * s)} ${n(0.8 * s)} ${n(-5 * s)} ${n(1.2 * s)} ${n(5 * s)} ${n(2.4 * s)} ${n(-2.6 * s)} ${n(-1.8 * s)} ${n(4.6 * s)}z`;
                })
                .join("")}
              fill={on(mix(paints.grass[2]!, paints.bushes, 0.5))}
              opacity=".7"
            />
            {snow > 0 && snow < 1 && <path d={patches} fill={on("#ffffff")} opacity=".75" />}
            {FLECKS.map(({ season, colors }) =>
              colors.map((color, i) => (
                <path
                  key={color}
                  d={scatter(width / (9 * k) + i, width)
                    .map((x, j) =>
                      chance(j * 1.3 + 40) < shareOf(time, season)
                        ? dot(x, fold(0.04 + 0.94 * chance(j + i * 7 + 2), x))
                        : "",
                    )
                    .join("")}
                  fill={on(color)}
                  opacity=".9"
                />
              )),
            )}
            <path d={path} fill={on(paints.path)} />
            <path d={path} fill="none" stroke={on(bright(paints.path, 0.5))} strokeWidth="1.4" opacity=".7" />
            {streams.map((d, i) => (
              <path key={i} d={d} fill={on(mix(paints.water[0]!, paints.water[1]!, 0.45))} stroke={on(bright(paints.water[0]!))} strokeWidth="1.4" />
            ))}
          </g>
        </defs>
      </svg>
      {shareOf(time, "autumn") > 0.5 && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          <radialGradient id={`${id}-haze`}>
            <stop stopColor={air.mist} stopOpacity=".62" />
            <stop offset="1" stopColor={air.mist} stopOpacity="0" />
          </radialGradient>
          {comesOn(today, "mist", 0.5) &&
            scatter(width / (170 * k), width).map((x, i) => (
              <g key={i} {...moves(x, 340 * k)}>
                <Mist i={i} x={x} y={horizon + lake * (0.35 + 0.5 * chance(i * 5 + 1))} k={k} fill={`url(#${id}-haze)`} />
              </g>
            ))}
          {comesOn(today, "geese", 0.25) &&
            views.map((x) => (
              <g key={x} {...moves(x, W)}>
                <Geese x={x} y={horizon - 62 * k} half={W / 2} k={0.85 * k} color={air.ink} />
              </g>
            ))}
        </svg>
      )}
      {things.some(isBehind) && (
        <svg className="tn-layer" width={width} height={H} aria-hidden="true">
          {stand(things.filter(isBehind))}
        </svg>
      )}
      {/* People are apart from what is painted once, behind what stands nearer to you. */}
      <svg className="tn-layer tn-people" width={width} height={H} aria-hidden="true">
        {[...company.values()].map(
          ({ key, box, drawing }) =>
            box && (
              <g key={key} className="tn-come" {...moves((box.left + box.right) / 2, (box.right - box.left) / 2 + 100 * k)}>
                {drawing}
              </g>
            ),
        )}
      </svg>
      <svg className="tn-layer" width={width} height={H} aria-hidden="true">
        {stand(things.filter((thing) => !isBehind(thing)))}
        <g className="tn-all" opacity={share ** 1.4}>
          {scatter(width / (300 * k), width).map((x, i) => (
            <ellipse
              key={i}
              cx={x}
              cy={shore(x) - 2}
              rx={(170 + 150 * chance(i)) * k}
              ry={(9 + 8 * chance(i + 3)) * k}
              fill={`url(#${id}-mist)`}
            />
          ))}
        </g>
      </svg>
      {/* Apart from the valley, which would be painted again with each leaf. */}
      <svg className="tn-layer tn-life" width={width} height={H} aria-hidden="true">
        <radialGradient id={`${id}-smoke`}>
          <stop stopColor={air.mist} stopOpacity=".5" />
          <stop offset="1" stopColor={air.mist} stopOpacity="0" />
        </radialGradient>
        {things.map((thing, i) => {
          const { key, goal, x, y, kind, k: s } = thing;
          const flight = flightOf(thing);
          const season = ownSeason(time, seedOf(goal.id));
          return (
            <g
              key={key}
              className="tn-alive"
              {...flags(goal)}
              {...moves(x, flight ? Math.abs(flight.x) * s : 180 * s)}
              style={{ ...delay(goal), transform: `translate(${n(x)}px, ${n(y)}px) scale(${s.toFixed(3)})` }}
            >
              <Life
                id={`${id}-window-${i}`}
                kind={kind}
                seed={seedOf(goal.id)}
                season={season}
                isFar={whole}
                isHome={homes.has(key)}
                smoke={`url(#${id}-smoke)`}
                heron={flight ? { tone: thingTone(look, thing.depth), to: flight } : undefined}
              />
            </g>
          );
        })}
      </svg>
      {shareOf(time, "spring") > 0.5 && comesOn(today, "swallows", 0.5) && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          {views.map((x) => (
            <g key={x} {...moves(x, W * 0.4)}>
              <Swallows x={x - W * 0.12} y={horizon - 6 * k} w={W * 0.24} h={34 * k} k={2.2 * k} color={air.ink} />
            </g>
          ))}
        </svg>
      )}
      {light === "night" && shareOf(time, "summer") > 0.5 && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          <radialGradient id={`${id}-firefly`}>
            <stop stopColor="#cdf082" stopOpacity=".6" />
            <stop offset="1" stopColor="#cdf082" stopOpacity="0" />
          </radialGradient>
          {scatter(Math.min(160, width / (17 * k)), width).map((x, i) => {
            const y = fold(0.05 + 0.6 * chance(i * 5 + 3) ** 2, x);
            const s = sizeAt(y);
            // One that is further than a house or a tree would shine on it.
            const isHidden = things.some((one) => one.y > y && one.y - 90 * one.k < y && Math.abs(one.x - x) < 60 * one.k);
            return (
              !isHidden && (
                <g key={i} {...moves(x, 30 * s)}>
                  <Firefly i={i} x={x} y={y - 6 * s} k={s} glow={`url(#${id}-firefly)`} />
                </g>
              )
            );
          })}
        </svg>
      )}
    </>
  );
});

/** What stands on the hill, another thing in front of each constellation. */
function Landmark({ kind, tone }: { kind: number; tone: Tone }) {
  const [wood, beam, metal, brass] = ["#b27c52", "#7a4f3a", "#7288b4", "#e2b04a"] as const;
  if (kind === 0)
    return (
      // the telescope, on its three legs, and the bench
      <>
        <path d="M0-52L-20 4M0-52L19 5M0-52L3 8M-11-20H12" fill="none" stroke={tone(beam)} strokeWidth="4" strokeLinecap="round" />
        <path d="M-34-37L-31-29 47-68 41-80z" fill={tone(shaded(metal, 0.2))} />
        <path d="M-34-37L-32.5-33 44-74 41-80z" fill={tone(bright(metal))} />
        <path d="M41-83L50-65 59-70 50-88zM-43-33L-34-28-30-34-37-40z" fill={tone(brass)} />
        <path d="M45.5-74L50-65 59-70 54.5-79z" fill={tone(shaded(brass))} />
        <circle cy="-54" r="6" fill={tone(brass)} />
        <path d="M-98 6V-44M-58 6V-44" stroke={tone(beam)} strokeWidth="5" />
        <path d="M-104-22H-52M-104-14H-52M-104-34H-52M-104-42H-52" stroke={tone(wood)} strokeWidth="5.4" />
        <path d="M-104-24H-52M-104-36H-52M-104-44H-52" stroke={tone(bright(wood))} strokeWidth="1.4" />
      </>
    );
  if (kind === 1)
    return (
      // old posts and their wire
      <>
        <path
          d="M-110-26L-84-25-57-36-28-28-3-38 30-26 61-26 95-13 130 4M-110-10L-84-9-58-20-28-12-2-20 30-9 60-10"
          fill="none"
          stroke={tone(shaded(beam))}
          strokeWidth="1.7"
        />
        <path d="M-60 10L-56-46M0 14L-3-50M58 30L61-36" stroke={tone(beam)} strokeWidth="8" />
        <path d="M-62 10L-58-46M-2 14L-5-50M56 30L59-36" stroke={tone(wood)} strokeWidth="4" />
      </>
    );
  if (kind === 2) {
    const umbels = ([
      [-30, 78, -8],
      [-6, 104, 6],
      [20, 70, 12],
      [40, 50, 10],
    ] as const).map(([x, h, lean]) => ({ x, tx: x + lean, ty: -h }));
    return (
      // tall umbels
      <>
        <path
          d={umbels.map(({ x, tx, ty }) => `M${x} 12L${x} ${ty / 2} ${tx} ${ty}${[-14, -5, 5, 15].map((d) => `M${tx} ${ty}L${tx + d} ${ty - 10}`).join("")}`).join("")}
          fill="none"
          stroke={tone("#5f9e62")}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={umbels.flatMap(({ tx, ty }) => [-14, -5, 5, 15].map((d) => `M${tx + d - 5} ${ty - 9}l2-5 6 0 2 5z`)).join("")}
          fill={tone("#fbf3ea")}
        />
      </>
    );
  }
  const shades = crownShades([shaded("#b8b2be", 0.5), "#b8b2be", "#f0edf2"]);
  return crown(-3, 0, 62, 38, 11, 9).map((d, i) => d && <path key={i} d={d} fill={tone(shades[i]!)} />); // a big stone
}

/** Your lantern, by the telescope: it needs no star, so that the valley is never quite dark. By day, it is out. */
const Lantern = ({ glow, isOn, tone }: { glow: string; isOn: boolean; tone: Tone }) => (
  <>
    {isOn && <circle cy="-9" r="58" fill={`url(#${glow})`} />}
    <path d="M-5-17L-3-25H3L5-17" fill="none" stroke={tone("#7a4f3a")} strokeWidth="1.8" />
    <path d="M-5-17H5L6.5 0H-6.5z" fill={tone("#7a4f3a")} />
    <path d="M-3.5-14.5H3.5L4.5-3H-4.5z" fill={isOn ? "#ffe2a0" : tone("#cfdbe8")} />
    <path d="M0-14.5V-3" stroke={tone("#7a4f3a")} />
  </>
);

type HillProps = { size: Size; index: number; period: number; look: Look; today: IsoDate };
/** The hill you stand on, under the words, in front of every view. `period`: from the hill of one constellation to the next. */
export const Hill = memo(function Hill({ size, index, period, look, today }: HillProps) {
  if (!hasRoom(size)) return null;
  const { w: W, h: H } = size;
  const { time, light } = look;
  const { high, low } = hillIn(look);
  const paints = paintsIn(time);
  const [on, tone, air] = [groundTone(light), thingTone(look, 1), airIn(light)];
  const id = `${light}-${time}-${index}`;
  const snow = shareOf(time, "winter");
  const phone = isPhone(size);
  const pad = 0.3 * W; // on each side, for the slope to go on while the view turns
  const edge = (x: number) => crest(size, x - pad);
  const full = W + 2 * pad;
  const deep = H + 260; // it can rise and go down
  const seed = index * 97;
  const blades = (count: number, at: (i: number) => { x: number; y: number; tall: number }) =>
    Array.from({ length: Math.round(count) }, (_, i) => {
      const { x, y, tall } = at(i);
      const bend = (chance(i + 11 + seed) - 0.35) * tall * 0.55;
      const w = 1 + tall * 0.05;
      return `M${n(x - w)} ${n(y)}L${n(x + bend)} ${n(y - tall)} ${n(x + w)} ${n(y)} ${n(x)} ${n(y + 5 + tall * 0.3)}z`;
    }).join("");
  const { spot, small } = spotOf(size);
  const lamp = spot - 37 * small; // between the bench and the telescope
  const slope = skin({
    width: full,
    cell: phone ? 60 : 92,
    rows: [0, 0.05, 0.13, 0.23, 0.35, 0.49, 0.65, 0.82, 1],
    at: (t, x) => edge(x) + (deep - Math.min(edge(x), H)) * t,
    seed: seed + 2100,
    fall: 0.5,
  });
  const shades = shadesOf(low, high);
  /** The grass on it, from the light one to the one in the shade. */
  const green = (t: number) => (light === "day" ? mix(paints.grass[1]!, mix(paints.grass[2]!, "#3f6f66", 0.3), t) : mix(mix("#37447a", paints.grass[2]!, 0.16), low, t));
  return (
    <svg className="tn-hill" style={{ left: index * period - pad }} width={full} height={deep} aria-hidden="true">
      <defs>
        <radialGradient id={`tn-glow-${id}`}>
          <stop stopColor="#ffdc96" stopOpacity=".55" />
          <stop offset=".3" stopColor="#ffcf80" stopOpacity=".16" />
          <stop offset="1" stopColor="#ffcf80" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={`translate(${n(pad + spot)} ${n(crest(size, spot) + 2)}) scale(${small})`}>
        <Landmark kind={index % 4} tone={tone} />
        {index === 0 && comesOn(today, "cat", 0.15) && (
          <g className="tn-wild" transform="translate(-72 -46)">
            <Cat ink={air.ink} rim={light === "day" ? "#8f84ad" : "#7d76b0"} />
          </g>
        )}
      </g>
      <path
        d={blades(full / (6 + 9 * snow), (i) => {
          const x = chance(i * 3.7 + seed) * full;
          return { x, y: edge(x), tall: (6 + 17 * chance(i + 5) ** 2) * (phone ? 0.6 : 1) };
        })}
        fill={green(0.35)}
      />
      <path d={`M${slope.edge}V${deep}H0z`} fill={shades[Math.floor(SHADES / 3)]} />
      {slope.paths.map((d, i) => (
        <path key={i} d={d} fill={shades[i]} />
      ))}
      <path d={`M${slope.edge}`} fill="none" stroke={snow > 0 ? on(mix(high, "#ffffff", snow)) : high} strokeWidth={1.4 + 3 * snow} strokeLinejoin="round" />
      <g transform={`translate(${n(pad + lamp)} ${n(crest(size, lamp) + 3)}) scale(${small})`}>
        <Lantern glow={`tn-glow-${id}`} isOn={light === "night"} tone={tone} />
      </g>
      {/* The slope is thick with grass where no word is written. */}
      {!phone &&
        [0, 1, 2].map((row) => (
          <path
            key={row}
            fill={green(0.2 + row * 0.3)}
            d={blades(full / 9, (i) => {
              // Shorter and shorter towards the words.
              const from = chance(i * 2.9 + seed + row * 31) ** 0.7;
              const x = pad + W * (0.63 + 0.44 * from);
              const thick = Math.min(1, from * 2.6);
              return {
                x,
                y: edge(x) + 12 + row * 34 * thick + 26 * chance(i + row),
                tall: (18 + row * 13 + 28 * chance(i + 7 + row)) * thick,
              };
            })}
          />
        ))}
    </svg>
  );
});
