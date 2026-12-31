// What people built, board by board.
import * as T from "three";
import { C, mix, NIGHT, rnd, rr, V, WINTER } from "./look.js";
import { ball, bake, beam, box, group, jit, limb, mesh } from "./kit.js";

/** The panes of a home where somebody is, by night. */
export const lampM = new T.MeshBasicMaterial({ color: NIGHT ? C("#ffc268").multiplyScalar(1.7) : C("#51606a"), fog: false });
export const pane = (w, h, x, y, z, ry = 0) => {
  const f = new T.Mesh(new T.BoxGeometry(w, h, 0.08), lampM);
  f.position.set(x, y, z);
  f.rotation.y = ry;
  return f;
};
export const glow = (x, y, z, i = 40, r = 16) => {
  if (!NIGHT) return [];
  const l = new T.PointLight("#ffb866", i * 0.2, r, 1.5);
  l.position.set(x, y, z);
  return [l];
};
export const boards = (w, h, col, step = 0.42, gable = 0) => {
  const n = Math.round(w / step),
    out = [];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n,
      H = h + (gable ? gable * (1 - Math.abs(x) / (w / 2)) : 0);
    out.push(box(w / n - 0.03, H, 0.12, jit(col, 0.16), x, 0, rr(-0.025, 0.025)));
  }
  return out;
};
export const wall = (parts, x, z, ry) => {
  const g = group(parts);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  return g;
};
export const slope = (run, rise, len, col, side) => {
  const L = Math.hypot(run, rise),
    n = Math.round(len / 0.5),
    g = new T.Group();
  for (let i = 0; i < n; i++) {
    const l = L + rr(-0.05, 0.3),
      b = box(l, 0.13, len / n - 0.03, jit(col, 0.2), l / 2, rr(0, 0.05), -len / 2 + ((i + 0.5) * len) / n);
    g.add(b);
    if (rnd() < 0.18) g.add(box(rr(0.6, 1.1), 0.1, len / n + 0.1, jit(col, 0.34), l * rr(0.3, 0.75), 0.12, b.position.z));
  }
  if (WINTER) g.add(box(L * 0.96, 0.17, len - 0.12, "#f5f9fc", L * 0.5, 0.14, 0));
  const o = group(g);
  g.rotation.z = -Math.atan2(rise, run);
  o.rotation.y = side < 0 ? Math.PI : 0;
  return o;
};
export const win = (w, h, x, y, z, ry = 0) => {
  const g = group(
    pane(w, h, 0, 0, 0),
    box(w + 0.3, 0.13, 0.2, "#f3e7cd", 0, h / 2, 0),
    box(w + 0.36, 0.13, 0.28, "#f3e7cd", 0, -h / 2 - 0.13, 0),
    ...[-1, 1].map((s) => box(0.13, h, 0.18, "#f3e7cd", (s * (w + 0.12)) / 2, -h / 2, 0)),
    box(0.07, h, 0.13, "#f3e7cd", 0, -h / 2, 0),
    box(w, 0.07, 0.13, "#f3e7cd", 0, 0, 0),
  );
  g.position.set(x, y, z);
  g.rotation.y = ry;
  return g;
};
export const deck = (w, d, y, legs, col = "#a9734a") => {
  const g = new T.Group(),
    n = Math.round(w / 0.42);
  for (let i = 0; i < n; i++)
    g.add(box(w / n - 0.04, 0.12, d + rr(-0.1, 0.25), jit(col, 0.2), -w / 2 + ((i + 0.5) * w) / n, y - 0.12, rr(-0.05, 0.05)));
  for (let x = -w / 2 + 0.15; x <= w / 2; x += (w - 0.3) / Math.max(1, Math.round(w / 2.4)))
    for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) g.add(box(0.2, legs, 0.2, jit("#5c3f2e"), x, y - legs, z));
  return g;
};
export const rail = (a, b, h = 0.95, c = "#8a5b3a") => {
  const A = V(...a),
    B = V(...b),
    n = Math.max(1, Math.round(A.distanceTo(B) / 1.3)),
    g = new T.Group();
  for (let i = 0; i <= n; i++) {
    const p = A.clone().lerp(B, i / n);
    g.add(box(0.12, h + 0.08, 0.12, jit(c), p.x, p.y, p.z));
  }
  for (const k of [0.5, 1]) g.add(beam([a[0], a[1] + h * k, a[2]], [b[0], b[1] + h * k, b[2]], 0.09, c));
  return g;
};
export const chimney = (x, y0, z, H) =>
  group(
    ...Array.from({ length: Math.round(H / 0.36) }, (_, i) =>
      box(0.86 + rr(-0.05, 0.05), 0.35, 0.86 + rr(-0.05, 0.05), jit("#8d8078", 0.14), x, y0 + i * 0.36, z),
    ),
    box(1.1, 0.18, 1.1, "#5f5a5a", x, y0 + H, z),
    box(0.36, 0.45, 0.36, "#b8663c", x, y0 + H + 0.18, z),
  );
