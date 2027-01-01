// What each star brings, and what stands on the hill: apart from the ground, so that the app can put it where its star is.
import * as T from "three";
import { AUTUMN, C, cl, GREENS, NIGHT, ORCHARD, PINKS, rnd, rr, tones, V, WINTER } from "./look.js";
import { bake, ball, beam, box, group, jit, leafy, limb, mesh, painted } from "./kit.js";
import { birch, bole, broad, bush, crown, fern, fir, flower, fruit, plant, rock, slim, sprig, tier, tuft } from "./plants.js";
import { boards, boat, bridge, cabin, cat, deck, glow, hay, house, lampM, mill, rail, slope, wall, win } from "./homes.js";

const at = (o, x, z = 0, s = 1, ry = 0, y = 0) => {
  o.position.set(x, y, z);
  o.scale.multiplyScalar(s);
  o.rotation.y = ry;
  return o;
};
/** A few tufts, ferns and flowers at the foot of something, `w` and `d` metres around it. */
const foot = (w, d, n = 10) =>
  Array.from({ length: WINTER ? Math.round(n / 3) : n }, (_, i) => {
    const a = (i / n) * 6.283 + rr(-0.2, 0.2),
      k = rnd(),
      o =
        WINTER || k < 0.55 ? tuft(rr(0.4, 0.7), 8) : k < 0.8 ? new T.Mesh(fern(), leafy) : flower(["#fff7e2", "#ffd45c", "#f08c8c"][(rnd() * 3) | 0]);
    o.castShadow = true;
    return at(o, Math.cos(a) * w * rr(0.95, 1.1), Math.sin(a) * d * rr(0.95, 1.1));
  });
const scaled = (o, s) => {
  o.scale.multiplyScalar(s);
  return o;
};

const observatory = () => {
  const b = new T.Group(),
    R = 2.9,
    n = 26,
    H = 3.3; // boards round a drum, and a dome open on the sky
  b.add(
    mesh(new T.CylinderGeometry(R + 0.35, R + 0.6, 0.7, 14).translate(0, 0.25, 0), "#8d857b"),
    mesh(new T.CylinderGeometry(R - 0.05, R - 0.05, H, 20).translate(0, H / 2 + 0.4, 0), "#5d7681"),
  );
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283,
      m = box((6.283 * R) / n - 0.03, H + rr(0, 0.06), 0.13, jit("#e6d3ae", 0.12), 0, 0.5, R),
      h = group(m);
    h.rotation.y = a;
    b.add(h);
  }
  for (let i = 0; i < 22; i++) {
    const h = group(box(0.9, 0.24, 0.3, jit("#8a5b3a"), 0, H + 0.4, R));
    h.rotation.y = (i / 22) * 6.283;
    b.add(h);
  }
  const top = H + 0.62,
    slit = 2.48,
    dome = new T.Group(),
    out = V(0.62, 0.66, 0.48).normalize(); // it looks up to the right, over the lake
  for (let i = 0; i < 18; i++)
    for (let k = 0; k < 5; k++) {
      const wide = (6.283 - 0.56) / 18,
        step = 1.5708 / 5;
      dome.add(
        mesh(
          new T.SphereGeometry(R + 0.05, 3, 2, slit + 0.28 + i * wide, wide - 0.012, k * step + 0.006, step - 0.012),
          jit(WINTER ? "#e9f0f4" : "#4f7f92", 0.13),
          0,
          0,
          0,
          tiles,
        ),
      );
    }
  dome.add(mesh(new T.SphereGeometry(R - 0.12, 24, 12, 0, 6.283, 0, 1.55), "#26343c"));
  dome.position.y = top;
  b.add(dome);
  const along = (n2) => [out.x * n2, top + out.y * n2, out.z * n2];
  b.add(limb(along(1.2), along(R + 1.15), 0.42, 0.42, "#e9dfc8"), limb(along(R + 1), along(R + 1.6), 0.52, 0.55, "#c9733f"));
  b.add(
    box(1.15, 2.1, 0.2, "#5d3d2c", 0, 0.45, R + 0.02),
    box(1.5, 0.18, 0.34, "#f0dcb8", 0, 2.55, R),
    box(1.9, 0.24, 0.9, jit("#8f8b84"), 0, 0.1, R + 0.7),
    box(2.2, 0.2, 0.8, jit("#8f8b84"), 0, -0.05, R + 1.2),
  );
  for (const a of [-0.75, 0.75, 1.75]) {
    const h = group(win(0.85, 1, 0, 2.15, R + 0.1));
    h.rotation.y = a;
    b.add(h);
  }
  const side = group(
      ...boards(2.6, 2.3, "#c9733f"),
      wall(boards(2.4, 2.3, "#c9733f"), -1.3, -1.2, 1.5708),
      wall(boards(2.4, 2.3, "#c9733f"), 1.3, -1.2, 1.5708),
      win(0.8, 0.9, 0.1, 1.35, 0.1),
    ),
    roof = slope(3.2, 0.9, 3, "#58727c", 1);
  roof.position.set(-1.6, 3.25, -1.1);
  side.add(roof);
  side.position.set(R + 1.1, 0.25, 0.6);
  b.add(side);
  return group(bake(b), ...glow(0, 2.6, R + 2));
};
const tiles = painted({ side: T.DoubleSide }, 0.1, 0.8);

