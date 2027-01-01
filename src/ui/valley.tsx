// Where everything stands in the valley, and who comes there this evening: the same in every style, on the ground each one draws.
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Goal } from "@/domain/goal";
import { companyOf, type Company } from "./company";
import { isByWater, kindOf, type Kind } from "./found";
import { windowsOf, type Lamps } from "./Life";
import { crest, isPhone, type Size, type Spot } from "./layout";
import { Bathers, Campfire, Jumper, Kite, Picnic, Rower, Skaters, Sledge, Snowman, Walkers, type Patch, type Rink, type Run, type Walk } from "./People";
import { isStill } from "./Scene";
import { comesOn, shareOf, type Season } from "./season";
import type { LandProps } from "./styles";

/** For the paths: a tenth of a pixel is enough, and thousands of points stay light. */
const n = (value: number) => value.toFixed(1);

/** What people like to have a picnic by, the best first. */
const PICNIC: readonly Kind[] = ["orchard", "flowers", "oak"];
/** Where the bench and the telescope are on the hill, or what stands there instead, and their scale: before the slope, which starts at 0.6 of the width. */
export const spotOf = (size: Size) => {
  if (isPhone(size)) return { spot: 0.84 * size.w, small: 0.5 };
  const small = Math.min(1, size.h / 815);
  return { spot: 0.6 * size.w - 45 * small, small };
};
/** What the light of a star shows of the ground around what it brings there: an ellipse, a little above its foot. */
export const POOL = { rx: 230, ry: 120, up: 4 };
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

/** What a star shows on the ground. `k`: its scale; `depth`: from 0 on the far side of the lake to 1 at your feet; `isHome`: the home of a main star, large in the open. */
export type Thing = { key: string; stop: number; goal: Goal; kind: Kind; x: number; y: number; k: number; depth: number; isHome: boolean };

/** The part of the valley that people take, for two scenes not to meet. */
type Box = Readonly<{ left: number; right: number; top: number; bottom: number }>;
/** Where people can be, near what a star shows. */
type Place<T> = Readonly<{ at: T; box: Box; host: string }>;

/** What a style says of its ground. */
export type Ground = Readonly<{
  /** The edge of the lake. */
  shore: (x: number) => number;
  /** Where the lake starts, at the foot of the far shore. */
  lake?: number;
  /** Whether a tree of the ground stands before the lake there. */
  isHidden?: (x: number) => boolean;
  /** The ground between the lake (`t` = 0) and the bottom of the screen (1). */
  fold: (t: number, x: number) => number;
  /** The scale of what stands at this height, for ten units a metre. */
  sizeAt: (y: number) => number;
  lamps: Lamps;
  /** The light of a lamp, for who carries one: the id of a gradient. */
  glow: string;
  /** Moves some of it where the ground has a place for it. */
  arrange?: (things: readonly Thing[]) => readonly Thing[];
  /** Where the ground keeps room for a few people, and near what they are; asked once `arrange` is done. */
  clearings?: (host: Thing) => readonly Patch[];
  /** Where the ground is too full for people to stay. */
  isRough?: (at: Spot) => boolean;
  /** Who can be out today. */
  isOut?: (who: Company) => boolean;
}>;

