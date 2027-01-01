// The land itself: the glen of the home, the meadow that goes round, and the far shore. In metres: x to the right, d away from the camera. `u` is a column of the page.
import * as T from "three";
import { AUTUMN, C, cl, EYE, F, G, HOR, mix, NIGHT, P, reseed, rnd, rr, ss, V, WINTER } from "./look.js";
import { bake, beam, box, group, jit, hillM, leafy, mesh, soft, soil, stoneM, tint, tuftM } from "./kit.js";
import { blade, bush, cushion, fern, fir, flower, hosta, rock, sprig, tree, tuft } from "./plants.js";
import { boat } from "./homes.js";

export const xAt = (u, d) => ((u - 720) / F) * d;
/** The meadow and the far shore come back after so many pixels. */
export const [MEADOW, FAR] = [1800, 1700];
/** Near the end of its period, a shape becomes the one it starts with. */
const around = (u, period, f) => {
  const v = ((u % period) + period) % period,
    t = ss(period - 320, period, v);
  return t === 0 ? f(v) : f(v) * (1 - t) + f(v - period) * t;
};

/* ---------- the shapes of the ground ---------- */
const shore = (x) =>
  252 + 16 * Math.sin(x / 31 + 0.6) + 9 * Math.sin(x / 13 + 2) + 20 * Math.exp(-(((x - 22) / 24) ** 2)) - 14 * Math.exp(-(((x + 48) / 16) ** 2));
const RIV = [
  [40, 14],
  [70, 24],
  [85, 32],
  [100, 45],
  [115, 54],
  [131, 60],
  [150, 65],
  [180, 67],
  [215, 76],
  [290, 86],
];
const rivX = (d) => {
  let i = 0;
  while (i < RIV.length - 2 && d > RIV[i + 1][0]) i++;
  const [a, b] = [RIV[i], RIV[i + 1]],
    t = ss(a[0], b[0], d) * 0.35 + cl((d - a[0]) / (b[0] - a[0])) * 0.65;
  return a[1] + (b[1] - a[1]) * t;
};
const rivY = (d) => Math.max(0.03, (242 - d) * 0.009),
  rivW = (x, d) => Math.abs(x - rivX(d));
const baseY = (x, d) => {
  const e = shore(x) - d;
  if (e < 0) return Math.max(-4, e * 0.25);
  const roll =
    1.6 +
    1.6 * Math.sin(x / 24 + d / 40) +
    1.3 * Math.sin(d / 21 - x / 33) +
    5.5 * Math.exp(-(((x - 14) / 30) ** 2) - ((d - 214) / 24) ** 2) +
    3.2 * Math.exp(-(((d - 222) / 26) ** 2)) * ss(60, 10, x) +
    6 * ss(75, 150, x) +
    3 * ss(50, 110, -x);
  return 0.28 * Math.min(1, e / 1.2) + ss(0, 34, e) * Math.max(0.6, roll);
};
const landY = (x, d) => {
  const y = baseY(x, d),
    w = rivW(x, d);
  if (d < 60 || w > 16) return y;
  const l = rivY(d),
    top = y + (Math.max(l + 0.9, Math.min(y, l + 1.5)) - y) * ss(16, 5, w);
  return shore(x) - d < 5 && w > 4 ? y : l - 0.8 + (top - l + 0.8) * ss(2.7, 3.9, w);
};
const way = (...p) => new T.CatmullRomCurve3(p.map(([x, d]) => new T.Vector3(x, 0, d))).getSpacedPoints(160),
  WAYS = [
    way([40, 50], [51, 64], [57, 78], [57, 92], [58, 103], [62, 116], [67, 126], [65, 131], [54, 133], [46, 139], [37, 158], [34, 190], [20, 214]),
    way([118, 132], [92, 124], [78, 126], [67, 129]),
  ].flat();
const pathD = (x, d) => {
  let m = 1e9;
  for (const p of WAYS) m = Math.min(m, (p.x - x) ** 2 + (p.z - d) ** 2);
  return Math.sqrt(m) + 0.22 * Math.sin(x * 1.7 + d * 0.6) + 0.12 * Math.sin(d * 2.3 - x);
};
/** The glen, where a river and a path go down to you. */
const glen = {
  height: (u, d) => (shore(xAt(u, d)) < d ? baseY : landY)(xAt(u, d), d),
  edge: (u, d) => shore(xAt(u, d)) - d,
  river: (u, d) => (d > 60 ? rivW(xAt(u, d), d) : 99),
  path: (u, d) => pathD(xAt(u, d), d),
};
/** The meadow behind the hill, all along the lake. */
const meadow = {
  height: (u, d) => around(u, MEADOW, (v) => baseY(xAt(v, d), d)),
  edge: (u, d) => around(u, MEADOW, (v) => shore(xAt(v, d)) - d),
  river: () => 99,
  path: () => 99,
};
const CLEAR = [
  [47, 69.5, 3.4],
  [45.2, 65.5, 2.6],
  [50, 73, 1.5],
]; // where people sit
const isFree = (land, u, d, more = 0) =>
  land.edge(u, d) > 3 + more &&
  land.river(u, d) > 5.2 + more &&
  land.path(u, d) > 2 + more &&
  (land !== glen || CLEAR.every(([a, b, q]) => Math.hypot(xAt(u, d) - a, d - b) > q + 2 * more));