const gate = () => {
  const g = new T.Group(),
    post = (x, h = 1.35) => g.add(box(0.24, h, 0.24, jit("#7d5540"), x, 0, 0)); // a gate between two lengths of fence
  for (const x of [-6.4, -4.5, -2.6, 2.6, 4.5, 6.4]) post(x);
  for (const x of [-1.5, 1.5]) {
    g.add(box(0.36, 2, 0.36, jit("#6d4630"), x, 0, 0), box(0.5, 0.14, 0.5, "#8a5b3a", x, 2, 0));
  }
  for (const s of [-1, 1])
    for (const [a, b] of [
      [1.5, 2.6],
      [2.6, 4.5],
      [4.5, 6.4],
    ])
      for (const h of [0.5, 0.95]) g.add(beam([s * a, h, 0], [s * b, h + rr(-0.05, 0.05), 0], 0.14, "#a9794f"));
  for (const h of [0.35, 0.72, 1.09, 1.42]) g.add(beam([-1.3, h, 0.1], [1.3, h, 0.1], 0.13, "#c08a5a"));
  g.add(
    beam([-1.3, 0.35, 0.18], [1.3, 1.42, 0.18], 0.13, "#c08a5a"),
    box(0.14, 1.3, 0.14, "#a9794f", -1.28, 0.25, 0.1),
    box(0.14, 1.3, 0.14, "#a9794f", 1.28, 0.25, 0.1),
  );
  return bake(g);
};
const hives = () =>
  group(
    ...[
      ["#f0c25a", -2.1, 0.2],
      ["#7fb0b8", 0, -0.2],
      ["#e58c62", 2.1, 0.25],
    ].map(([c, x, r2]) => {
      const g = new T.Group();
      for (const [a, b] of [
        [-0.45, -0.35],
        [0.45, -0.35],
        [-0.45, 0.35],
        [0.45, 0.35],
      ])
        g.add(box(0.12, 0.45, 0.12, "#6d4630", a, 0, b));
      for (let k = 0; k < 3; k++) g.add(box(1.2 - k * 0.04, 0.42, 1, jit(c, 0.1), 0, 0.45 + k * 0.45, 0));
      g.add(
        box(1.45, 0.14, 1.25, WINTER ? "#f5f9fc" : "#f3e7cd", 0, 1.8, 0),
        box(0.5, 0.09, 0.06, "#3b2f28", 0, 0.55, 0.52),
        box(0.6, 0.06, 0.25, "#f3e7cd", 0, 0.47, 0.6),
      );
      return at(bake(g), x, 0, 1.15, r2);
    }),
    ...foot(3.6, 1.6, 12),
  );
