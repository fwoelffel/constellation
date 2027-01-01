// One look, piece after piece: `make.mjs` opens this page and asks for each.
import { afloat, BROOK, brookScene, FAR, farShore, glenScene, hillScene, MEADOW, meadowScene, shoreline, slots, clearing, stands, streams, trees } from "./valley.js";
import * as T from "three";
import { group, mesh, soil } from "./kit.js";
import { lampM } from "./homes.js";
import { THINGS, waiting } from "./things.js";
import { canvasOf, finish, round, shoot, tone } from "./render.js";
import { C, cl, EYE, F, G, HOR, mix, NIGHT, reseed, SEASON, ss } from "./look.js";

const S = 2;
/** The sky above the lake. */
const HAZE = NIGHT ? "#3f7474" : "#f5e9d2";
const passes = +(new URLSearchParams(location.search).get("passes") ?? 96);
/** Side by side, for shadows as fine all along. */
async function wide(things, { x, y, w, h, tile = 500, far, reach }) {
  const all = { data: new Float32Array(w * S * h * S * 4), w: w * S, h: h * S };
  for (let from = 0; from < w; from += tile) {
    const part = Math.min(tile, w - from),
      u = x + from + part / 2,
      one = await shoot(things, { x: x + from, y, w: part, h, scale: S, passes, aim: [((u - 720) / 881) * far, far, reach] });
    for (let j = 0; j < one.h; j++) all.data.set(one.data.subarray(j * one.w * 4, (j + 1) * one.w * 4), (j * all.w + from * S) * 4);
  }
  return all;
}
/** The light of the sky, under the lake: it shows through the water. Softly from the horizon, or it would draw a line between the hills. */
const under = (w, h, top) => {
  const all = { data: new Float32Array(w * S * h * S * 4), w: w * S, h: h * S };
  for (let n = 0; n < w * S * h * S; n++) {
    const a = ss(HOR, HOR + 30, top + ((n / all.w) | 0) / S);
    all.data.set([...C(HAZE).toArray().map((v) => v * a), a], n * 4);
  }
  return all;
};
const over = (front, back) => {
  for (let n = 0; n < front.data.length; n += 4) {
    const a = 1 - front.data[n + 3];
    for (let k = 0; k < 4; k++) front.data[n + k] += back.data[n + k] * a;
  }
  return front;
};
const PIECES = {
  far: async () =>
    round(
      finish(over(await wide(farShore(), { x: 0, y: 376, w: FAR + 100, h: 224, tile: 900, far: 700, reach: 400 }), under(FAR + 100, 224, 376))),
      100 * S,
    ),
  meadow: async () =>
    round(
      finish(
        over(await wide(meadowScene(), { x: 0, y: 516, w: MEADOW + 100, h: 224, far: 190, reach: 150 }), under(MEADOW + 100, 224, 516)),
        (_, y) => ss(516, 526, 516 + y / S) * ss(740, 700, 516 + y / S),
      ),
      100 * S,
    ),
  glen: async () =>
    finish(over(await wide(glenScene(), { x: 900, y: 516, w: 740, h: 354, tile: 740, far: 140, reach: 150 }), under(740, 354, 516)), (x, y) => {
      const u = 900 + x / S,
        v = 516 + y / S;
      return ss(516, 526, v) * ss(905, 1005, u + 26 * Math.sin(v / 17)) * ss(1636, 1560, u + 14 * Math.sin(v / 13));
    }),
  // The hill under the words, level and going round: the app bends it.
  hill: async () =>
    round(
      finish(await wide(hillScene(), { x: 0, y: 574, w: 820, h: 300, tile: 820, far: 9, reach: 16 }), (_, y) => ss(300, 240, y / S)),
      100 * S,
    ),
  // A stream from the lake, where a bridge has no river to cross.
  brook: async () =>
    finish(await wide(brookScene(), { x: 640, y: 546, w: 160, h: 186, tile: 160, far: 150, reach: 60 }), (x, y) => {
      const { at, half } = BROOK(546 + y / S);
      return ss(2.1, 1.5, Math.abs(640 + x / S - at) / half) * ss(732, 690, 546 + y / S);
    }),
  clouds: () => clouds(),
};
/** Long veils over the sky, in the colour it has above the lake. */
function clouds() {
  const [w, h] = [720, 241],
    image = new ImageData(w, h),
    tint = C(HAZE).convertLinearToSRGB();
  const spot = (x, y) => {
    const s = Math.sin(x * 12.9 + y * 78.2) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)],
      [f, g] = [ss(0, 1, x - i), ss(0, 1, y - j)];
    return (spot(i, j) * (1 - f) + spot(i + 1, j) * f) * (1 - g) + (spot(i, j + 1) * (1 - f) + spot(i + 1, j + 1) * f) * g;
  };
  const at = (u, v) => noise(u * 3, v * 13) * 0.6 + noise(u * 8, v * 30) * 0.4;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [x / w, 1 - y / h],
        k = ss(0.8, 1, u),
        f = at(u, 0.44 + v * 0.56) * (1 - k) + at(u - 1, 0.44 + v * 0.56) * k;
      image.data.set(
        [tint.r * 255, tint.g * 255, tint.b * 255, 255 * ss(0.5, 0.85, f) * (NIGHT ? 0.2 : 0.55) * ss(1, 0.1, v) * ss(0, 0.05, v)],
        (y * w + x) * 4,
      );
    }
  return image;
}

