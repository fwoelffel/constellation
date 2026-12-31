// The hand-painted look: light in three steps, patches of colour over every surface, and the shapes everything is made of.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { C, mix, rnd, rr, V } from "./look.js";

export const painted = (o = {}, k = 0.12, f = 1) => {
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...o });
  m.customProgramCacheKey = () => `${k}/${f}/${o.side}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace(
      "#include <lights_lambert_pars_fragment>",
      T.ShaderChunk.lights_lambert_pars_fragment.replace(
        "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );",
        "float nl = dot(geometryNormal, directLight.direction); float dotNL = .34*smoothstep(.0,.07,nl)+.33*smoothstep(.33,.41,nl)+.27*smoothstep(.7,.78,nl);",
      ),
    );
    if (!s.fragmentShader.includes("float nl =")) console.error("no light steps");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
      varying vec3 vP; float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
      )
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\n" + (o.side === T.DoubleSide ? "normal = normalize(vNormal);" : ""),
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      float q=n3(vP*${(1.3 * f).toFixed(3)})*.6+n3(vP*${(3.7 * f).toFixed(3)})*.4; float big=n3(vP*${f.toFixed(3)}*.33+7.); q=smoothstep(.36,.42,q)*.5+smoothstep(.55,.61,q)*.5; float w=smoothstep(.3,.7,big);
      diffuseColor.rgb*=1.+${(k * 0.55).toFixed(3)}*(q*2.-1.); diffuseColor.rgb*=mix(vec3(.86,.99,1.1),vec3(1.08,1.01,.88),w*.75+q*.25);`,
      );
  };
  return m;
};
export const stoneM = painted({ flatShading: true }, 0.1, 1.4),
  matte = painted(),
  leafy = painted({ side: T.DoubleSide }, 0.2, 1.1),
  soil = painted({ side: T.DoubleSide }, 0.1, 0.16),
  tuftM = painted({ side: T.DoubleSide }, 0.1, 2),
  hillM = painted({ side: T.DoubleSide }, 0.16, 1.2);
export const tint = (g, fn) => {
  // colour each vertex
  const p = g.attributes.position,
    n = g.attributes.normal,
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = typeof fn === "function" ? fn(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)) : C(fn);
    k.toArray(c, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  return g;
};
export const mesh = (g, col, x = 0, y = 0, z = 0, m = matte) => {
  const o = new T.Mesh(tint(g, col), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
};
export const group = (...a) => {
  const g = new T.Group();
  a.flat().forEach((x) => g.add(x));
  return g;
};
export const soft = (g, col, facet = 0.5, jitter = 0.09) => {
  // facets half melted into the round shape, each with its own shade
  g.computeVertexNormals();
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position,
    n = g.attributes.normal,
    c = new Float32Array(p.count * 3),
    A = new T.Vector3(),
    B = new T.Vector3(),
    D = new T.Vector3(),
    N = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, i + 1).sub(A);
    D.fromBufferAttribute(p, i + 2).sub(A);
    B.cross(D).normalize();
    const j = 1 + rr(-jitter, jitter),
      hue = rr(-0.012, 0.012);
    for (let k = i; k < i + 3; k++) {
      N.fromBufferAttribute(n, k).lerp(B, facet).normalize();
      n.setXYZ(k, N.x, N.y, N.z);
      col(p.getX(k), p.getY(k), p.getZ(k))
        .clone()
        .offsetHSL(hue, 0, 0)
        .multiplyScalar(j)
        .toArray(c, k * 3);
    }
  }
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  const o = new T.Mesh(g, leafy);
  o.castShadow = o.receiveShadow = true;
  return o;
};
export const shell = (list) => {
  // list of [position, normal, colour] vertices, three by three
  const g = new T.BufferGeometry();
  for (const [i, k] of [
    [0, "position"],
    [1, "normal"],
    [2, "color"],
  ])
    g.setAttribute(
      k,
      new T.Float32BufferAttribute(
        list.flatMap((v) => v[i].toArray()),
        3,
      ),
    );
  const o = new T.Mesh(g, leafy);
  o.castShadow = o.receiveShadow = true;
  return o;
};
export const limb = (a, b, r1, r2, c = "#7d5540") => {
  const A = V(...a),
    B = V(...b),
    o = mesh(new T.CylinderGeometry(r2, r1, A.distanceTo(B), 7), c);
  o.position.lerpVectors(A, B, 0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize());
  return o;
};
export const jit = (c, k = 0.12) => mix(c, rnd() < 0.5 ? "#2e2a30" : "#ffd9a0", rr(0, k * 1.6)).getHex();
export const box = (w, h, d, col, x = 0, y = 0, z = 0) => mesh(new T.BoxGeometry(w, h, d), col, x, y + h / 2, z);
export const bake = (g) => {
  // one mesh for all the boards of a building
  g.updateMatrixWorld(true);
  const all = [],
    gone = [];
  g.traverse((o) => {
    if (o.isMesh && o.material === matte) {
      const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(q.attributes)) if (!["position", "normal", "color"].includes(k)) q.deleteAttribute(k);
      all.push(q.applyMatrix4(o.matrixWorld));
      gone.push(o);
    }
  });
  gone.forEach((o) => o.removeFromParent());
  const m = new T.Mesh(mergeGeometries(all), matte);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return g;
};
export const beam = (a, b, t, c) => {
  const A = V(...a),
    B = V(...b),
    o = mesh(new T.BoxGeometry(t, t, A.distanceTo(B) + t * 0.5), jit(c));
  o.position.lerpVectors(A, B, 0.5);
  o.lookAt(B);
  return o;
};
export const ball = (r, col, x, y, z = 0, sx = 1, sy = 1, sz = 1) => {
  const o = mesh(new T.SphereGeometry(r, 14, 10), col, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
};