const willow = () => {
  const out = [],
    pal = WINTER ? tones("#7d99a6", "#c3d5de", "#ffffff") : AUTUMN ? tones("#8a6a26", "#d8a83c", "#f6dc82") : tones("#2f6b3c", "#7aae4a", "#c6dc6c"); // hanging branches round a crown
  for (let i = 0; i < 64; i++) {
    const a = i * 2.39996,
      ring = Math.sqrt((i + 0.5) / 64),
      R = 2.7 * ring + 0.35,
      top = 6.2 - ring * ring * 1.5,
      len = (2.2 + 2.6 * ring) * rr(0.85, 1.1),
      ca = Math.cos(a),
      sa = Math.sin(a),
      N = V(ca, 0.45, sa).normalize(),
      n = Math.round(len / 0.34);
    for (let k = 0; k < n; k++) {
      const t = k / n,
        r2 = R + 0.45 * Math.sin(t * 2.2),
        y = top - t * len,
        w = 0.36 * (1 - t * 0.35),
        c = pal[Math.round(cl(4.4 - t * 3.6 + rr(-0.8, 0.8), 0, 5))],
        x = ca * r2,
        z = sa * r2,
        sx = -sa * w,
        sz = ca * w;
      out.push([V(x - sx, y, z - sz), N, c], [V(x + sx, y, z + sz), N, c], [V(x + ca * 0.1, y - 0.75, z + sa * 0.1), N, c]);
    }
  }
  const g = plant(bole(0.42, 5.4, 0.3)),
    m = crown([[0.1, 5.7, 0, 2.3, 0.4]], pal, 0.5),
    hang = new T.BufferGeometry();
  for (const [i, k] of [
    [0, "position"],
    [1, "normal"],
    [2, "color"],
  ])
    hang.setAttribute(
      k,
      new T.Float32BufferAttribute(
        out.flatMap((v) => v[i].toArray()),
        3,
      ),
    );
  const h = new T.Mesh(hang, leafy);
  h.castShadow = h.receiveShadow = true;
  g.add(m, h, ...foot(1.6, 1, 6));
  return g;
};
const reeds = () => {
  const g = new T.Group();
  for (let i = 0; i < 9; i++) g.add(at(tuft(rr(1.9, 2.7), 13), rr(-2.6, 2.6), rr(-0.7, 0.7)));
  for (let i = 0; i < 17; i++) {
    const x = rr(-2.6, 2.6),
      z = rr(-0.6, 0.7),
      h = rr(2, 2.9),
      l = rr(-0.25, 0.25);
    g.add(
      limb([x, 0, z], [x + l, h, z], 0.035, 0.025, WINTER ? "#b9a57c" : "#6f8a3c"),
      limb([x + l * 0.86, h - 0.62, z], [x + l, h - 0.08, z], 0.1, 0.09, "#6d4226"),
    );
  }
  g.add(at(rock(0.45), 2.7, 0.7), at(rock(0.3), -2.8, 0.6));
  return g;
};
const flowers = () => {
  const g = new T.Group(),
    cols = WINTER
      ? ["#c9d6dc", "#b9a57c"]
      : AUTUMN
        ? ["#e8b23e", "#c9572a", "#a86a93", "#fff0d8"]
        : ["#fff6e4", "#f7cf5e", "#b98fd0", "#ef7f7a", "#6fa3d8"];
  for (let i = 0; i < 46; i++) {
    const a = rr(0, 6.283),
      q = Math.sqrt(rnd()),
      o = new T.Mesh(sprig(cols[i % cols.length]), leafy);
    o.castShadow = o.receiveShadow = true;
    g.add(at(o, Math.cos(a) * q * 3.8, Math.sin(a) * q * 1.9, rr(1.2, 1.75), rr(0, 6)));
  }
  g.add(at(bush(), -2.9, -1, 0.9), at(bush(), 3, -0.9, 0.8), ...foot(3.9, 1.9, 9));
  return g;
};
const stones = () => {
  const g = group(at(rock(1.15), -0.2, 0), at(rock(0.8), 2.4, 0.4), at(rock(0.65), -2.8, 0.5), at(rock(0.4), 3.9, 0.9));
  for (const [x, z] of [
    [-1.7, 0.9],
    [1.2, 1],
    [3.2, -0.3],
  ])
    g.add(at(tuft(1.5, 12), x, z));
  return g;
};
const jetty = () => {
  const k = new T.Group(),
    j = deck(15, 2.4, 0, 0.5);
  j.rotation.y = 1.5708;
  k.add(j, rail([-1.1, 0, 7], [-1.1, 0, -7.2]), box(0.18, 2.7, 0.18, "#5c3f2e", 1.15, 0, -7.1), box(0.9, 0.12, 0.12, "#5c3f2e", 0.8, 2.5, -7.1));
  const l = new T.Mesh(new T.BoxGeometry(0.34, 0.46, 0.34), lampM);
  l.position.set(0.5, 2.15, -7.1);
  const o = group(bake(k), l, ...glow(0.5, 2.6, -6.4, 40, 14));
  o.position.set(0, 0.5, -7); // low over the water, its legs no longer than that
  o.rotation.y = -0.25;
  return group(o);
};
const sheepAt = (x, z, r2, s = 1) =>
  at(
    group(
      tier(0.62, 0.55, 0.9, 7, "#fbf5e6", rr(0, 6)),
      mesh(new T.SphereGeometry(0.27, 10, 8), "#4a4038", 0.72, 1.05, 0),
      ...[1, -1].map((k) => mesh(new T.SphereGeometry(0.09, 6, 5).scale(1.6, 0.6, 1), "#4a4038", 0.6, 1.2, k * 0.24)),
      ...[
        [-0.3, 0.2],
        [0.3, 0.2],
        [-0.3, -0.2],
        [0.3, -0.2],
      ].map(([a, b]) => box(0.12, 0.6, 0.12, "#4a4038", a, 0, b)),
    ),
    x,
    z,
    s,
    r2,
  );