/** Where the meadow meets the lake, on the page: what is drawn by the water starts there. */
export const shoreline = (step) =>
  Array.from({ length: MEADOW / step }, (_, i) => {
    let top = 1e9;
    for (let d = 60; d < 300; d += 0.5) if (meadow.edge(i * step, d) > 0) top = Math.min(top, HOR + ((EYE - meadow.height(i * step, d)) * F) / d);
    return Math.round(top * 10) / 10;
  });

const wave = (x, d) => 0.5 + 0.5 * Math.sin(x / 15 + Math.sin(d / 19) * 2) * Math.cos(d / 17);
const over = (a, k, t) => mix(a, "#" + k.getHexString(), t);
const ground = (land, from, to, d0, d1) => {
  const [nx, nz] = [Math.round((to - from) / 1.6), 480],
    g = new T.PlaneGeometry(1, 1, nx, nz),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  for (let j = 0, i = 0; j <= nz; j++)
    for (let k = 0; k <= nx; k++, i++) {
      const d = d1 - (j / nz) * (d1 - d0),
        u = from + (k / nx) * (to - from),
        x = xAt(u, d),
        e = land.edge(u, d),
        w = land.path(u, d),
        v = land.river(u, d);
      let tone = mix(
        G.g1,
        G.g2,
        around(u, land === meadow ? MEADOW : 1e6, (one) => wave(xAt(one, d), d)),
      );
      if (e < 2.4) tone = over(WINTER ? "#d3dbe0" : "#dcc28c", tone, ss(1.7, 2.4, e));
      tone = over(WINTER ? "#c9d6de" : "#8b6b48", tone, ss(1.75, 2.1, w));
      tone = over(WINTER ? "#cbbfb2" : "#c4a274", tone, ss(1.25, 1.6, w));
      if (v < 5 && e > 0) tone = over(v < 2.9 ? "#5c6f62" : "#9a6d4b", tone, ss(3.7, 4.2, v));
      p.setXYZ(i, x, land.height(u, d), -d);
      tone.toArray(c, i * 3);
    }
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  g.computeVertexNormals();
  const m = new T.Mesh(g, soil);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
};

/* ---------- what covers it ---------- */
/** Things seen from the side at the end of the meadow would not fit its start: they lean back to the way they are seen there. */
const leanAt = (land, u) => (land === meadow ? (u - 720) / F - around(u, MEADOW, (v) => (v - 720) / F) : 0);
const spot = new T.Matrix4(),
  lean = new T.Matrix4();
