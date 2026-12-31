// What grows.
import * as T from "three";
import { AUTUMN, C, cl, FERN, GREENS, HOSTA, mix, MOSS, NIGHT, PALE, rnd, rr, ss, tones, V, WINTER } from "./look.js";
import { group, leafy, limb, mesh, shell, tint, tuftM } from "./kit.js";

export const leaves = (g, r, n) => {
  // small leaves standing out of a crown, lit like the crown
  g = g.toNonIndexed();
  const p = [...g.attributes.position.array],
    m = [...g.attributes.normal.array],
    c = p.length / 3,
    z = Math.min(0.24, r * 0.11),
    v = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const k = ((rnd() * c) | 0) * 3,
      N = [m[k], m[k + 1], m[k + 2]];
    for (let j = 0; j < 3; j++) {
      v.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(z);
      p.push(p[k] + N[0] * z * 0.5 + v.x, p[k + 1] + N[1] * z * 0.5 + v.y, p[k + 2] + N[2] * z * 0.5 + v.z);
      m.push(...N);
    }
  }
  const o = new T.BufferGeometry();
  o.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  o.setAttribute("normal", new T.Float32BufferAttribute(m, 3));
  return o;
};
export const tier = (r, h, y, lobes, col, ph) => {
  // one layer of leaves, with a scalloped skirt
  let g = new T.SphereGeometry(1, 56, 26);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      v = p.getY(i),
      z = p.getZ(i);
    const a = Math.atan2(z, x);
    const lob = Math.abs(Math.sin((a * lobes) / 2 + ph)),
      lump = 1 + 0.05 * Math.sin(a * 5 + ph * 3) + 0.04 * Math.sin(v * 9 + a * 3);
    const skirt = ss(0.25, -0.45, v),
      R = r * lump * (1 + 0.05 * lob * skirt + 0.07 * Math.sin(a * 3 + v * 6 + ph * 5) + 0.05 * Math.sin(a * 7 - v * 11 + ph));
    p.setXYZ(i, x * R, v * h * (v < 0 ? 0.55 : 1) - skirt * 0.08 * h * lob * ss(0.2, 0.9, Math.hypot(x, z)), z * R);
  }
  g.computeVertexNormals();
  g.translate(0, y, 0);
  g = leaves(g, r, 800);
  return mesh(
    g,
    (x, yy, z, n) => {
      const t = cl((yy - y + 0.5 * h) / (1.5 * h));
      return mix(col, "#2f5a26", 0.42 * (1 - t)).lerp(C("#eef08a"), 0.16 * ss(0.55, 1, t) * cl(n));
    },
    0,
    0,
    0,
    leafy,
  );
};
export const leafDome = (out, [cx, cy, cz, R, shift = 0], pal, size = 0.6) => {
  const at = V(cx, cy, cz),
    sq = 0.98,
    flat = (n) => V(n.x, n.y * (n.y < 0 ? 0.7 : sq), n.z),
    core = new T.IcosahedronGeometry(1, 2).attributes.position;
  for (let i = 0; i < core.count; i++) {
    const n = V(core.getX(i), core.getY(i), core.getZ(i));
    out.push([
      flat(n)
        .multiplyScalar(R * 0.93)
        .add(at),
      n,
      pal[n.y < 0.1 ? 0 : 1],
    ]);
  }
  const rows = Math.max(5, Math.round((R * 1.75) / (size * 0.52)));
  for (let i = 0; i < rows; i++) {
    const lat = -0.62 + (i / (rows - 1)) * 2.1,
      n = Math.max(3, Math.round((6.283 * Math.cos(Math.min(lat, 1.45)) * R) / (size * 0.72))),
      off = rr(0, 6);
    for (let j = 0; j < n; j++) {
      const a = off + ((j + rr(-0.2, 0.2)) / n) * 6.283,
        la = lat + rr(-0.05, 0.05),
        N = V(Math.cos(a) * Math.cos(la), Math.sin(la), Math.sin(a) * Math.cos(la)),
        P = flat(N).multiplyScalar(R).add(at),
        down = V(Math.cos(a) * Math.sin(la), -Math.cos(la), Math.sin(a) * Math.sin(la)).applyAxisAngle(N, rr(-0.3, 0.3)),
        side = V().crossVectors(N, down),
        z = size * rr(0.85, 1.15);
      const c = pal[Math.round(cl(0.2 + (i / (rows - 1)) * 3.9 + shift + rr(-0.95, 0.95), 0, 5))],
        top = P.clone().addScaledVector(down, -z * 0.55),
        tip = P.clone()
          .addScaledVector(down, z * 0.65)
          .addScaledVector(N, z * 0.24),
        l = P.clone()
          .addScaledVector(side, z * 0.4)
          .addScaledVector(N, z * 0.1),
        q = P.clone()
          .addScaledVector(side, -z * 0.4)
          .addScaledVector(N, z * 0.1),
        c2 = c.clone().multiplyScalar(0.9);
      out.push([top, N, c], [l, N, c], [tip, N, c], [top, N, c2], [tip, N, c2], [q, N, c2]);
    }
  }
};
export const crown = (list, pal, size) => {
  const out = [];
  for (const d of list) leafDome(out, d, pal, size);
  return shell(out);
};
export const bole = (R, H, lean = 0, dark = "#5a3a2a", light = "#a5714e") => {
  // a trunk with ribs and roots
  const g = new T.CylinderGeometry(1, 1, H, 30, 9, true).translate(0, H / 2, 0),
    p = g.attributes.position,
    ph = rr(0, 6);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = Math.atan2(p.getZ(i), p.getX(i)),
      t = y / H,
      k = R * (0.78 + 0.25 * t * t + Math.exp(-t * 7) * (0.55 + 0.4 * Math.cos(a * 5 + ph))) * (1 + 0.07 * Math.cos(a * 10 + t * 2));
    p.setXYZ(i, Math.cos(a) * k + lean * t * t, y - (t === 0 ? 0.15 : 0), Math.sin(a) * k);
  }
  g.computeVertexNormals();
  return mesh(g, (x, y, z) =>
    mix(dark, light, 0.5 + 0.5 * Math.cos(Math.atan2(z, x - lean * (y / H) ** 2) * 10 + (y / H) * 2)).multiplyScalar(0.8 + 0.25 * cl(1 - y / H)),
  );
};
/** What stands on its own trunk or stem. */
export const plant = (...a) => {
  const g = group(...a);
  g.userData.plant = true;
  return g;
};
export const broad = (i) => {
  const a = rr(0, 6),
    l = [[rr(-0.3, 0.3), 7.5, 0, rr(1.6, 1.9), 0.9]],
    ring = (n, y, R, out, sh) => {
      for (let j = 0; j < n; j++) {
        const b = a + y + ((j + rr(-0.15, 0.15)) / n) * 6.283;
        l.push([Math.cos(b) * out, y + rr(-0.35, 0.35), Math.sin(b) * out, R * rr(0.88, 1.1), sh]);
      }
    };
  ring(3, 6.1, 1.6, 1.15, 0.35);
  ring(4 + (i % 2), 4.5, 1.6, 1.7, -0.45);
  return plant(
    bole(0.36, 4.4, rr(-0.3, 0.3)),
    ...l.slice(4, 7).map((d) => limb([0, 1.9, 0], [d[0] * 0.8, d[1] - 0.5, d[2] * 0.8], 0.13, 0.07)),
    crown(l, GREENS[i % GREENS.length], 0.56),
  );
};
export const spruce = () => {
  const out = [],
    pal = WINTER ? tones("#1f5546", "#7ba39c", "#ffffff") : tones("#164a35", "#36794a", "#8fbf52"),
    H = rr(9.5, 11),
    n = 6; // toothed skirts, one over the other
  for (let i = 0; i < n * 2; i++) {
    const t = i / (n * 2 - 1),
      y1 = 1.2 + t * (H - 3.6),
      len = 2.5 - t * 0.5,
      R = (2.9 * (1 - t) ** 1.25 + 0.42) * (i % 2 ? 0.9 : 1),
      teeth = Math.round(9 + R * 3.4),
      off = rr(0, 6),
      top = V(0, y1 + len, 0);
    const at = (a, r2, y) => V(Math.cos(a) * r2, y, Math.sin(a) * r2);
    for (let j = 0; j < teeth; j++) {
      const s2 = 6.283 / teeth,
        a = off + j * s2,
        z = rr(0.92, 1.1),
        N = V(Math.cos(a), 0.55, Math.sin(a)).normalize(),
        l = at(a - s2 / 2, R * 0.52, y1 + len * 0.36),
        q = at(a + s2 / 2, R * 0.52, y1 + len * 0.36),
        l2 = at(a - s2 / 2, R * 0.84, y1 + 0.28),
        q2 = at(a + s2 / 2, R * 0.84, y1 + 0.28),
        tip = at(a, R * z * 1.08, y1 - 0.12),
        v = t * 2.2 + rr(-0.35, 0.35),
        c = (k) => pal[Math.round(cl(k + v, 0, 5))];
      out.push(
        [top, N, c(2.6)],
        [l, N, c(1.7)],
        [q, N, c(1.7)],
        [l, N, c(1.5)],
        [l2, N, c(0.4)],
        [q2, N, c(0.4)],
        [l, N, c(1.5)],
        [q2, N, c(0.4)],
        [q, N, c(1.5)],
        [l2, N, c(0.5)],
        [tip, N, c(-0.4)],
        [q2, N, c(0.5)],
      );
    }
  }
  return plant(bole(0.34, 2), shell(out));
};
export const slim = () =>
  plant(
    bole(0.24, 4.4, 0, "#8f8674", "#f2ead6"),
    crown(
      [
        [0, 4.3, 0, 1.25, -0.4],
        [rr(-0.25, 0.25), 5.9, 0.1, 1.15, 0.1],
        [0, 7.4, 0, 0.8, 0.7],
      ],
      PALE,
      0.48,
    ),
  );