const poplar = () =>
  plant(
    bole(0.26, 2.4),
    crown(
      [
        [0, 2.6, 0, 1.05, -0.8],
        [0.1, 4.1, 0, 1.15, -0.4],
        [-0.08, 5.6, 0, 1.05, 0],
        [0.05, 7, 0, 0.88, 0.4],
        [0, 8.2, 0, 0.62, 0.8],
      ],
      GREENS[AUTUMN ? 0 : GREENS.length > 2 ? 2 : 0],
      0.46,
    ),
  );

/** The metres each is drawn at: `d` from the camera, and the pixels for one of the page. */
const AFAR = { d: 150, scale: 3 },
  NEAR = { d: 92, scale: 2 },
  ON_HILL = { d: 11, scale: 2, lift: 25.5, isBare: true };
/** The light of the lantern that stands beside. */
const beside = (x, o) => {
  if (!NIGHT) return o;
  const l = new T.PointLight("#ffa848", 0.9, 5, 1.6);
  l.position.set(x, 0.26, 0.65);
  return group(o, l);
};
const wood = "#9a683f",
  iron = "#3b3a38";
export const THINGS = {
  house: { ...NEAR, make: () => at(cabin(), 0, 0, 1.02, -0.45) },
  farm: { ...NEAR, make: () => at(house("#4d6872", "#5f7a84", 5, 7, 3, { trim: "#c9733f" }), 0, 0, 1.1, 0.5) },
  mill: { ...NEAR, make: () => at(mill("tower"), 0, 0, 1, -0.1) },
  cottage: { ...NEAR, make: () => at(house("#566f78", "#d08350", 4.6, 6, 2.8, { lean: 2, side: "#c9733f" }), 0, 0, 1.15, 0.5) },
  observatory: { ...NEAR, make: () => at(observatory(), -0.4, 0, 1.12, -0.15) },
  bridge: { ...AFAR, d: 131, make: () => at(bridge(9.6, 3), 0, 0, 1, 0.12, 0.95) },
  jetty: { ...AFAR, isBare: true, make: jetty },
  stones: { ...AFAR, make: stones },
  firs: { ...AFAR, make: () => group(at(fir(), -2.6, 0.6, 0.92), at(fir(), 0.4, -0.9, 1.1), at(fir(), 2.9, 0.8, 0.8), ...foot(3.8, 1.8, 9)) },
  sheep: {
    ...AFAR,
    make: () =>
      group(sheepAt(-2.6, 0.2, 0.3), sheepAt(-0.5, -0.9, 2.7), sheepAt(1.3, 0.7, -0.3, 1.05), sheepAt(3.1, -0.3, 3.3, 0.7), ...foot(4, 1.7, 8)),
  },
  oak: { ...AFAR, make: () => group(at(broad(1), 0, 0, 1.3), at(bush(), -2.6, 0.8, 0.9), at(bush(), 2.5, 0.5, 0.75), ...foot(2.6, 1.6, 9)) },
  orchard: { ...AFAR, make: () => orchard(ORCHARD) },
  blossom: { ...AFAR, isOnly: "green", make: () => orchard(PINKS) },
  hay: {
    ...AFAR,
    make: () => group(at(hay(), -2.1, 0.4, 1.1, 0.5), at(hay(), 0.6, -0.8, 1.1, 0.1), at(hay(), 2.9, 0.7, 1.05, -0.4), ...foot(3.8, 1.8, 8)),
  },
  reeds: { ...AFAR, make: reeds },
  birches: {
    ...AFAR,
    make: () =>
      group(
        at(birch(), -3.3, 0.4, 0.95),
        at(birch(), -1.1, -0.9, 1.1),
        at(slim(), 1.2, 0.5, 1.02),
        at(birch(), 3.3, -0.5, 1.12),
        ...foot(4, 1.6, 10),
      ),
  },
  gate: { ...AFAR, make: () => group(gate(), ...foot(5.8, 0.6, 10)) },
  poplars: {
    ...AFAR,
    make: () =>
      group(
        at(poplar(), -4.2, 0.2, 0.92),
        at(poplar(), -2.1, -0.4, 1.04),
        at(poplar(), 0, 0.1, 1.1),
        at(poplar(), 2.1, -0.4, 1.02),
        at(poplar(), 4.2, 0.2, 0.95),
        ...foot(4.8, 1.2, 10),
      ),
  },
  boat: { ...AFAR, make: () => group(at(boat("#c4623e"), 0, 0, 1.35, 0.3, 0.05), at(tuft(1.4, 12), -2.9, -0.5), at(rock(0.4), 3.2, 0.4)) },
  willow: { ...AFAR, make: willow },
  flowers: { ...AFAR, make: flowers },
  hives: { ...AFAR, make: hives },
  sails: { ...NEAR, isBare: true, make: () => mill("sails") },
  heron: { ...AFAR, make: () => scaled(heron(), 1.5) },
  scope: { ...ON_HILL, make: () => beside(-0.62, scope()) },
  bench: {
    ...ON_HILL,
    make: () =>
      beside(
        0.69,
        scaled(
          group(
            ...[0, 1, 2].map((i) => box(1.5, 0.12, 0.05, i % 2 ? "#8c5c38" : wood, 0, 0.5 + i * 0.16, 0.06 * -i + 0.2)),
            ...[0, 1, 2].map((i) => box(1.5, 0.045, 0.12, wood, 0, 0.42, -0.02 - i * 0.14)),
            ...[-0.62, 0.62].flatMap((x) => [box(0.07, 0.95, 0.07, "#5d3d28", x, 0, 0.14), box(0.07, 0.42, 0.07, "#5d3d28", x, 0, -0.32)]),
            ...(WINTER ? [box(1.5, 0.05, 0.4, "#f5f9fc", 0, 0.46, -0.16), box(1.5, 0.045, 0.09, "#f5f9fc", 0, 0.945, 0.08)] : []),
          ),
          0.72,
        ),
      ),
  },
  lantern: { ...ON_HILL, make: lantern },
  posts: { ...ON_HILL, make: posts },
  umbels: { ...ON_HILL, make: umbels },
  boulder: {
    ...ON_HILL,
    make: () => scaled(group(at(rock(1), 0, 0), at(new T.Mesh(sprig("#fff6e4"), leafy), -0.95, 0.5, 0.7), at(tuft(0.8, 12), 1.25, 0.35)), 0.5),
  },
  cat: { ...ON_HILL, make: () => scaled(cat(), 0.37) },
};
function orchard(pal) {
  return group(
    ...[
      [-5.6, 1],
      [-0.1, 1.3],
      [5.4, 0.9],
      [-2.9, -2.6],
      [2.8, -2.7],
    ].map(([x, z]) => at(fruit(pal), x, z, rr(0.95, 1.12), rr(0, 6))),
    ...foot(7, 2.6, 12),
  );
}
function heron() {
  const c = NIGHT ? "#8ba3ad" : "#93a7b3",
    w = "#f3f3ee";
  return group(
    limb([0.05, 0.62, 0.05], [0.08, 0, 0.06], 0.022, 0.018, "#b98c4a"),
    limb([0.02, 0.62, -0.05], [-0.02, 0, -0.05], 0.022, 0.018, "#b98c4a"),
    ball(0.19, c, -0.04, 0.78, 0, 1.7, 0.9, 0.85),
    limb([-0.2, 0.8, 0], [-0.5, 0.64, 0], 0.12, 0.03, "#5f7480"),
    limb([0.2, 0.86, 0], [0.3, 1.12, 0], 0.075, 0.05, w),
    limb([0.3, 1.12, 0], [0.2, 1.34, 0], 0.05, 0.045, w),
    ball(0.075, w, 0.24, 1.4, 0, 1.4, 0.9, 0.9),
    limb([0.3, 1.4, 0], [0.62, 1.35, 0], 0.032, 0.008, "#e0a040"),
    limb([0.24, 1.45, 0], [0, 1.4, 0], 0.03, 0.008, "#33424c"),
  );
}
function lantern() {
  const g = group(
    mesh(new T.CylinderGeometry(0.13, 0.15, 0.05, 16), iron, 0, 0.03, 0),
    mesh(new T.ConeGeometry(0.16, 0.13, 16), iron, 0, 0.42, 0),
    mesh(new T.TorusGeometry(0.075, 0.011, 8, 20), iron, 0, 0.52, 0),
    ...[0, 1, 2, 3].map((i) => box(0.016, 0.32, 0.016, iron, Math.cos(i * 1.57 + 0.78) * 0.12, 0.05, Math.sin(i * 1.57 + 0.78) * 0.12)),
  );
  const f = new T.Mesh(
    new T.SphereGeometry(0.07, 14, 12).scale(0.8, 1.4, 0.8),
    new T.MeshBasicMaterial({ color: NIGHT ? C("#ffd080").multiplyScalar(1.9) : "#efe6cc" }),
  );
  f.position.y = 0.18;
  g.add(f);
  if (NIGHT) {
    const l = new T.PointLight("#ffa848", 0.9, 5, 1.6);
    l.position.set(0, 0.3, 0.35);
    g.add(l);
  }
  g.rotation.y = 0.3;
  return group(scaled(g, 0.85));
}
/** The telescope, on its three legs, pointing up to the right. */
function scope() {
  const tube = new T.Group();
  tube.position.y = 1.28;
  tube.rotation.set(0.12, -0.75, 0.62);
  const cyl = (r1, r2, L, x, c) => mesh(new T.CylinderGeometry(r1, r2, L, 24).rotateZ(-1.5708), c, x, 0, 0);
  tube.add(
    cyl(0.115, 0.115, 1.1, 0.12, "#e9dfc8"),
    cyl(0.145, 0.135, 0.24, 0.72, "#8a5a38"),
    cyl(0.12, 0.12, 0.07, -0.4, "#c79a4a"),
    cyl(0.06, 0.07, 0.28, -0.55, "#5d3d28"),
    cyl(0.035, 0.035, 0.42, -0.05, "#c79a4a"),
  );
  tube.children[4].position.y = 0.18;
  const leg = (a) => limb([Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46], [0, 1.24, 0], 0.032, 0.024, wood);
  return scaled(group(tube, leg(0.5), leg(2.6), leg(4.7), mesh(new T.SphereGeometry(0.09, 14, 10), "#5d3d28", 0, 1.22, 0)), 0.7);
}
/** Old posts and their wire. */
function posts() {
  const g = new T.Group(),
    tops = [
      [-1, 0.95, -0.05],
      [-0.1, 1.05, 0.04],
      [0.85, 0.9, 0.08],
    ].map(([x, h, l]) => {
      g.add(
        limb([x, 0, 0], [x + l, h, 0], 0.075, 0.06, "#7d5540"),
        limb([x + l, h, 0], [x + l * 1.05, h + 0.03, 0], 0.065, 0.045, WINTER ? "#f5f9fc" : "#c08a5a"),
      );
      return [x + l * 0.8, h * 0.8];
    });
  for (const k of [1, 0.55])
    for (let i = 0; i < 2; i++) {
      const [a, b] = [tops[i], tops[i + 1]];
      let p = [a[0], a[1] * k, 0.07];
      for (let j = 1; j <= 8; j++) {
        const t = j / 8,
          q = [a[0] + (b[0] - a[0]) * t, (a[1] + (b[1] - a[1]) * t) * k - 0.12 * Math.sin(t * Math.PI), 0.07];
        g.add(limb(p, q, 0.009, 0.009, "#5f5a5a"));
        p = q;
      }
    }
  g.add(at(tuft(0.5, 12), -0.8, 0.15), at(tuft(0.45, 12), 0.7, 0.15));
  return scaled(g, 0.8);
}
/** Tall umbels, dry in winter. */
function umbels() {
  const g = new T.Group(),
    stem = WINTER ? "#b9a57c" : AUTUMN ? "#a08a48" : "#6f9a44",
    head = WINTER ? "#f5f9fc" : AUTUMN ? "#e6cf94" : "#fff8e8";
  for (const [x, h, l] of [
    [-0.42, 1, -0.1],
    [-0.1, 1.35, 0.08],
    [0.25, 0.92, 0.14],
    [0.52, 0.68, 0.12],
  ]) {
    g.add(limb([x, 0, 0], [x + l, h, 0], 0.02, 0.014, stem));
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        q = Math.sqrt(i / 13) * 0.2,
        tip = [x + l + Math.cos(a) * q, h + 0.17 - q * 0.35, Math.sin(a) * q];
      g.add(limb([x + l, h, 0], tip, 0.008, 0.006, stem), ball(0.035, head, ...tip, 1.3, 0.7, 1.3));
    }
    g.add(
      limb([x + l * 0.4, h * 0.4, 0], [x + l * 0.4 + 0.18, h * 0.55, 0.05], 0.014, 0.004, stem),
      limb([x + l * 0.6, h * 0.55, 0], [x + l * 0.6 - 0.16, h * 0.7, 0.05], 0.013, 0.004, stem),
    );
  }
  return scaled(g, 0.85);
}