/** A timber house. o: porch, lift (stilts), lean (a side room), top colour. */
export const house = (wallC, roofC, w = 5, d = 7, h = 3, { lift = 0, lean = 0, trim = "#4c3a34", side = "#4f6a74" } = {}) => {
  const up = w * 0.62,
    y = 0.35 + lift,
    b = new T.Group();
  b.position.y = y;
  b.add(
    wall(boards(w, h, wallC, 0.42, up), 0, d / 2, 0),
    wall(boards(w, h, wallC, 0.42, up), 0, -d / 2, 0),
    wall(boards(d, h, wallC), w / 2, 0, 1.5708),
    wall(boards(d, h, wallC), -w / 2, 0, 1.5708),
  );
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(box(0.26, h, 0.26, trim, (x * w) / 2, 0, (z * d) / 2));
  b.add(box(w + 0.2, 0.2, 0.2, trim, 0, h - 0.1, d / 2 + 0.03));
  for (const s of [-1, 1]) {
    const q = slope(w / 2 + 0.55, up + 0.55 * (up / (w / 2)), d + 1.1, roofC, s);
    q.position.y = h + up + 0.1;
    b.add(q, beam([0, h + up + 0.02, d / 2 + 0.5], [s * (w / 2 + 0.5), h - 0.5 * (up / (w / 2)), d / 2 + 0.5], 0.2, "#f0dcb8"));
  }
  b.add(box(0.4, 0.2, d + 1.2, jit(roofC, 0.3), 0, h + up + 0.1, 0));
  b.add(
    box(1.15, 2.1, 0.16, "#5d3d2c", 0, 0, d / 2 + 0.05),
    box(1.45, 0.16, 0.26, "#f0dcb8", 0, 2.1, d / 2 + 0.05),
    box(0.1, 0.12, 0.1, "#e3b45a", 0.38, 1, d / 2 + 0.16),
  );
  for (const s of [-1, 1])
    b.add(
      win(0.85, 1.05, s * w * 0.32, 1.65, d / 2 + 0.08),
      win(0.95, 1.05, w / 2 + 0.08, 1.65, s * d * 0.24, 1.5708),
      win(0.95, 1.05, -w / 2 - 0.08, 1.65, s * d * 0.24, 1.5708),
    );
  b.add(win(0.8, 0.95, 0, h + up * 0.36, d / 2 + 0.08));
  const roofAt = h + up * 0.45;
  b.add(chimney(w * 0.26, roofAt - 0.5, -d * 0.18, up * 0.55 + 1.6));
  const D = 1.9;
  b.add(
    deck(w + 1.4, D, 0, 0.5 + lift, "#b07a4e").translateZ(d / 2 + D / 2),
    rail([-w / 2 - 0.6, 0, d / 2 + D], [-0.9, 0, d / 2 + D]),
    rail([0.9, 0, d / 2 + D], [w / 2 + 0.6, 0, d / 2 + D]),
    rail([w / 2 + 0.6, 0, d / 2 + 0.1], [w / 2 + 0.6, 0, d / 2 + D]),
  );
  for (let i = 1; i <= Math.ceil((lift + 0.35) / 0.28); i++) b.add(box(1.5, 0.12, 0.42, jit("#a9734a"), 0, -i * 0.28, d / 2 + D + i * 0.36));
  if (lift) b.add(deck(w + 0.5, d + 0.4, 0, lift + 0.6));
  if (lean) {
    const q = group(
        wall(boards(d * 0.62, 2, side), lean, 0, 1.5708),
        wall(boards(lean, 2.3, side), lean / 2, d * 0.31, 0),
        wall(boards(lean, 2.3, side), lean / 2, -d * 0.31, 0),
        win(0.8, 0.8, lean / 2, 1.3, d * 0.31 + 0.08),
      ),
      t = slope(lean + 0.4, 0.95, d * 0.62 + 0.6, "#5d7681", 1);
    t.position.y = 2.95;
    q.add(t);
    q.position.x = w / 2;
    b.add(q);
  }
  return group(bake(b), ...glow(0, y + 2.2, d / 2 + 2));
};
/** Its tower, or its sails alone, which turn. */
export const mill = (part) => {
  const g = new T.Group(),
    H = 8.4,
    n = 32; // boards round a tapering tower, a gallery, a slate cap
  const R = (y) => 2.9 - (1.15 * y) / H;
  g.add(
    mesh(new T.CylinderGeometry(R(H) - 0.08, R(0) - 0.08, H, 16).translate(0, H / 2, 0), "#7b4c33"),
    mesh(new T.CylinderGeometry(3.05, 3.3, 1.1, 12).translate(0, 0.4, 0), "#8d857b"),
  );
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283,
        y0 = 0.9 + k * 2.5,
        y1 = Math.min(H, y0 + 2.5),
        rm = R((y0 + y1) / 2),
        m = box((6.283 * rm) / n - 0.02, y1 - y0 + rr(0, 0.12), 0.12, jit(k === 0 ? "#b96a40" : "#e6d3ae", 0.13), 0, -(y1 - y0) / 2, 0),
        h = group(m);
      h.position.set(Math.sin(a) * rm, (y0 + y1) / 2, Math.cos(a) * rm);
      h.rotation.set(-0.136, a, 0, "YXZ");
      g.add(h);
    }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283,
      b = ((i + 1) / 14) * 6.283,
      P = (t, r2, y) => [Math.sin(t) * r2, y, Math.cos(t) * r2];
    const f = box(1.55, 0.12, 1.25, jit("#a9734a"), 0, 0, 3.05),
      h = group(f);
    h.position.y = 3.3;
    h.rotation.y = a;
    g.add(
      h,
      beam(P(a, 3.6, 3.4), P(a, 3.6, 4.35), 0.11, "#8a5b3a"),
      beam(P(a, 3.6, 4.35), P(b, 3.6, 4.35), 0.09, "#8a5b3a"),
      beam(P(a, 3.5, 3.3), P(a, 2.65, 2), 0.13, "#5c3f2e"),
    );
  }
  for (let i = 0; i < 12; i++)
    for (let k = 0; k < 3; k++) {
      const a0 = 0.08 + k * 0.5,
        m = box(1.05 - k * 0.27, 0.12, 1.15, jit("#4f6a74", 0.2)),
        h = group(m);
      m.position.set(0, 0, 0);
      h.position.set(0, 0, 0);
      m.rotation.x = 1.5708 - a0 - 0.32;
      m.position.set(0, Math.sin(a0 + 0.24) * 2, Math.cos(a0 + 0.24) * 2);
      h.rotation.y = (i / 12) * 6.283;
      h.position.y = H;
      g.add(h);
    }
  g.add(box(1.25, 2.1, 0.3, "#5d3d2c", 0, 0.7, 2.75), win(0.8, 1, 0, 4.9, 2.36), win(0.7, 0.85, 0, 7, 2.04));
  if (part === "tower") return group(bake(g), ...glow(0, 3, 4.4, 60, 20));
  const s = new T.Group();
  s.position.set(0, 8.8, 2.75);
  for (let i = 0; i < 4; i++) {
    const b = new T.Group();
    b.rotation.z = i * 1.5708 + 0.45;
    b.add(box(0.22, 6.6, 0.2, "#6d4630", 0, 0, 0));
    for (let k = 0; k < 9; k++) b.add(box(1.5, 0.1, 0.12, jit("#8a5b3a"), 0.75, 1.35 + k * 0.6, 0.02));
    for (let k = 0; k < 3; k++) b.add(box(0.43, 4.9 - rr(0, 0.5), 0.05, jit("#f0dfba", 0.1), 0.33 + k * 0.45, 1.35, -0.05));
    s.add(b);
  }
  s.add(mesh(new T.CylinderGeometry(0.42, 0.42, 0.7, 8).rotateX(1.5708), "#5c3f2e"));
  return bake(group(s));
};
export const bridge = (L, W2) => {
  const g = new T.Group(),
    n = Math.round(L / 0.62),
    Y = (t) => 0.55 * Math.sin(t * 3.1416);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      b = box(L / n - 0.07, 0.2, W2 + rr(-0.12, 0.3), jit("#a87349", 0.2), (t - 0.5) * L, Y(t), rr(-0.06, 0.06));
    b.rotation.z = Math.atan2(Y(t + 0.01) - Y(t - 0.01), 0.02 * L);
    g.add(b);
  }
  for (const z of [-W2 / 2, W2 / 2]) {
    for (let i = 0; i < 4; i++) {
      const p = (t, y) => [(t - 0.5) * L, Y(t) + y, z],
        a = i / 3;
      g.add(beam(p(a, -0.9), p(a, 1.25 + rr(-0.05, 0.12)), 0.27, "#6d4630"));
      if (i < 3) g.add(beam(p(a, 1), p((i + 1) / 3, 1), 0.17, "#8a5b3a"));
    }
    g.add(beam([-L / 2, -0.2, z], [L / 2, -0.2, z], 0.3, "#5c3f2e"));
  }
  return bake(g);
};
/** A log cabin in few parts: thick round logs, a dark roof, a stone foot. */
export const cabin = (w = 5.4, d = 7, h = 3) => {
  const b = new T.Group(),
    up = w * 0.66,
    R = 0.27,
    n = Math.round(h / (R * 1.8)),
    step = h / n;
  b.position.y = 0.55;
  const log = (len, x, y, z, along) => {
    const o = mesh(new T.CylinderGeometry(R, R, len, 9).rotateZ(1.5708), jit("#96613f", 0.13), x, y, z);
    if (along) o.rotation.y = 1.5708;
    for (const s of [-1, 1]) {
      const e = mesh(new T.CylinderGeometry(R * 0.82, R * 0.82, 0.04, 9).rotateZ(1.5708), "#d9a873", 0, 0, 0);
      e.position.x = (s * (len + 0.03)) / 2;
      o.add(e);
    }
    return o;
  };
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) b.add(log(w + 0.9, 0, (i + 0.5) * step, (s * d) / 2), log(d + 0.9, (s * w) / 2, (i + 0.95) * step, 0, true));
  for (let y = h + R; y < h + up - 0.3; y += step) for (const s of [-1, 1]) b.add(log(w * (1 - (y - h) / up) + 0.1, 0, y, (s * d) / 2));
  for (const s of [-1, 1]) {
    const q = slope(w / 2 + 0.75, up + 0.75 * (up / (w / 2)), d + 1.7, "#5b4a48", s);
    q.position.y = h + up + 0.22;
    b.add(q, beam([0, h + up + 0.12, d / 2 + 0.8], [s * (w / 2 + 0.7), h + 0.12 - 0.7 * (up / (w / 2)), d / 2 + 0.8], 0.24, "#c08a5a"));
  }
  b.add(box(0.46, 0.24, d + 1.8, "#4a3b3a", 0, h + up + 0.22, 0));
  for (let i = 0; i < 26; i++) {
    const t = i / 26,
      P = 2 * (w + d + 0.8),
      u = t * P,
      W3 = w + 0.4,
      D3 = d + 0.4,
      [x, z] =
        u < W3
          ? [u - W3 / 2, D3 / 2]
          : u < W3 + D3
            ? [W3 / 2, D3 / 2 - (u - W3)]
            : u < 2 * W3 + D3
              ? [W3 / 2 - (u - W3 - D3), -D3 / 2]
              : [-W3 / 2, -D3 / 2 + (u - 2 * W3 - D3)];
    const k = mesh(new T.DodecahedronGeometry(rr(0.42, 0.56), 0), jit("#8f8b84", 0.14), x, -0.3, z);
    k.scale.y = 0.8;
    b.add(k);
  }
  b.add(
    box(1.25, 2.15, 0.2, "#5b3a2a", 0, 0, d / 2 + 0.28),
    box(1.6, 0.2, 0.3, "#d9a873", 0, 2.15, d / 2 + 0.28),
    box(0.11, 0.13, 0.1, "#e3b45a", 0.4, 1, d / 2 + 0.4),
    box(1.9, 0.22, 1, jit("#8f8b84"), 0, -0.25, d / 2 + 0.75),
    box(2.3, 0.22, 0.9, jit("#8f8b84"), 0, -0.47, d / 2 + 1.35),
  );
  for (const s of [-1, 1])
    b.add(
      win(0.9, 1, s * w * 0.32, 1.6, d / 2 + 0.3),
      win(1.1, 1.05, w / 2 + 0.3, 1.6, s * d * 0.22, 1.5708),
      win(1.1, 1.05, -w / 2 - 0.3, 1.6, s * d * 0.22, 1.5708),
    );
  b.add(win(0.85, 0.9, 0, h + up * 0.34, d / 2 + 0.3));
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 5 - k; i++) {
      const o = mesh(
        new T.CylinderGeometry(0.2, 0.2, 1.1, 8).rotateZ(1.5708),
        jit("#c08a5a"),
        w / 2 + 1,
        -0.25 + k * 0.35,
        -0.8 + (i + k / 2) * 0.41,
      );
      b.add(o);
    }
  const at = h + up * 0.45;
  b.add(chimney(w * 0.26, at - 0.4, -d * 0.18, up * 0.55 + 1.5));
  return group(bake(b), ...glow(0, 2.6, d / 2 + 2.2));
};
export const hay = () => group(mesh(new T.CylinderGeometry(1, 1, 1.5, 20).rotateZ(1.57), (x) => mix("#dcbd72", "#c49a52", Math.abs(x)), 0, 0.95, 0));
export const boat = (col) => {
  const b = new T.Group();
  for (let k = 0; k < 4; k++)
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const f = (j) => {
            const u = (j / 9) * 2 - 1,
              wd = (0.45 + k * 0.17) * (1 - Math.abs(u) ** 2.6);
            return [u * (2 + k * 0.13), 0.02 + k * 0.2 + 0.3 * u * u, s * wd];
          },
          A = f(i),
          B = f(i + 1),
          m = mesh(new T.BoxGeometry(0.07, 0.23, V(...A).distanceTo(V(...B)) + 0.05), jit(k === 3 ? "#f0dcb8" : col, 0.12));
        m.position.lerpVectors(V(...A), V(...B), 0.5);
        m.lookAt(V(...B));
        b.add(m);
      }
  b.add(box(3.1, 0.08, 0.8, "#6d4630", 0, 0.05, 0));
  for (const x of [-1, 0, 1]) b.add(box(0.36, 0.09, 1.7 - Math.abs(x) * 0.4, jit("#b98253"), x, 0.5, 0));
  b.add(beam([-0.5, 0.75, 0.4], [1.5, 0.85, 1.7], 0.08, "#d9a873"), beam([-0.5, 0.75, -0.4], [1.2, 0.85, -1.7], 0.08, "#d9a873"));
  return bake(b);
};
export const cat = () =>
  group(
    ball(0.2, "#d98b45", 0, 0.2, 0, 0.8, 1.15, 0.8),
    ball(0.13, "#d98b45", 0, 0.5),
    ...[-1, 1].map((s) => mesh(new T.ConeGeometry(0.05, 0.1, 4), "#c0713a", s * 0.075, 0.63, 0)),
    ...[0.12, 0.22, 0.32].map((y) => ball(0.15 - Math.abs(y - 0.18) * 0.2, "#b9662f", 0, y, 0.055, 0.8, 0.12, 0.9)),
    limb([0.1, 0.06, 0.08], [0.17, -0.2, 0.12], 0.035, 0.032, "#d98b45"),
    limb([0.17, -0.2, 0.12], [0.1, -0.36, 0.12], 0.032, 0.025, "#b9662f"),
  );
