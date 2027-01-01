// Where everything stands. Height is time: a dated star sinks as its day comes, an undated one stays high.
import { constellationOf } from "@/domain/galaxy";
import { daysUntil, type Goal, type GoalId, type IsoDate, type Sky } from "@/domain/goal";
import { chance } from "./chance";

export type Size = Readonly<{ w: number; h: number }>;
export type Spot = Readonly<{ x: number; y: number }>;
/** Where a title goes, from the centre of its star. */
export type Label = Readonly<{
  dx: number;
  dy: number;
  w: number;
  lines: readonly string[];
  align: "center" | "left" | "right";
  lead?: readonly [top: number, height: number]; // the thin line to a title further away
  isCrowded: boolean; // it covers something all the same
}>;
/** A main star and the goals under it, as one view of the visit. */
export type Stop = Readonly<{
  root: Goal;
  goals: readonly Goal[];
  x0: number;
  w: number;
  centre: number;
  wrap: number; // how wide a title may be
  hill: number; // the side of the hill it is seen from
}>;
/** A star that also serves another constellation, shown again at the edge of that one. */
export type Guest = Readonly<{ key: string; goal: Goal; stop: number; parentIds: readonly GoalId[]; x: number }>;
export type Plan = Readonly<{
  size: Size;
  width: number;
  horizon: number;
  scale: number; // of the land and the stars
  whole: boolean; // the whole sky in one view
  stops: readonly Stop[];
  stopOf: ReadonlyMap<GoalId, number>;
  guests: readonly Guest[];
  xs: ReadonlyMap<GoalId, number>;
  rows: ReadonlyMap<GoalId, number>; // the height of the undated
  radii: ReadonlyMap<GoalId, number>;
  dated: Readonly<{ top: number; month: number }>; // the heights of a year or more ahead, and of a month
}>;

export const isPhone = ({ w }: Size) => w < 640;
/** How wide the page of every star is beside the sky, which stays as wide as a tablet; 0 where there is no room for both. */
export const sheetOf = ({ w }: Size) => (w < 1000 ? 0 : Math.round(Math.min(560, w * 0.42, w - 640)));
/** A window can have no size for a moment, when it is opened or minimised: nothing can be drawn in it. */
export const hasRoom = ({ w, h }: Size) => w > 0 && h > 0;
const PRESS = 26; // px between two stars seen from afar
const EDGE = 60; // px from the side of the view where a star no longer counts as seen, as in `sightOf`
const MAX_LABEL = { wide: 190, phone: 112 };
const FONT = '"Averia Serif Libre", Georgia, serif';

/** Height of the far shore above the horizon. */
export const ridge = (x: number, scale: number) => {
  const peak = (length: number, shift: number) => 1 - Math.abs(Math.sin(x / (length * scale) + shift));
  return (
    scale *
    (9 +
      24 * peak(270, 0.4) ** 1.6 * (0.6 + 0.4 * Math.sin(x / (700 * scale))) +
      11 * peak(97, 1.3) +
      4 * peak(31, 2.2) +
      1.6 * peak(11, 0))
  );
};

/** Where the words start: on the hill, which is lower once the visit is over. On a phone it is always low, for the valley to be seen. */
export const voiceTop = (size: Size, isOver: boolean) => {
  const { h } = size;
  if (isPhone(size)) return Math.round(Math.max(h * 0.5, h - 210));
  return Math.round(isOver ? h - Math.max(172, h * 0.25) : h - Math.max(216, h * 0.292));
};

/** How much higher the hill of a phone comes for what does not fit on it: the page of a star, one being written, a long sentence. */
export const liftOf = (size: Size) => (isPhone(size) ? voiceTop(size, false) - Math.round(Math.max(size.h * 0.5, size.h - 336)) : 0);

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
/** The edge of the hill you stand on: level under the words, then down to the valley. `x` is on screen, facing a constellation. */
export function crest(size: Size, x: number, isOver = false) {
  const { w: W, h: H } = size;
  const top = voiceTop(size, isOver) - 20;
  if (isPhone(size)) return top + 4 * Math.sin(x / 57) + 2 * Math.sin(x / 19);
  const fall = smooth((x / W - 0.6) / 0.46) ** 0.9 + smooth((-x / W - 0.02) / 0.3);
  return top + 7 * Math.sin(x / 170 + 0.6) + 3 * Math.sin(x / 61) + (H + 60 - top) * fall;
}