export const shrub = (i) => {
  const l = [
      [-0.6, 0.35, 0, 0.95, -0.2],
      [0.6, 0.35, 0.2, 0.9, 0],
      [0, 0.75, -0.3, 0.95, 0.6],
    ].slice(0, 2 + (i % 2)),
    g = plant(crown(l, GREENS[i % GREENS.length], 0.36));
  if (i % 3 === 0)
    for (let j = 0; j < 22; j++) {
      const [x, y, z, R] = l[j % l.length],
        a = rr(0, 6.3),
        t = rr(0.2, 1.2);
      g.add(
        mesh(
          new T.IcosahedronGeometry(0.11, 0),
          "#fff4dc",
          x + Math.cos(a) * Math.cos(t) * R * 1.08,
          y + Math.sin(t) * R * 0.95,
          z + Math.sin(a) * Math.cos(t) * R * 1.08,
        ),
      );
    }
  return g;
};
export const models = (n, f) => {
  const all = Array.from({ length: n }, (_, i) => f(i));
  return () => all[(rnd() * n) | 0].clone();
};
export const oak = models(8, broad),
  fir = models(6, spruce),
  birch = models(4, slim),
  bush = models(8, shrub),
  tree = oak;
/** The small round trees of an orchard. */
export const fruit = (pal) =>
  plant(
    bole(0.27, 3.2),
    crown(
      [
        [-0.95, 3.7, 0.2, 1.3, -0.4],
        [0.95, 3.8, 0.4, 1.25, -0.2],
        [0, 3.9, -0.9, 1.3, 0],
        [0.1, 5, 0, 1.4, 0.7],
      ],
      pal,
      0.5,
    ),
  );