/* ---------- the things ---------- */
const [warm, meadow] = [
  [1, 0.76, 0.42],
  (y) => {
    const m = mesh(new T.PlaneGeometry(400, 400, 40, 40).rotateX(-1.5708), mix(G.g1, G.g2, 0.4).getHex(), 0, y, -100, soil);
    m.castShadow = false;
    return m;
  },
];
const ghosts = new Map(
  [T.FrontSide, T.BackSide, T.DoubleSide].map((side) => [side, new T.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false })]),
);
const isOff = (o) =>
  o.traverse((x) => {
    if (x.isLight) x.intensity = 0;
    if (x.material === lampM) x.material = new T.MeshBasicMaterial({ color: NIGHT ? "#1d3a3f" : "#51606a" });
  });
/** A thing cut out, with its shadow on the grass around it, or the light of its lamp. */
async function cut(name, state) {
  const { d, scale, make, isBare, lift = 0 } = THINGS[name],
    build = () => {
      reseed(name.length * 31 + name.charCodeAt(0));
      const o = group(make());
      o.position.set(0, lift, -d);
      o.updateMatrixWorld(true);
      return o;
    };
  const thing = build(),
    all = new T.Box3().setFromObject(thing),
    px = F / d,
    foot = HOR + ((EYE - lift) * F) / d,
    around = 0.9 * (all.max.y - all.min.y) * px;
  const [x, w] = [Math.floor(720 + all.min.x * px * 1.12 - around - 8), 0],
    right = Math.ceil(720 + all.max.x * px * 1.12 + around + 8),
    y = Math.floor(HOR + ((EYE - all.max.y) * F) / (d + 8) - 14),
    bottom = Math.ceil(foot + Math.max(12, around * 0.6)) + w;
  const view = { x, y, w: right - x, h: bottom - y, scale, passes, aim: [0, d, d < 20 ? 6 : 30] };
  if (state === "waiting") waiting(thing, view.w, view.h, scale);
  else if (state !== "on") isOff(thing);
  const floor = meadow(lift);
  floor.material = new T.MeshBasicMaterial({ colorWrite: false });
  const object = await shoot([thing, floor], view),
    shade = build();
  shade.traverse((o) => {
    if (o.material) o.material = ghosts.get(o.material.side);
  });
  if (state !== "on") isOff(shade);
  const [under, bare] = isBare ? [] : [await shoot([shade, meadow(lift)], view), await shoot([meadow(lift)], view)];
  const out = new ImageData(object.w, object.h),
    box = [1e9, 1e9, 0, 0];
  for (let i = 0; i < object.w * object.h; i++) {
    const cover = cl(object.data[i * 4 + 3]),
      color = cover > 0.004 ? tone([0, 1, 2].map((k) => object.data[i * 4 + k] / cover)) : [0, 0, 0];
    let [a, on] = [0, [0, 0, 0]];
    if (under && under.data[i * 4 + 3] > 0.5) {
      const [p, q] = [under, bare].map((one) => tone([0, 1, 2].map((k) => one.data[i * 4 + k])));
      if (p[0] > q[0] + 0.02) [a, on] = [cl((p[0] - q[0]) / (warm[0] - q[0])), warm];
      else a = (1 - cl(p[1] / q[1])) * (state === "waiting" ? 0.55 : 1);
      if (a < 0.02) a = 0;
    }
    const alpha = cover + a * (1 - cover);
    if (alpha < 0.012) continue;
    for (let k = 0; k < 3; k++) out.data[i * 4 + k] = (255 * (color[k] * cover + on[k] * a * (1 - cover))) / alpha;
    out.data[i * 4 + 3] = 255 * alpha;
    const [u, v] = [i % object.w, (i / object.w) | 0];
    if (alpha > 0.03) {
      box[0] = Math.min(box[0], u);
      box[1] = Math.min(box[1], v);
      box[2] = Math.max(box[2], u + 1);
      box[3] = Math.max(box[3], v + 1);
    }
  }
  const [l, t, r, b] = box;
  return {
    name: state === "on" ? `${name}-on` : name,
    image: createCrop(canvasOf(out), l, t, r - l, b - t),
    at: [(720 - x) * scale - l, (foot - y) * scale - t],
    metre: px * scale,
  };
}
const createCrop = (from, x, y, w, h) => {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  c.getContext("2d").drawImage(from, -x, -y);
  return c;
};
const LAMPS = ["lantern", "house", "farm", "mill", "cottage", "observatory", "jetty", "bench", "scope"],
  HILL = ["scope", "bench", "lantern", "posts", "umbels", "boulder", "cat"];