let pen: CanvasRenderingContext2D | undefined;
function widthOf(text: string, px: number, weight = 300) {
  pen ??= document.createElement("canvas").getContext("2d")!; // at the first title: the tests have no page
  pen.font = `${weight} ${px}px ${FONT}`;
  return pen.measureText(text).width;
}
/** The lines of a title, none wider than `max`. */
function wrap(text: string, px: number, max: number, weight: number) {
  const lines: string[] = [];
  for (let word of text.split(" ")) {
    // One endless word is cut, so that it never pushes the others away.
    while (widthOf(word, px, weight) > max) {
      let cut = word.length - 1;
      while (cut > 1 && widthOf(word.slice(0, cut), px, weight) > max) cut--;
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const last = lines.at(-1);
    if (last !== undefined && widthOf(`${last} ${word}`, px, weight) <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

const weightOf = (goal: Goal) => (goal.parentIds.length === 0 ? 700 : 300);

/** The day a star is looked at: an achieved or failed one stopped moving that day. */
const dayFor = (goal: Goal, day: number, today: IsoDate) =>
  goal.done || goal.failed ? Math.min(day, daysUntil(goal.doneOn ?? goal.markedOn ?? today, today)) : day;

const MONTH = 30;
/** The height of a star whose day comes in `days`: the last month takes the lower half of the sky, and today is on the shore. */
const heightIn = ({ dated: { top, month } }: Plan, days: number, ground: number) =>
  days <= MONTH
    ? ground - (days / MONTH) * (ground - month)
    : month - Math.min(1, (days - MONTH) / (365 - MONTH)) ** 0.7 * (month - top);

/** `day` counts from today, and may be a fraction while time passes. */
export function heightOf(plan: Plan, goal: Goal, day: number, today: IsoDate): number {
  if (!goal.due) return plan.rows.get(goal.id)!;
  const left = daysUntil(goal.due, today) - dayFor(goal, day, today);
  const shore = plan.horizon - ridge(plan.xs.get(goal.id)!, plan.scale);
  const rest = shore - plan.radii.get(goal.id)! - 2; // it touches the shore that day, and sinks the day after, but for the top of its light
  if (left >= 0) return heightIn(plan, left, rest);
  return goal.done || goal.failed ? rest - 4 : rest + (shore - plan.radii.get(goal.id)! * 0.3 - rest) * Math.min(1, -left);
}

/** The main stars, those linked to each other side by side. */
function rootsOf(sky: Sky) {
  const seen = new Set<GoalId>();
  const roots: Goal[] = [];
  for (const goal of sky) {
    if (seen.has(goal.id)) continue;
    const members = constellationOf(sky, goal.id);
    for (const other of sky)
      if (members.has(other.id)) {
        seen.add(other.id);
        if (other.parentIds.length === 0) roots.push(other);
      }
  }
  return roots;
}

type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) > 0 &&
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) > 0;
/** Whether the link from `a` to `b` goes through the box. */
function crosses(a: Spot, b: Spot, box: Box) {
  let [from, to] = [0, 1];
  for (const [p, d, lo, hi] of [
    [a.x, b.x - a.x, box.x, box.x + box.w],
    [a.y, b.y - a.y, box.y, box.y + box.h],
  ] as const) {
    if (d === 0) {
      if (p < lo || p > hi) return false;
      continue;
    }
    const [s, t] = [(lo - p) / d, (hi - p) / d];
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  return from < to;
}

/** A main star that nothing helps: on a phone, they are all told together, after the constellations. */
export const isLone = (sky: Sky, root: Goal) => !sky.some((g) => g.parentIds.includes(root.id));

/** How a star grows with the number of its sub-goals. Its drawing only follows by half (`radii`). */
function girthsOf(sky: Sky): ReadonlyMap<GoalId, number> {
  const children = new Map<GoalId, number>();
  for (const { parentIds } of sky) for (const id of parentIds) children.set(id, (children.get(id) ?? 0) + 1);
  return new Map(sky.map(({ id }) => [id, Math.min(3, 1 + 0.1 * (children.get(id) ?? 0))]));
}

/** Lays the sky out in a view of this size: one constellation after the other, or the whole of it at once. */
export function planSky(sky: Sky, size: Size, whole: boolean): Plan {
  const phone = isPhone(size);
  const { w: W, h: H } = size;
  // On a tall phone, the valley keeps to the depth it is drawn for, and the sky takes the rest.
  const horizon = Math.round(phone ? Math.max(H * 0.44, voiceTop(size, false) - 220) : H * (0.54 + 0.02 * Math.min(1, Math.max(0, (H - 675) / 140))));
  const tall = phone ? 1 : Math.min(1.15, Math.max(0.7, H / 815)); // a low window gets a smaller land
  const scale = (whole ? (phone ? 0.42 : 0.62) : phone ? 0.72 : 1) * tall;
  const starScale = whole ? (phone ? 0.66 : 0.8) : phone ? 0.85 : 1;
  const girths = girthsOf(sky);
  const byId = new Map(sky.map((goal) => [goal.id, goal]));
  const childrenOf = Map.groupBy(
    sky.filter((g) => g.parentIds.length > 0),
    (g) => g.parentIds[0]!,
  );

  // Columns: a tree per main star, its leaves side by side and each parent among its sub-goals.
  const inOrder = rootsOf(sky);
  const roots = phone ? inOrder.toSorted((a, b) => Number(isLone(sky, a)) - Number(isLone(sky, b))) : inOrder;
  const stopIndex = new Map(roots.map((root, i) => [root.id, i]));
  const rootOf = (goal: Goal): GoalId => (goal.parentIds[0] ? rootOf(byId.get(goal.parentIds[0])!) : goal.id);
  const stopOf = new Map(sky.map((goal) => [goal.id, stopIndex.get(rootOf(goal))!]));
  const columns = new Map<GoalId, number>();
  const depths = new Map<GoalId, number>();
  const spans = roots.map((root, stop) => {
    let next = 0;
    // A star that also serves another stop stands on that side.
    const lean = (goal: Goal): number => {
      const own = goal.parentIds.map((id) => stopOf.get(id)! - stop);
      return Math.sign(own.find((side) => side !== 0) ?? 0) || (childrenOf.get(goal.id) ?? []).map(lean).find(Boolean) || 0;
    };
    const seat = (goal: Goal, depth: number): number => {
      depths.set(goal.id, depth);
      const kids = (childrenOf.get(goal.id) ?? []).toSorted((a, b) => lean(a) - lean(b));
      const places = kids.map((kid) => seat(kid, depth + 1));
      const mean = places.reduce((a, b) => a + b, 0) / places.length;
      const column = places.length === 0 ? next++ : places.length === 1 ? mean + 0.75 : mean + (places.length % 2 ? 0.16 : 0);
      if (places.length === 1) next = Math.max(next, column + 0.6);
      columns.set(goal.id, column);
      return column;
    };
    seat(root, 0);
    return next; // how many columns it takes
  });

  // A shared star is shown again on the side where it really is.
  const guests: Omit<Guest, "x">[] = [];
  if (!whole)
    for (const goal of sky) {
      const mine = stopOf.get(goal.id)!;
      for (const [stop, ids] of Map.groupBy(goal.parentIds, (id) => stopOf.get(id)!))
        if (stop !== mine) guests.push({ key: `${goal.id}-${stop}`, goal, stop, parentIds: ids });
    }
  const sides = roots.map((_, i) => ({
    left: guests.some((g) => g.stop === i && stopOf.get(g.goal.id)! < i) ? 0.9 : 0,
    right: guests.some((g) => g.stop === i && stopOf.get(g.goal.id)! > i) ? 0.9 : 0,
  }));

  const minColumn = phone ? 54 : 126; // narrower, two titles of a same row would touch
  const pad = whole ? 4 : phone ? 6 : 60;
  const edge = whole ? (phone ? 4 : 44) : 0;
  const spread = spans.map((span, i) => span + sides[i]!.left + sides[i]!.right);
  const weights = spread.map((span) => Math.max(phone ? 2.9 : 1.7, span));
  const weightSum = weights.reduce((a, b) => a + b, 0);
  let x0 = edge;
  let wasLone = false;
  let hill = -1;
  const stops = roots.map((root, i): Stop => {
    const w = whole ? ((W - 2 * edge) * weights[i]!) / weightSum : Math.max(W, spread[i]! * minColumn + 2 * pad);
    const goals = sky.filter((g) => stopOf.get(g.id) === i);
    // Stars without links share the view with their neighbours, instead of one empty sky each: their views overlap.
    const isAlone = !whole && goals.length === 1;
    if (isAlone && wasLone) x0 += (phone ? 132 : 250) - W;
    else hill++;
    wasLone = isAlone;
    const title = whole || phone ? MAX_LABEL.wide : Math.min(MAX_LABEL.wide, ((w - 2 * pad) / spread[i]!) * 1.2);
    const stop = { root, goals, x0, w, centre: x0 + w / 2, wrap: title, hill };
    x0 += w;
    return stop;
  });
  const placeOf = (i: number, column: number) => {
    const { x0: left, w } = stops[i]!;
    const step = (w - 2 * pad) / Math.max(whole ? 1 : phone ? 1 : 2.4, spread[i]!);
    const free = w - 2 * pad - step * spread[i]!;
    const nudge = (chance(column * 7 + i * 13 + 3) - 0.5) * step * (phone ? 0.08 : 0.16);
    return left + pad + free / 2 + (column + sides[i]!.left + 0.5) * step + nudge;
  };
  const xs = new Map(sky.map((goal) => [goal.id, placeOf(stopOf.get(goal.id)!, columns.get(goal.id)!)]));
  const seated = guests.map((guest): Guest => ({
    ...guest,
    x: placeOf(guest.stop, stopOf.get(guest.goal.id)! > guest.stop ? spans[guest.stop]! - 0.1 : -0.8),
  }));

  // Rows of the undated: the deepest at the top. Crowded rows alternate between two levels.
  const levelsOf = stops.map(({ goals }) => {
    const undated = goals.filter((g) => !g.due);
    return [...Map.groupBy(undated, (g) => depths.get(g.id)!).entries()]
      .toSorted(([a], [b]) => b - a)
      .flatMap(([, row]) => {
        const sorted = row.toSorted((a, b) => xs.get(a.id)! - xs.get(b.id)!);
        const tight =
          !whole && sorted.some((g, at) => at > 0 && xs.get(g.id)! - xs.get(sorted[at - 1]!.id)! < MAX_LABEL.wide * 0.95);
        return tight ? [sorted.filter((_, at) => at % 2 === 1), sorted.filter((_, at) => at % 2 === 0)] : [sorted];
      })
      .filter((level) => level.length > 0);
  });
  // With few dates or many levels, the undated take more of the height; the dates keep their scale in what is left.
  const top = phone ? 88 : Math.max(88, horizon * 0.205);
  const usual = horizon * (phone ? 0.46 : 0.45);
  const few = Math.max(0, 1 - sky.filter((g) => g.due).length / (0.2 * sky.length));
  const most = Math.max(0, ...levelsOf.map((levels) => levels.length));
  const bottom = Math.min(horizon * 0.78, Math.max(usual + few * horizon * 0.3, top + (most - 1) * 30));
  const rows = new Map<GoalId, number>();
  for (const [i, levels] of levelsOf.entries()) {
    const gap = Math.min((bottom - top) / Math.max(1, levels.length - 1), phone ? 58 : 104);
    const start = top + (bottom - top - gap * (levels.length - 1)) * (0.3 * (1 - few) + few * ((i * 0.618 + 0.3) % 1)); // the golden ratio: no two neighbours at the same height
    for (const [level, row] of levels.entries())
      for (const [at, goal] of row.entries()) {
        const wild = (chance(i * 31 + level * 7 + at * 3 + 1) - 0.5) * (phone ? 6 : Math.min(54, gap * 0.55));
        const y = start + level * gap + (whole ? wild * 1.4 : wild);
        rows.set(goal.id, y < top ? Math.min(bottom, 2 * top - y) : y); // folded back rather than cut, or they would stand in line
      }
  }
  // From afar, two stars of about the same height keep room for a press on each, and none is pushed out of the view.
  if (whole)
    for (let round = 0; round < 20; round++) {
      for (const [i, a] of sky.entries())
        for (const b of sky.slice(i + 1)) {
          if (!a.due !== !b.due || (!a.due && Math.abs(rows.get(a.id)! - rows.get(b.id)!) > PRESS)) continue;
          const by = xs.get(b.id)! - xs.get(a.id)!;
          const lack = (PRESS + 0.5 - Math.abs(by)) / 2;
          if (lack <= 0) continue;
          xs.set(a.id, xs.get(a.id)! - lack * (by < 0 ? -1 : 1));
          xs.set(b.id, xs.get(b.id)! + lack * (by < 0 ? -1 : 1));
        }
      for (const [id, x] of xs) xs.set(id, Math.min(Math.max(x, PRESS / 2), W - PRESS / 2));
    }
  // A crowded sky seen from afar: the sub-goals are drawn smaller.
  const dense = whole ? Math.min(1, Math.max(0.62, (W - 2 * edge) / weightSum / 44)) : 1;
  const radii = new Map(
    sky.map(({ id, parentIds }) => [
      id,
      6.4 * starScale * (1 + (girths.get(id)! - 1) * 0.55) * (parentIds.length === 0 ? 1.45 * Math.sqrt(dense) : dense),
    ]),
  );
  const dated = { top: bottom + (phone ? 6 : 4), month: bottom + (horizon - bottom) * (phone ? 0.26 : 0.2273) };
  return {
    size,
    width: Math.max(W, x0 + edge),
    horizon,
    scale,
    whole,
    stops,
    stopOf,
    guests: seated,
    xs,
    rows,
    radii,
    dated,
  };
}

/** The stars of a constellation wider than the view that are out of it: on the left, then on the right, the nearest first. */
export function outOfView({ size, whole, stops, stopOf, xs, guests }: Plan, cam: number) {
  const wide = whole ? -1 : stops.findIndex(({ x0, w }) => w > size.w && cam >= x0 && cam < x0 + w);
  const stars = [
    ...[...xs].map(([id, x]) => ({ key: id, id, x, stop: stopOf.get(id)! })),
    ...guests.map(({ key, goal, x, stop }) => ({ key, id: goal.id, x, stop })),
  ].filter(({ stop }) => stop === wide);
  const beyond = (side: -1 | 1) =>
    stars.filter(({ x }) => (x - cam) * side > size.w / 2 - EDGE).toSorted((a, b) => (a.x - b.x) * side);
  return [beyond(-1), beyond(1)] as const;
}

/** What `placeNames` needs of a star. */
export type Named = Readonly<{
  key: string;
  goal: Goal;
  x: number;
  y: number;
  stop: number;
  note: string;
  isNamed: boolean;
  clear?: number; // the room of what turns around it, in px
}>;

/** Titles: each takes the side with the fewest links, and never the place of another title. */
export function placeNames(plan: Plan, items: readonly Named[], links: readonly (readonly [Spot, Spot])[]): Map<string, Label> {
  const { size, whole, stops, scale, horizon, radii } = plan;
  const phone = isPhone(size);
  const px = phone ? 13 : 15;
  const lineHeight = phone ? 16 : 18;
  const labels = new Map<string, Label>();
  const boxes = new Map<string, Box>();
  // On a phone, the whole sky has no room for every name: the main stars choose first, and a name that is not shown takes no place.
  const isScarce = whole && phone;
  const isMain = ({ goal }: Named) => isScarce && goal.parentIds.length === 0;
  const order = items.toSorted(
    (a, b) => Number(b.isNamed) - Number(a.isNamed) || Number(isMain(b)) - Number(isMain(a)) || b.y - a.y,
  );
  const texts = new Map(
    items.map(({ key, goal, note, stop }) => {
      const weight = weightOf(goal);
      let lines = wrap(goal.title, px, phone ? (whole ? 84 : MAX_LABEL.phone) : stops[stop]!.wrap, weight);
      // The whole title is one tap away, in the sentence.
      const most = whole ? 3 : 2;
      if (phone && lines.length > most) lines = [...lines.slice(0, most - 1), `${lines[most - 1]!.replace(/\W*\w{0,2}$/, "")}…`];
      return [
        key,
        {
          lines,
          w: Math.ceil(Math.max(...lines.map((line) => widthOf(line, px, weight)), note ? widthOf(note, 13) : 0)) + 4,
          h: lines.length * lineHeight + (note ? 17 : 0),
        },
      ];
    }),
  );
  // Several rounds: a name placed later can make an earlier one move.
  for (const _ of [1, 2, 3, 4])
    for (const { key, goal, x, y, stop: at, isNamed, clear = 0 } of order) {
      const r = Math.max(radii.get(goal.id)!, clear * 0.8);
      const { x0, w: room } = stops[at]!;
      const { lines, w, h } = texts.get(key)!;
      const [from, to] = whole ? [6, size.w - 6] : [x0 + 8, x0 + room - 8];
      const left = Math.min(Math.max(-w / 2, from - x), to - w - x);
      const near = Math.max(radii.get(goal.id)! * 2.4 + 1, clear); // clear of the rays it has once lit
      const high = y < plan.dated.top;
      const options: [dx: number, dy: number, align: Label["align"], cost: number, lead?: Label["lead"]][] = [
        [left, -near - h, "center", high ? 0 : 0.6],
        [left, near, "center", high ? 0.8 : 0],
        [r + 9, -h / 2, "left", 1.1],
        [-r - 9 - w, -h / 2, "right", 1.1],
        [r + 2, r * 0.6 + 1, "left", 1],
        [-r - 2 - w, r * 0.6 + 1, "right", 1],
        [r + 2, -r * 0.6 - 1 - h, "left", 0.9],
        [-r - 2 - w, -r * 0.6 - 1 - h, "right", 0.9],
        // Several stars on the shore: the names stand in rows, each at the end of a thin line.
        ...[1, 2, 3, 4].flatMap((row): typeof options => [
          [left, -near - h - row * 30, "center", 3 + row, [-near - row * 30, row * 30]],
          [left, near + row * 30, "center", 3.5 + row, [near, row * 30]],
        ]),
      ];
      // Only what stands across one of these places can be in the way.
      const [least, most] = [x + Math.min(...options.map(([dx]) => dx)), x + Math.max(...options.map(([dx]) => dx)) + w];
      const isNear = (from: number, to: number) => to >= least && from <= most;
      const nearLinks = links.filter(([a, b]) => isNear(Math.min(a.x, b.x), Math.max(a.x, b.x)));
      const inTheWay = items.flatMap((other): Box[] => {
        if (other.key === key) return [];
        const star = { x: other.x - 10, y: other.y - 10, w: 20, h: 20 }; // a name would take the press meant for it
        const name = other.isNamed || !isNamed ? boxes.get(other.key) : undefined;
        return [star, ...(name ? [{ ...name, x: name.x - 6, w: name.w + 12 }] : [])].filter((box) => isNear(box.x, box.x + box.w));
      });
      let best = Infinity;
      for (const [dx, dy, align, taste, lead] of options) {
        if (taste >= best) continue; // the rest only adds to it
        const box = { x: x + dx, y: y + dy, w, h };
        let cost = taste;
        for (const [a, b] of nearLinks) if (crosses(a, b, box)) cost += whole ? 1.5 : 3;
        if (cost >= best) continue;
        for (const other of inTheWay) if (overlap(box, other)) cost += 40;
        if (
          box.x < from - 4 ||
          box.x + w > to + 4 ||
          box.y < (phone ? 48 : whole ? 56 : 44) ||
          box.y + h > voiceTop(size, whole) - (isScarce ? 50 : 24)
        )
          cost += 60; // on a phone, the telescope stands on the hill
        // A name lies on the sky or on the water, not across the shore.
        const shore = horizon - ridge(x, scale);
        if (box.y > shore - 2) cost += phone ? 4 : 1.6; // the ground is busy
        if (box.y < shore - 2 && box.y + h > shore + 6) cost += 8;
        if (cost < best) {
          best = cost;
          labels.set(key, { dx, dy, w, lines, align, lead, isCrowded: cost >= 40 });
          if (isScarce && cost >= 40) boxes.delete(key);
          else boxes.set(key, box);
        }
      }
    }
  return labels;
}