export const blade = (h, w, lean) => {
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([-w, 0, 0, w, 0, 0, lean * 0.4 - w * 0.7, h * 0.6, 0, lean * 0.4 + w * 0.7, h * 0.6, 0, lean, h, 0], 3),
  );
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  g.computeVertexNormals();
  return g;
};
export const bladeG = [0, 1, 2].map((i) =>
  tint(blade(1, 0.055, [0.25, -0.3, 0.05][i]), (x, y) =>
    mix(WINTER ? "#a99c80" : AUTUMN ? "#8a7434" : "#417f30", WINTER ? "#e9e0c8" : AUTUMN ? "#dcb85a" : "#a9d050", y),
  ),
);
export const tuft = (h = 0.9, n = 12) => {
  const g = new T.Group();
  for (let i = 0; i < n; i++) {
    const o = new T.Mesh(bladeG[i % 3], tuftM);
    const a = rr(0, 6.28),
      r = rr(0, 0.4);
    o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    o.scale.set(1.3, h * rr(0.6, 1.1), 1);
    o.rotation.y = rr(-0.8, 0.8);
    o.receiveShadow = true;
    g.add(o);
  }
  return g;
};
export const rock = (s = 1) => {
  const g = new T.Group(),
    one = (R, x, z) => {
      const q = new T.IcosahedronGeometry(R, 1);
      const p = q.attributes.position,
        a = rr(0, 9);
      for (let i = 0; i < p.count; i++) {
        const k = 0.86 + 0.2 * Math.sin((p.getX(i) / R) * 2.1 + a) * Math.cos((p.getZ(i) / R) * 1.7 + a);
        p.setXYZ(i, p.getX(i) * k * 1.15, Math.max(-0.2 * R, p.getY(i) * k * 0.95), p.getZ(i) * k);
      }
      q.computeVertexNormals();
      const m = mesh(q, (X, Y, Z, n) => mix("#7c807d", "#d5d6cc", cl(0.35 + n * 0.55)), x, R * 0.2, z);
      const e = new T.LineSegments(
        new T.EdgesGeometry(q, 24),
        new T.LineBasicMaterial({ color: NIGHT ? "#6f8f90" : "#f1f0e6", transparent: true, opacity: 0.55 }),
      );
      e.position.copy(m.position);
      g.add(m, e);
    };
  one(s, 0, 0);
  if (s > 0.6) {
    one(s * 0.6, s * 1.05, s * 0.3);
    one(s * 0.35, -s, s * 0.6);
  }
  return g;
};
export const flower = (col) => {
  const g = new T.Group();
  for (let i = 0; i < 6; i++) g.add(mesh(new T.SphereGeometry(0.12, 7, 5), col, rr(-0.7, 0.7), rr(0.35, 0.6), rr(-0.7, 0.7)));
  g.add(tuft(0.6, 8));
  return g;
};
export const fern = () => {
  const out = [],
    n = 9,
    off = rr(0, 6);
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * 6.283 + rr(-0.2, 0.2),
      L = rr(0.75, 1.05),
      up = rr(0.42, 0.62),
      ca = Math.cos(a),
      sa = Math.sin(a),
      P = (t, side = 0) => V(ca * L * t - sa * side, 0.04 + up * Math.sin(t * 2.5), sa * L * t + ca * side),
      N = V(ca * 0.35, 1, sa * 0.35).normalize();
    for (let k = 0; k < 6; k++) {
      const t = 0.1 + k * 0.15,
        w = 0.27 * Math.sin(0.55 + t * 2.3),
        c = FERN[Math.round(cl(1 + t * 3.4 + rr(-0.5, 0.5), 0, 5))];
      for (const s of [-1, 1]) {
        const tip = P(t + 0.13, s * w);
        tip.y -= 0.07;
        out.push([P(t), N, FERN[1]], [P(t + 0.15), N, c], [tip, N, c]);
      }
    }
  }
  return shell(out).geometry;
};
export const hosta = () => {
  const out = [],
    n = 10;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      L = rr(0.42, 0.7),
      up = rr(0.25, 0.5),
      ca = Math.cos(a),
      sa = Math.sin(a),
      P = (t, side, y) => V(ca * L * t - sa * side, y, sa * L * t + ca * side),
      N = V(ca * 0.4, 1, sa * 0.4).normalize(),
      A = P(0.1, 0, 0.03),
      B = P(0.65, 0.2, up),
      D = P(0.65, -0.2, up),
      E = P(1.15, 0, up * 0.75),
      M = P(0.68, 0, up * 0.82),
      c = HOSTA[2 + (i % 3)],
      k = HOSTA[1 + (i % 3)];
    out.push(
      [A, N, HOSTA[0]],
      [B, N, c],
      [M, N, c],
      [M, N, c],
      [B, N, c],
      [E, N, c],
      [A, N, HOSTA[0]],
      [M, N, k],
      [D, N, k],
      [M, N, k],
      [E, N, k],
      [D, N, k],
    );
  }
  return shell(out).geometry;
};
export const cushion = () => {
  const out = [];
  leafDome(out, [0, 0.02, 0, 0.5, 0], MOSS, 0.22);
  leafDome(out, [0.45, 0, 0.15, 0.34, 0.4], MOSS, 0.2);
  return shell(out).geometry;
};
export const sprig = (col) => {
  const out = [],
    N = V(0, 1, 0.2).normalize();
  for (let i = 0; i < 9; i++) {
    const x = rr(-0.45, 0.45),
      z = rr(-0.4, 0.4),
      h = rr(0.35, 0.62),
      l = rr(-0.1, 0.1),
      w = 0.035;
    out.push([V(x - w, 0, z), N, FERN[1]], [V(x + w, 0, z), N, FERN[1]], [V(x + l, h, z), N, FERN[4]]);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257,
        b = a + 0.95,
        q = 0.115,
        y = h + 0.02;
      out.push(
        [V(x + l, y + 0.03, z), N, C("#ffe08a")],
        [V(x + l + Math.cos(a) * q, y + Math.sin(a) * q * 0.7, z + Math.sin(a) * q), N, C(col)],
        [V(x + l + Math.cos(b) * q, y + Math.sin(b) * q * 0.7, z + Math.sin(b) * q), N, C(col)],
      );
    }
  }
  return shell(out).geometry;
};