/** What still waits for its star: dark by night, and by day drawn in pencil on the paper it is cut from. */
const dark = new T.MeshLambertMaterial({ color: "#123a38", side: T.DoubleSide }),
  blind = new T.MeshBasicMaterial({ color: NIGHT ? "#0a2322" : "#f4eedb" });
export function waiting(o, w, h, scale) {
  const sheet = (isLeaf) => {
      const paper = new T.MeshLambertMaterial({ color: "#ffffff", side: T.DoubleSide, vertexColors: isLeaf });
      paper.customProgramCacheKey = () => `paper${isLeaf}`;
      paper.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
    float shade = dot(normalize(vNormal), normalize(vec3(-.68,.6,.32))), lum = ${isLeaf ? "clamp(dot(vColor.rgb, vec3(.6)), 0., 1.)" : "clamp(dot(outgoingLight, vec3(.33)), 0., 1.)"};
    float line = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / ${(4.5 * scale).toFixed(1)}) - .5) * 2.;
    float hatch = smoothstep(.45, .8, line) * ${isLeaf ? "smoothstep(.34, .12, lum)" : "smoothstep(.25, -.35, shade)"};
    outgoingLight = mix(vec3(.90,.86,.72) * (${isLeaf ? ".74 + .26" : ".84 + .16"} * lum), vec3(.16,.24,.2), hatch * .5);
    #include <opaque_fragment>`,
        );
      };
      return paper;
    },
    [paper, leafPaper] = [sheet(false), sheet(true)];
  const ink = (thick, back) =>
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader: `void main(){vec4 q=modelViewMatrix*vec4(position,1.);q.xyz*=1.+${back.toFixed(1)}/length(q.xyz);vec4 p=projectionMatrix*q;vec2 n=normalize((normalMatrix*normal).xy+1e-5);p.xy+=n*${thick.toFixed(1)}/vec2(${w.toFixed(1)},${h.toFixed(1)})*p.w;gl_Position=p;}`,
        fragmentShader: "void main(){gl_FragColor=vec4(.05,.1,.08,1.);}",
      }),
    [line, thin] = [ink(1.9, 0), ink(1.7, 1.1)];
  const all = [];
  o.traverse((x) => all.push(x));
  for (const x of all) {
    if (x.isLight) x.intensity = 0;
    if (!x.isMesh || !x.visible) continue;
    const isLeaf = x.material === leafy;
    x.material = x.material === lampM ? blind : NIGHT ? dark : isLeaf ? leafPaper : paper;
    if (!NIGHT) x.add(new T.Mesh(x.geometry, isLeaf ? thin : line));
  }
  return o;
}