const matrixAt = (land, u, d, y, turn, scale) => {
  spot.compose(V(xAt(u, d), y, -d), new T.Quaternion().setFromEuler(turn), scale);
  const l = leanAt(land, u);
  if (l) {
    lean
      .makeTranslation(xAt(u, d), 0, -d)
      .multiply(new T.Matrix4().makeShear(0, 0, 0, 0, -l, 0))
      .multiply(new T.Matrix4().makeTranslation(-xAt(u, d), 0, d));
    spot.premultiply(lean);
  }
  return spot;
};
/** The meadow goes round: what stands near one end is also seen past the other. */
const rounds = (land, u) => (land !== meadow ? [u] : [u, ...(u < 160 ? [u + MEADOW] : []), ...(u > MEADOW - 60 ? [u - MEADOW] : [])]);
/** From where to where the lake is behind a tree, on the page: no star shows on the water there. */
export const trees = { meadow: [], glen: [] };
/** What stands on the ground of the pictures, trees and fences: the middle of its foot on the page, half its width and its height. */
export const stands = { meadow: [], glen: [] };
/** The boats on the lake of the meadow, in the same way. */
export const afloat = [];
const standAt = (u, d, y, half, high) => [u, HOR + ((EYE - y) * F) / d, (half * F) / d, (high * F) / d].map(Math.round);
/** Where no tree hides the shore either, between two woods: a boat or a jetty always finds room in sight of its star. */
const LANDINGS = { meadow: [[145, 250], [1578, 1664]], glen: [[1010, 1060], [1095, 1340]] };
const put = (land, world, o, u, d, s = 1, ry = rr(0, 6.28)) => {
  if (o.userData.plant && (!isFree(land, u, d) || (d > 150 && LANDINGS[land === meadow ? "meadow" : "glen"].some(([a, b]) => u > a && u < b)))) return false;
  const { min, max } = new T.Box3().setFromObject(o),
    half = ((max.x - min.x) * s * F) / d / 2;
  if (o.userData.plant && (max.y - min.y) * s > 4) stands[land === meadow ? "meadow" : "glen"].push(standAt(u, d, land.height(u, d), ((max.x - min.x) * s) / 2, (max.y - min.y) * s));
  if (o.userData.plant && (max.y - min.y) * s > 4 && d > 120)
    trees[land === meadow ? "meadow" : "glen"].push([Math.round(u - half), Math.round(u + half)]);
  for (const at of rounds(land, u)) {
    const one = at === u ? o : o.clone();
    one.matrixAutoUpdate = false;
    one.matrix.copy(matrixAt(land, at, d, land.height(at, d) - 0.05, new T.Euler(0, ry, 0), V(s, s, s)));
    world.add(one);
  }
  return true;
};
const many = (land, world, g, m, n, at) => {
  // the same small thing, many times; `at` gives its place, its turn, its size and its colour
  const o = new T.InstancedMesh(g, m, n * 2);
  let i = 0,
    tries = 0;
  while (i < n && tries++ < n * 60) {
    const one = at();
    if (!one) continue;
    const { u, d, y = land.height(u, d) - 0.03, turn, scale, color } = one;
    for (const v of rounds(land, u)) {
      o.setMatrixAt(i, matrixAt(land, v, d, y, turn, scale));
      o.setColorAt(i++, color);
    }
  }
  o.count = i;
  o.castShadow = m !== tuftM;
  o.receiveShadow = true;
  o.frustumCulled = false;
  world.add(o);
};
const blades = (land, world, n, at) => {
  // the grass, blade by blade
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute([-0.09, 0, 0, 0.09, 0, 0, 0.13, 0.55, 0, -0.09, 0, 0, 0.13, 0.55, 0, 0.1, 1, 0], 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(Array(6).fill([0, 1, 0.15]).flat(), 3));
  g.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      [0.7, 0.7, 0.7, 1, 1, 1.1].flatMap((k) => [k, k, k]),
      3,
    ),
  );
  many(land, world, g, tuftM, WINTER ? n / 16 : n, () => {
    const { u, d } = at();
    if (!isFree(land, u, d, -0.35)) return null;
    const z = 0.75 + d / 260,
      t = around(u, land === meadow ? MEADOW : 1e6, (one) => wave(xAt(one, d), d));
    return {
      u,
      d,
      turn: new T.Euler(0, rr(-0.8, 0.8), 0),
      scale: V(z * (rnd() < 0.5 ? -1 : 1), rr(0.28, 0.6) * z, 1),
      color: mix(G.g1, G.g2, t).multiplyScalar([0.8, 0.95, 1.05, 1.18][(rnd() * 4) | 0]),
    };
  });
};
const fence = (land, world, u1, d1, u2, d2) => {
  const a = V(xAt(u1, d1), 0, -d1),
    b = V(xAt(u2, d2), 0, -d2),
    n = Math.round(a.distanceTo(b) / 1.9),
    g = new T.Group(),
    at = (t) => {
      const p = a.clone().lerp(b, t),
        d = -p.z;
      return p.setY(land.height(720 + (p.x / d) * F, d));
    };
  for (let i = 0; i <= n; i++) {
    const p = at(i / n),
      o = box(0.2, rr(1.1, 1.4), 0.2, jit("#7d5540"));
    o.position.add(p);
    g.add(o);
    stands[land === meadow ? "meadow" : "glen"].push(standAt(720 + (p.x / -p.z) * F, -p.z, p.y, 0.95, 1.4));
    if (i < n) {
      const q = at((i + 1) / n);
      for (const h of [0.55, 0.95]) g.add(beam([p.x, p.y + h, p.z], [q.x, q.y + h, q.z], 0.13, "#a9794f"));
    }
  }
  world.add(bake(g));
};
const FLOWERS = ["#fff7e2", "#ffd45c", "#f08c8c"],
  SPRIGS = NIGHT ? ["#c9dcdc", "#d8c58a", "#b48fc0"] : ["#fff6e4", "#f7cf5e", "#b98fd0", "#ef9a86"];
const small = () => {
  const k = WINTER ? rr(0.44, 0.8) : rnd();
  return k < 0.5 ? tuft(rr(0.45, 0.8), 7) : k < 0.72 ? bush() : k < 0.8 ? rock(rr(0.35, 0.9)) : flower(FLOWERS[(rnd() * 3) | 0]);
};

/* ---------- the water ---------- */
/** A mirrored copy of what stands there, under a coloured sheet. */
const mirrored = (world, isLand) => {
  const twin = world.clone(true);
  twin.scale.y = -1;
  twin.traverse((o) => {
    o.castShadow = o.receiveShadow = false;
  });
  twin.children.filter(isLand).forEach((o) => (o.visible = false));
  return twin;
};
const NOISE =
  "float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);} float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}";