export function valleyOf(
  { plan, today, look: { time }, reveal }: LandProps,
  { shore, lake, isHidden = () => false, fold, sizeAt, lamps, glow, arrange = (all) => all, clearings = () => [], isRough = () => false, isOut = () => true }: Ground,
) {
  const { size, width, horizon, scale: k, whole } = plan;
  const { w: W, h: H } = size;
  const phone = isPhone(size);
  const depth = H - horizon;
  const isLively = reveal === "life";
  /** Whether what this star brings lives: its lamp, its reflection, its people. */
  const isOn = (goal: Goal) => goal.done || isLively;

  /** Where the view is centred when you face this constellation. */
  const homeOf = (stop: number) => (whole ? W / 2 : plan.stops[stop]!.centre);
  /** What can still be seen above the hill, once this part is in front of you. */
  const floor = (x: number, stop: number) => Math.min(H - 14, crest(size, x - homeOf(stop) + W / 2, whole) - 8);

  // What a star shows is right under it, or next to it when another one already stands there; near or far, so that the valley has depth.
  const planned: Thing[] = plan.stops.flatMap(({ goals, x0, w, root }, stop) => {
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
        isHome,
      };
    });
  });
  const things = arrange(planned);
  // One path, from house to house and over the bridges.
  const halts = things
    .filter(({ kind }) => lamps[kind] || kind === "bridge")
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
  /** A part of the lake beside one of these, off the banks, their trees and the jetties, `reach` as wide on each side, for something `half` as long. */
  const rinkOf = (hosts: readonly Thing[], reach = 150, half = 6): Place<Rink> | null => {
    const top = lake ?? horizon + 9;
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
          const isBehindTree = Array.from({ length: 41 }, (_, i) => box.left + (i / 40) * (box.right - box.left)).some(isHidden);
          if (deep < 16 || isOnDeck || isBehindTree || !isFree(box) || !isSeen(x - rx, thing.stop) || !isSeen(x + rx, thing.stop)) continue;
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
    !isRough(at) &&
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
      for (const at of clearings(host)) {
        const box = { left: at.x - left * at.k, right: at.x + right * at.k, top: at.y - 17 * at.k, bottom: at.y + 3 * at.k };
        if (isFree(box) && isOpen(at, host.stop)) return { at, box, host: host.key };
      }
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
    const hosts = lit.filter(({ kind }) => lamps[kind] || kind === "firs");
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
  /** Who could be there with these stars. A place is only looked for when its turn comes. */
  const sceneOf = (who: Company, lit: readonly Thing[], stop: number): Scene | null => {
    const at = <T,>(place: Place<T> | null | false, draw: (at: T) => ReactNode) =>
      place ? { box: place.box, host: place.host, drawing: draw(place.at) } : null;
    const byJetty = [...among(lit, ["jetty"]), ...lit];
    const homes = lit.filter(({ kind }) => lamps[kind]);
    switch (who) {
      case "passer": {
        const home = lit.find(({ kind }) => windowsOf(kind, lamps).length > 0);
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
      const come = companyOf(today, root.id, (who) => (isOut(who) ? sceneOf(who, lit, stop) : null));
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

  return { things, path, streams, company, homes, views, isBehind, flightOf, moves, isFrozen };
}

/** All of the ground, instead of the stars that light it. */
export const ALL = "all";
/** What is lit on the ground, and when each star lights its part. */
export function useLights({ sky, delays, tonight, look: { light }, reveal, hasTurned }: LandProps) {
  /** What has already come back on the ground: another level of the valley does not play it once more either. */
  const [played, setPlayed] = useState({ reveal, tonight: hasTurned ? tonight : null, delays: null as typeof delays | null });
  if (played.reveal !== reveal) setPlayed({ reveal, tonight, delays });
  const [back, setBack] = useState(played.tonight); // the evening whose light is on the ground again
  useEffect(() => {
    if (!tonight) return;
    const first = setTimeout(() => setBack(tonight), Math.min(...tonight.values()));
    return () => clearTimeout(first);
  }, [tonight]);
  const isLively = reveal === "life";
  /** Whether what this star brings lives: its lamp, its reflection, its people. */
  const isOn = (goal: Goal) => goal.done || isLively;
  const shareLit = (count: number) => count / Math.max(1, sky.length);
  const share = shareLit(sky.filter(isOn).length);
  const isBack = !tonight || tonight === back || isStill();
  /** The stars that light the ground, in one string: it only fades to another drawing when they change. */
  const lit = JSON.stringify(sky.filter((g) => g.done && (isBack || !tonight.has(g.id))).map((g) => g.id));
  /** By day, the ground does not wait for the stars. */
  const ground = light === "day" || reveal ? ALL : lit;
  const shareIn = (by: string) => (by === ALL ? 1 : shareLit(JSON.parse(by).length));
  const delay = (goal: Goal, more = 0) =>
    ({ "--tn-delay": `${(tonight?.get(goal.id) ?? delays.get(goal.id) ?? 0) + 200 + more}ms` }) as CSSProperties;
  const flags = (goal: Goal) => ({
    "data-lit": isOn(goal) || undefined,
    "data-tonight": (!isLively && tonight !== played.tonight && tonight?.has(goal.id) && goal.done) || undefined,
  });
  /** Lit just now: in a layer it has just come to, it would be lit at once. */
  const isNew = (goal: Goal) => !isLively && goal.done && delays !== played.delays && delays.has(goal.id);
  return { isOn, isNew, ground, share, shareLit, shareIn, delay, flags };
}