/** All the things of a look on one sheet, and where each is on it: its box, its foot, and how many pixels a metre takes. */
window.sheet = async (isWaiting, only) => {
  const names = Object.keys(THINGS).filter(
      (name) =>
        (!only || only.includes(name)) &&
        (isWaiting ? !HILL.includes(name) && name !== "heron" && !THINGS[name].isOnly : (THINGS[name].isOnly ?? SEASON) === SEASON),
    ),
    cuts = [];
  for (const name of names) {
    cuts.push(await cut(name, isWaiting ? "waiting" : "off"));
    if (NIGHT && !isWaiting && LAMPS.includes(name)) cuts.push(await cut(name, "on"));
  }
  const [W2, gap] = [2048, 4],
    places = {};
  let [x, y, row] = [gap, gap, 0];
  for (const one of cuts.toSorted((a, b) => b.image.height - a.image.height)) {
    const { width: w, height: h } = one.image;
    if (x + w + gap > W2) {
      x = gap;
      y += row + gap;
      row = 0;
    }
    places[one.name] = [x, y, w, h, ...one.at.map(Math.round), Math.round(one.metre * 100) / 100];
    x += w + gap;
    row = Math.max(row, h);
  }
  const c = Object.assign(document.createElement("canvas"), { width: W2, height: y + row + gap }),
    pen = c.getContext("2d");
  for (const one of cuts) pen.drawImage(one.image, places[one.name][0], places[one.name][1]);
  return { url: c.toDataURL("image/png"), places, size: [c.width, c.height] };
};
/** The same places, each told once. */
const joined = (parts) =>
  parts
    .toSorted((a, b) => a[0] - b[0])
    .reduce((all, [from, to]) => {
      const last = all.at(-1);
      if (last && from <= last[1]) last[1] = Math.max(last[1], to);
      else all.push([from, to]);
      return all;
    }, []);
/** How far each thing goes from its foot, at ten units a metre: to the left, to the right, up and down on the ground, and how high it is. */
const sizes = () =>
  Object.fromEntries(
    Object.entries(THINGS)
      .filter(([name, { isOnly }]) => !isOnly && !HILL.includes(name) && name !== "heron" && name !== "sails")
      .map(([name, { d, make }]) => {
        reseed(name.length * 31 + name.charCodeAt(0));
        const { min, max } = new T.Box3().setFromObject(group(make())),
          flat = EYE / d; // how the ground is seen there
        return [name, [-min.x, max.x, -min.z * flat, max.z * flat, max.y].map((v) => Math.round(v * 10))];
      }),
  );
window.ground = () => {
  for (const list of [trees.meadow, trees.glen, stands.meadow, stands.glen, afloat]) list.length = 0; // a picture drawn on this page has already told them
  reseed("meadow".length);
  meadowScene();
  reseed("glen".length);
  glenScene();
  return { shoreline: shoreline(20), slots, clearing, trees: { meadow: joined(trees.meadow), glen: joined(trees.glen) }, stands, afloat, streams, sizes: sizes() };
};
/** A ground, and by night what no star has lit of it: the same in the dark, half as fine. */
window.make = async (name) => {
  reseed(name.length);
  const lit = canvasOf(await PIECES[name]()),
    all = { [name]: lit.toDataURL("image/png") };
  if (!NIGHT || name === "hill" || name === "clouds") return all;
  const dark = Object.assign(document.createElement("canvas"), { width: lit.width / 2, height: lit.height / 2 }),
    pen = dark.getContext("2d");
  pen.filter = "brightness(0.4) saturate(0.75)";
  pen.imageSmoothingQuality = "high";
  pen.drawImage(lit, 0, 0, dark.width, dark.height);
  return { ...all, [`${name}-dark`]: dark.toDataURL("image/png") };
};
window.ready = true;