export const lake = () =>
  new T.Mesh(
    new T.PlaneGeometry(3600, 900).rotateX(-1.5708).translate(0, 0, -520),
    new T.ShaderMaterial({
      transparent: true,
      uniforms: { a: { value: C(P.waterN) }, b: { value: C(P.waterF) }, l: { value: C(NIGHT ? "#9fd0cc" : "#ffffff") } },
      vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 p;uniform vec3 a,b,l;${NOISE}
  void main(){float d=-p.z;vec3 c=mix(a,b,smoothstep(190.,600.,d));vec2 q=vec2(p.x/d*250.,9000./d);float w=n(q*vec2(.05,1.1))*.6+n(q*vec2(.13,2.6))*.4;
  c=mix(c,l,(smoothstep(.56,.6,w)*.12+smoothstep(.68,.71,w)*.2));c*=1.-.09*(1.-smoothstep(.36,.4,w));gl_FragColor=vec4(c,.74);}`,
    }),
  );
/** Water that runs along `line`, a list of [x, y, d]. */
export const stream = (line, half) => {
  const p = [],
    uv = [],
    ix = [];
  line.forEach(([x, y, d], i) => {
    for (const k of [-1, 1]) {
      p.push(x + k * half, y, -d);
      uv.push(k, d);
    }
    if (i) {
      const a = i * 2 - 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        a: { value: C(WINTER ? (NIGHT ? "#4f8496" : "#a9d0dd") : NIGHT ? "#0f6068" : "#2fadb3") },
        b: { value: C(WINTER ? (NIGHT ? "#78a3b0" : "#cfe5ec") : NIGHT ? "#1f7f82" : "#6fd2cb") },
        l: { value: C(NIGHT ? "#79b3b4" : "#eefaf6") },
      },
      vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 u;uniform vec3 a,b,l;${NOISE}void main(){float x=u.x+.25*sin(u.y*.4),w=n(vec2(x*3.,u.y*.22)),s=n(vec2(x*6.+9.,u.y*.55));vec3 c=mix(a,b,smoothstep(.42,.47,w)*.6+smoothstep(.65,.7,w)*.4);c=mix(mix(c,mix(a,b,.5),.35),l,.1+smoothstep(.8,.84,s)*.4+smoothstep(.8,.9,abs(u.x))*.3);gl_FragColor=vec4(c,1.);}`,
    }),
  );
  m.frustumCulled = false;
  return m;
};

/* ---------- the far shore ---------- */
const HILLS = WINTER
  ? ["#c3d6e0", "#f6f9fb", "#c9dae4", "#eef4f8"]
  : AUTUMN
    ? ["#94803c", "#dcae52", "#9a8f5c", "#d2b87c"]
    : ["#5b9450", "#a6c65c", "#6f9f6c", "#a4c088"];
const range = (d, h, f, c1, c2, ph) => {
  const g = new T.PlaneGeometry(1, 1, 200, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = -100 + (p.getX(i) + 0.5) * 2000,
      t = p.getY(i) + 0.5,
      x = xAt(u, d),
      y = around(u, FAR, (v) => {
        const a = xAt(v, d);
        return h * (0.45 + 0.3 * Math.sin(a * f + ph) + 0.18 * Math.sin(a * f * 2.7 + ph * 2) + 0.07 * Math.sin(a * f * 7));
      });
    p.setXYZ(i, x, y * Math.sin(t * 1.57) - 0.5, -d - 130 * t + 5 * Math.sin(x * f * 9 + t * 6));
  }
  const m = soft(g, (x, y) => mix(c1, c2, cl(y / h)), 0.5, 0.05);
  m.material = soil;
  m.castShadow = m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
};
const PEAKS = [
  [-232, 800, 104, 74],
  [-318, 812, 80, 72],
  [-160, 790, 66, 56],
  [-395, 800, 50, 66],
  [-105, 800, 36, 50],
  [512, 805, 98, 72],
  [596, 815, 112, 84],
  [446, 792, 62, 50],
  [690, 800, 78, 80],
];
const peakY = (x, d) => {
  let y = 0;
  for (const [a, b, h, w] of PEAKS) {
    const an = Math.atan2(d - b, x - a),
      q = Math.hypot((x - a) / w, (d - b) / (w * 1.05)) * (1 + 0.16 * Math.sin(an * 5 + a) + 0.08 * Math.sin(an * 9 + b));
    y = Math.max(y, h * (1 - q) + 0.045 * h * Math.sin(q * 11 + a) * (q < 1 ? 1 : 0));
  }
  return y;
};
/** Rocky mountains in broad facets: rock where it is steep, grass on the ledges. */
const mountains = () => {
  const out = new T.Group(),
    mix2 = (a, b, t) => a + (b - a) * t,
    cell = 11,
    pos = [],
    col = [],
    put3 = (x, d) => {
      const k = Math.sin(x * 12.9898 + d * 78.233) * 43758.5453,
        u = k - Math.floor(k),
        v = (u * 97) % 1,
        X = x + (u - 0.5) * cell * 0.75,
        D = d + (v - 0.5) * cell * 0.75,
        y = peakY(X, D);
      return V(X, y > 2 ? y + (u - 0.5) * 7 : -6, -D);
    };
  const rock1 = NIGHT ? "#6f7f86" : "#a3927f",
    rock2 = NIGHT ? "#4b5f6a" : "#75676a",
    warm = NIGHT ? "#7d8583" : "#d0a882",
    grass = WINTER ? (NIGHT ? "#a9c6d2" : "#f7fafc") : NIGHT ? "#3d6f4c" : AUTUMN ? "#bf9a48" : "#78a844";
  const face = (a, b, c) => {
    if (Math.max(a.y, b.y, c.y) < 0) return;
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(),
      y = (a.y + b.y + c.y) / 3,
      g = WINTER ? ss(0.36, 0.5, n.y + rr(-0.07, 0.07)) : ss(0.56, 0.7, n.y + rr(-0.05, 0.05)) * ss(84, 50, y);
    let k = mix("#" + mix(rock2, rock1, rr(0.1, 1)).getHexString(), warm, rr(0, 0.4) + 0.25 * ss(40, 100, y));
    k = mix("#" + k.getHexString(), grass, g).multiplyScalar(rr(0.94, 1.06) * mix2(0.62, 1.22, cl(0.5 - 0.62 * n.x + 0.2 * n.z)));
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z);
      col.push(k.r, k.g, k.b);
    }
  };
  for (let x = -520; x < 800; x += cell)
    for (let d = 690; d < 850; d += cell) {
      const a = put3(x, d),
        b = put3(x + cell, d),
        c = put3(x + cell, d + cell),
        e = put3(x, d + cell);
      if (rnd() < 0.5) {
        face(a, b, c);
        face(a, c, e);
      } else {
        face(a, b, e);
        face(b, c, e);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new T.Mesh(g, stoneM);
  m.frustumCulled = false;
  out.add(m);
  // firs climbing from the shore to the ledges
  const t = tint(new T.ConeGeometry(3.2, 13, 6).toNonIndexed(), "#ffffff");
  t.computeVertexNormals();
  const f = new T.InstancedMesh(t, stoneM, 900),
    M = new T.Matrix4();
  let i = 0,
    tries = 0;
  while (i < 900 && tries++ < 60000) {
    const [a, , , w] = PEAKS[(rnd() * PEAKS.length) | 0],
      x = a + rr(-1.2, 1.2) * w,
      d = rr(700, 800),
      y = peakY(x, d);
    if (y < 3 || y > 46 || rnd() < y / 50) continue;
    const s = rr(0.6, 1.15);
    M.makeScale(s, s, s).setPosition(x, y + 4.6 * s, -d);
    f.setMatrixAt(i, M);
    f.setColorAt(i++, mix(WINTER ? "#7fa5a8" : "#2c6440", WINTER ? "#c3d6dc" : "#2f6f68", rnd()).multiplyScalar(rr(0.85, 1.25)));
  }
  f.count = i;
  f.frustumCulled = false;
  out.add(f);
  return out;
};
/** Mountains, hills and the wood of the other shore, on their lake. */
export const farShore = () => {
  const world = group(range(620, 32, 0.013, HILLS[0], HILLS[1], 1), range(760, 52, 0.009, HILLS[2], HILLS[3], 3.2));
  const g = tint(new T.ConeGeometry(2.6, 10, 7), (x, y) =>
      mix(WINTER ? "#3f6f70" : "#285a40", WINTER ? "#e6f0f4" : AUTUMN ? "#b08a3e" : "#5c9656", cl(y / 10 + 0.5)),
    ),
    wood = new T.InstancedMesh(g, soil, 2400),
    M = new T.Matrix4();
  let i = 0;
  while (i < 2300) {
    const s = rr(0.6, 1.25),
      u = rr(0, FAR),
      d = rr(604, 622);
    for (const v of [u, ...(u < 120 ? [u + FAR] : []), ...(u > FAR - 60 ? [u - FAR] : [])]) {
      M.makeScale(s, s, s).setPosition(xAt(v, d), 4.4 * s, -d);
      wood.setMatrixAt(i++, M);
    }
  }
  wood.count = i;
  wood.frustumCulled = false;
  world.add(wood, mountains());
  return [world, mirrored(world, () => false), lake()];
};

/* ---------- the meadow ---------- */
/** Bays with no tree on the shore, for what is drawn by the water. */
export const BAYS = [
  [480, 640],
  [890, 1130],
  [1390, 1510],
];
const inBay = (u) => BAYS.some(([a, b]) => u > a && u < b);
export const meadowScene = () => {
  const world = group(ground(meadow, -120, MEADOW + 160, 84, 310)),
    at = (o, u, d, s, ry) => put(meadow, world, o, u, d, s, ry);
  for (const [u, d, s] of [
    [70, 208, 1.3],
    [112, 216, 1],
    [20, 220, 1.15],
    [322, 222, 1.1],
    [205, 226, 1],
    [850, 246, 0.95],
    [1180, 214, 1.2],
    [1236, 226, 1],
    [1330, 210, 1.25],
    [1560, 216, 1.2],
    [1622, 228, 1],
    [1716, 212, 1.3],
  ])
    at(tree(), u, d, s);
  for (const [u, d, s] of [
    [845, 236, 0.95],
    [868, 240, 1.05],
    [1290, 232, 1.1],
    [1306, 224, 0.9],
    [1668, 230, 1.05],
    [1684, 222, 0.9],
  ])
    at(fir(), u, d, s);
  for (let i = 0; i < 120; i++) {
    const u = rr(0, MEADOW),
      d = rr(214, 256);
    if (inBay(u) || (u > 560 && u < 780)) continue;
    put(meadow, world, rnd() < 0.3 ? fir() : tree(), u, d, rr(0.8, 1.2));
  }
  fence(meadow, world, 610, 201, 770, 201);
  fence(meadow, world, 300, 206, 480, 208);
  fence(meadow, world, 1240, 203, 1400, 206);
  for (let i = 0; i < 900; i++) {
    const u = rr(0, MEADOW),
      d = rr(96, 246);
    if (isFree(meadow, u, d, 0.6)) at(small(), u, d);
  }
  for (let i = 0; i < 110; i++) {
    const u = rr(0, MEADOW),
      d = 252 + rr(-26, 26);
    if (Math.abs(meadow.edge(u, d) - 0.4) < 1.6) at(rnd() < 0.55 ? tuft(1.9, 14) : rock(rr(0.5, 1.2)), u, d);
  }
  for (const [u, d, c, r, s] of WINTER
    ? []
    : [
        [513, 268, "#4f7480", -0.5, 1.7],
        [664, 292, "#f3e6cb", -0.2, 1.7],
        [1120, 286, "#4f8a9a", 0.25, 1.7],
        [1440, 300, "#c4623e", 0.4, 1.7],
      ]) {
    const b = boat(c);
    b.position.set(xAt(u, d), -0.1, -d);
    b.rotation.y = r;
    b.scale.setScalar(s);
    world.add(b);
    afloat.push(standAt(u, d, 0, 2.5 * s, s));
  }
  if (!WINTER) {
    const b = boat("#c4623e"),
      sail = new T.Shape([new T.Vector2(0.15, 0), new T.Vector2(2.3, 0.2), new T.Vector2(0.15, 5)]);
    b.add(box(0.12, 6, 0.12, "#7a5236", 0, 0.6, 0), mesh(new T.ShapeGeometry(sail), "#fff6e0", 0, 1.4, 0, leafy));
    b.position.set(40, -0.1, -350);
    b.scale.setScalar(2.1);
    b.rotation.y = 0.35;
    world.add(b);
  }
  const twin = mirrored(world, (o) => o.material === soil);
  const cover = new T.Group();
  blades(meadow, cover, 120000, () => ({ u: rr(0, MEADOW), d: 92 + 160 * rnd() ** 0.8 }));
  for (const c of WINTER ? [] : SPRIGS)
    many(meadow, cover, sprig(c), leafy, 110, () => {
      const u = rr(0, MEADOW),
        d = rr(100, 226);
      return isFree(meadow, u, d) && Math.sin(u / 37 + Math.sin(d / 9) * 2) * Math.cos(d / 13) > 0.2
        ? {
            u,
            d,
            turn: new T.Euler(0, rr(0, 6.28), 0),
            scale: V(1, 1, 1).multiplyScalar(rr(1, 1.45) * (0.85 + d / 420)),
            color: C("#ffffff").multiplyScalar(rr(0.82, 1.16)),
          }
        : null;
    });
  return [world, twin, lake(), cover];
};

/* ---------- the glen ---------- */
const HOMES = [
  [52, 92, 4.6],
  [63.8, 90, 6.4],
  [69.5, 113, 6.4],
]; // where a home can come: the grass is thick around it
/** Where a home and a bridge can come in the glen, the nearest last: their place on the page, and how many pixels a metre takes there. */
/** Where a few people can sit, before the houses: nothing grows there. */
export const clearing = [Math.round(720 + (47 * 881) / 69.5), 791, 12.7];
export const slots = Object.fromEntries(
  Object.entries({ far: [1335, 165], mid: [1268, 113], home: [1205, 92], near: [1352, 90], ford: [1123, 131] }).map(([name, [u, d]]) => {
    const x = xAt(u, d);
    return [name, [u, Math.round(HOR + ((EYE - (name === "ford" ? rivY(d) + 0.6 : landY(x, d))) * F) / d), Math.round((F / d) * 100) / 100]];
  }),
);
export const glenScene = () => {
  const world = group(ground(glen, 800, 1760, 44, 310)),
    stems = [],
    at = (o, u, d, s, ry) => {
      if (put(glen, world, o, u, d, s, ry) && o.userData.plant) stems.push([xAt(u, d), d]);
    };
  for (const [u, d, s] of [
    [1052, 175, 1.05],
    [1090, 157, 0.85],
    [1300, 155, 1.05],
    [1395, 112, 1.15],
    [1425, 98, 1],
    [1230, 167, 0.95],
    [1400, 72, 0.95],
    [1130, 62, 0.62],
    [1365, 175, 1.1],
    [1470, 128, 1.1],
    [1512, 101, 1.05],
    [1540, 156, 1.1],
    [1500, 176, 1],
  ])
    at(tree(), u, d, s);
  for (const [u, d, s] of [
    [1172, 130, 1.1],
    [1194, 138, 0.9],
    [1146, 142, 1],
    [1432, 128, 1.2],
    [1558, 118, 1.1],
    [1536, 128, 0.95],
  ])
    at(fir(), u, d, s);
  fence(glen, world, 1215, 74, 1420, 80);
  fence(glen, world, 1440, 80, 1600, 86);
  for (let i = 0; i < 620; i++) {
    const d = rr(46, 245),
      u = rr(900, 1680);
    if (isFree(glen, u, d, 0.6)) at(small(), u, d);
  }
  for (let i = 0; i < 44; i++) {
    const x = rr(38, 210),
      d = shore(x) - rr(-0.6, 1.4);
    at(rnd() < 0.55 ? tuft(1.9, 14) : rock(rr(0.5, 1.2)), 720 + (x / d) * F, d);
  }
  reseed(60); // the same trees in every season, whatever grows before them
  for (let i = 0; i < 60; i++) {
    const u = rr(1010, 1540),
      d = rr(140, 256);
    if (!isFree(glen, u, d, 2.5) || [1124, 1205, 1268, 1335].some((h) => Math.abs(u - h) < 42)) continue;
    at(rnd() < 0.3 ? fir() : tree(), u, d, rr(0.8, 1.2));
  }
  for (let i = 0; i < 6; i++) {
    const t = i / 5,
      x = rivX(131) + 4.6 - t * 9.2,
      o = rock(0.5);
    o.scale.set(1.5, 0.8, 1.5);
    o.position.set(x, rivY(131) + 0.05, -(131 + t * 1.4));
    world.add(o);
  } // a ford, where a bridge can come
  const cover = new T.Group();
  blades(glen, cover, 90000, () => ({ u: rr(860, 1720), d: 50 + 200 * rnd() ** 1.25 }));
  /** How much grows here: thick along the path, the water, the walls and the trunks, in drifts elsewhere. */
  const lush = (x, d) => {
    if (
      WINTER ||
      CLEAR.some(([a, b, q]) => Math.hypot(x - a, d - b) < q + 1.6) ||
      shore(x) - d < 1 ||
      HOMES.some(([a, b, q]) => Math.hypot(x - a, d - b) < q - 1.2)
    )
      return 0;
    const w = d < 60 ? 99 : rivW(x, d),
      p = pathD(x, d);
    if (w < 4.3 || p < (d > 100 ? 3.4 : 2.5)) return 0;
    let k = 0.05 + 0.5 * ss(0.35, 0.8, Math.sin(x / 5.1 + 1.7 * Math.sin(d / 9)) * Math.cos(d / 6.3 + x / 11));
    k = Math.max(k, 0.95 * ss(5.4, 2.6, p), 0.95 * ss(8, 4.8, w));
    for (const [a, b, q] of HOMES) k = Math.max(k, 0.8 * ss(q + 1.6, q - 0.6, Math.hypot(x - a, d - b)));
    for (const [a, b] of stems) if (Math.abs(x - a) < 3) k = Math.max(k, 0.85 * ss(2.6, 1, Math.hypot(x - a, d - b)));
    return k * ss(-0.05, 0.45, Math.sin(x * 0.83 + 2 * Math.sin(d * 0.31)) * Math.cos(d * 0.71 - x * 0.27) + 0.25 * Math.sin(x * 2.1 + d * 1.3));
  };
  const sow = (g, n, lo, hi) =>
    WINTER ||
    many(glen, cover, g, leafy, n, () => {
      const d = 50 + 175 * rnd() ** 1.5,
        u = rr(900, 1680);
      return rnd() > lush(xAt(u, d), d)
        ? null
        : {
            u,
            d,
            turn: new T.Euler(0, rr(0, 6.28), 0),
            scale: V(1, 1, 1).multiplyScalar(rr(lo, hi) * (0.85 + d / 420)),
            color: C("#ffffff").multiplyScalar(rr(0.82, 1.16)),
          };
    });
  for (let k = 0; k < 3; k++) {
    sow(fern(), 130, 1.05, 1.75);
    sow(hosta(), 65, 1, 1.6);
  }
  sow(cushion(), 150, 0.8, 1.4);
  for (const c of SPRIGS) sow(sprig(c), 85, 1, 1.45);
  const pebble = tint(new T.DodecahedronGeometry(1, 0), "#ffffff"),
    stones = (n, lo, hi, cols, find) =>
      many(glen, cover, pebble, stoneM, n, () => {
        const p = find();
        if (!p) return null;
        const [x, d, y] = p,
          z = rr(lo, hi);
        return {
          u: 720 + (x / d) * F,
          d,
          y: y + z * 0.12,
          turn: new T.Euler(rr(-0.2, 0.2), rr(0, 6), rr(-0.2, 0.2)),
          scale: V(z * rr(1, 1.4), z * rr(0.5, 0.75), z),
          color: C(cols[(rnd() * cols.length) | 0]).multiplyScalar(rr(0.88, 1.12)),
        };
      });
  const byPath = (lo, hi) => () => {
      const p = WAYS[(rnd() * WAYS.length) | 0],
        x = p.x + rr(-2.4, 2.4),
        d = p.z + rr(-2.4, 2.4),
        q = pathD(x, d);
      return q > lo && q < hi && rivW(x, d) > 5 ? [x, d, landY(x, d)] : null;
    },
    GREY = ["#a9a59a", "#8d8b86", "#b9a78c"];
  stones(420, 0.07, 0.17, ["#d8bd92", "#a98a62", "#b9a78c"], byPath(-1, 1.2));
  stones(230, 0.2, 0.42, GREY, byPath(1.5, 2.05));
  stones(210, 0.35, 0.85, GREY, () => {
    const d = rr(66, 236),
      x = rivX(d) + (rnd() < 0.5 ? -1 : 1) * rr(3.5, 4.5);
    return Math.abs(d - 131) < 2.4 ? null : [x, d, Math.max(rivY(d), landY(x, d))];
  });
  const river = stream(
    Array.from({ length: 191 }, (_, i) => {
      const d = 62 + (i / 190) * 200;
      return [rivX(d), rivY(d), d];
    }),
    3.7,
  );
  return [world, mirrored(world, (o) => o.material === soil), lake(), river, cover];
};

/* ---------- the hill ---------- */
const HILL = WINTER
  ? [NIGHT ? "#547686" : "#eef3f6", NIGHT ? "#547686" : "#dfe8ee", NIGHT ? "#86a6b2" : "#ffffff"]
  : NIGHT
    ? ["#234f2c", "#1d4526", "#4d8a48"]
    : AUTUMN
      ? ["#ab9c4a", "#94803a", "#dfc268"]
      : ["#86ab4c", "#5f933a", "#b2d05e"];
export const hillScene = () => {
  const world = new T.Group(),
    hillY = (d) => EYE - 1.5 - 0.32 * Math.max(0, d - 11) ** 2 - 0.006 * (11 - Math.min(d, 11)) ** 2,
    g = new T.PlaneGeometry(1, 1, 200, 90),
    p = g.attributes.position;
  for (let j = 0, i = 0; j <= 90; j++)
    for (let k = 0; k <= 200; k++, i++) {
      const d = 15 - (j / 90) * 12.5;
      p.setXYZ(i, xAt(-60 + (k / 200) * 980, d), hillY(d), -d);
    }
  g.computeVertexNormals();
  world.add(mesh(g, HILL[0], 0, 0, 0, hillM));
  for (const l of [0.09, -0.1, 0.03]) {
    const n = WINTER ? 1600 : 14000,
      m = new T.InstancedMesh(
        tint(blade(1, 0.02, l), (x, y) => mix(HILL[1], HILL[2], y)),
        tuftM,
        n,
      ),
      o = new T.Object3D();
    for (let i = 0; i < n;) {
      const d = 12 - 9 * rnd() ** 1.6,
        u = rr(-30, 720),
        h = rr(0.07, 0.17) * (rnd() < 0.05 ? 1.7 : 1) * (0.62 + 0.38 * ss(9.6, 11, d));
      for (const v of [u, ...(u < 160 ? [u + 720] : [])]) {
        if (i === n) break;
        o.position.set(xAt(v, d), hillY(d) - 0.02, -d);
        o.rotation.set(0, rr(-0.7, 0.7), 0);
        o.scale.set(0.45 + h * 2.2, h * 1.15, 1);
        o.updateMatrix();
        m.setMatrixAt(i++, o.matrix);
      }
    }
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    world.add(m);
  }
  return [world];
};

/* ---------- a stream from the lake ---------- */
const bend = (d) => 5 * Math.sin((d - 150) / 24) * ss(262, 200, d),
  BANK = 2.6,
  HALF = 2.1; // of its water: a bridge drawn at two thirds of its size still goes from one bank to the other
const brook = {
  height: (u, d) => BANK - 1.1 * ss(HALF + 0.5, HALF - 0.7, Math.abs(xAt(u, d) - bend(d))),
  edge: () => 99,
  river: (u, d) => Math.abs(xAt(u, d) - bend(d)) + 3.7 - HALF,
  path: () => 99,
};
/** Its middle and its half width, banks included, at this height of the page. */
export const BROOK = (y) => {
  const d = ((EYE - BANK) * F) / (y - HOR);
  return { at: 720 + (bend(d) / d) * F, half: ((HALF + 0.3) * F) / d };
};
export const brookScene = () => {
  const world = group(ground(brook, 560, 880, 80, 360)),
    line = Array.from({ length: 200 }, (_, i) => 350 - (i / 199) * 266).map((d) => [bend(d), BANK - 0.6, d]);
  for (let i = 0; i < 150; i++) {
    const d = rr(90, 262),
      side = rnd() < 0.5 ? -1 : 1,
      o = rnd() < (WINTER ? 0.8 : 0.5) ? rock(rr(0.25, 0.5)) : tuft(rr(0.5, 1), 9);
    o.position.set(bend(d) + side * rr(HALF - 0.1, HALF + 1), BANK - 0.35, -d);
    world.add(o);
  }
  return [world, stream(line, HALF)];
};
/** The water of the pictures, every ten units down the page: its height, its middle and its half width, banks included. */
const rounded = (...all) => all.map((v) => Math.round(v * 10) / 10);
const every = (from, to, at) => Array.from({ length: (to - from) / 10 + 1 }, (_, i) => at(from + i * 10));
export const streams = {
  brook: every(546, 736, (y) => rounded(y, BROOK(y).at, BROOK(y).half)),
  glen: every(560, 840, (y) => {
    let d = 262;
    while (d > 62 && HOR + ((EYE - rivY(d)) * F) / d < y) d -= 0.1;
    return rounded(y, 720 + (rivX(d) / d) * F, (4.2 * F) / d);
  }),
};
