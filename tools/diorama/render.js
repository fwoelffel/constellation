// Takes the pictures: many passes of a scene, whose sun, sky and pixels move a little from one to the next, for soft shadows and smooth edges.
import * as T from "three";
import { cl, EYE, FOV, H, HOR, NIGHT, P, ss, V, W } from "./look.js";

const cam = new T.PerspectiveCamera(FOV, W / H, 0.5, 2500);
cam.position.set(0, EYE, 0);
const r = new T.WebGLRenderer({ antialias: false });
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
r.autoClear = false;
r.setClearColor(0, 0);
const light = (color) => {
  const l = new T.DirectionalLight(color, 1),
    s = l.shadow;
  l.castShadow = true;
  s.mapSize.set(4096, 4096);
  s.camera.near = 1;
  s.camera.far = 700;
  return l;
};
const sun = light(P.sun),
  dome = light(P.sky),
  SUN = NIGHT ? V(-0.62, 0.62, -0.2) : V(-0.74, 0.52, 0.34);
const lights = new T.Group().add(sun, sun.target, dome, dome.target, new T.AmbientLight(P.sky, NIGHT ? 0.35 : 0.55));
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  sheet = new T.Scene(),
  i = { value: null };
const quad = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.ShaderMaterial({
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneFactor,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: { i },
    vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: "varying vec2 u;uniform sampler2D i;void main(){gl_FragColor=texture2D(i,u);}",
  }),
);
quad.frustumCulled = false;
sheet.add(quad);
const halton = (n, b) => {
  let f = 1,
    x = 0;
  while (n) {
    f /= b;
    x += f * (n % b);
    n = Math.floor(n / b);
  }
  return x;
};

/**
 * A window of the page, `scale` pixels for one of it, as linear colours: red, green, blue and what they cover, from the top.
 * `aim`: where the shadows are, and how far around, in metres.
 */
export async function shoot(things, { x, y, w, h, scale = 2, passes = 64, aim: [ax, ad, reach] }) {
  const [pw, ph] = [Math.round(w * scale), Math.round(h * scale)],
    scene = new T.Scene().add(lights, ...things);
  scene.fog = new T.Fog(P.fog, 90, 1700);
  r.setSize(pw, ph, false);
  const target = (type) => new T.WebGLRenderTarget(pw, ph, { type, minFilter: T.NearestFilter, magFilter: T.NearestFilter }),
    one = target(T.HalfFloatType),
    sum = target(T.FloatType);
  i.value = one.texture;
  for (const l of [sun, dome]) {
    const k = l.shadow.camera;
    k.left = k.bottom = -reach;
    k.right = k.top = reach;
    k.updateProjectionMatrix();
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.12 * Math.min(1, reach / 190 + 0.15);
    l.target.position.set(ax, 0, -ad);
  }
  r.setRenderTarget(sum);
  r.clear();
  for (let n = 1; n <= passes; n++) {
    const [a, b, c, e] = [2, 3, 5, 7].map((q) => halton(n, q));
    cam.setViewOffset(W * scale, H * scale, x * scale + a - 0.5, (y + H / 2 - HOR) * scale + b - 0.5, pw, ph);
    sun.position
      .copy(SUN)
      .normalize()
      .multiplyScalar(300)
      .add(V((a - 0.5) * 26, (b - 0.5) * 26, (c - 0.5) * 26))
      .add(sun.target.position);
    sun.intensity = P.sunI;
    const up = 0.12 + 0.88 * c,
      turn = e * 6.2832,
      q = Math.sqrt(1 - up * up);
    dome.position
      .set(q * Math.cos(turn), up, q * Math.sin(turn))
      .multiplyScalar(300)
      .add(dome.target.position);
    dome.intensity = P.skyI * 1.7;
    r.setRenderTarget(one);
    r.clear();
    r.render(scene, cam);
    r.setRenderTarget(sum);
    r.render(sheet, flat);
    if (n % 8 === 0) await new Promise((k) => setTimeout(k));
  }
  const raw = new Float32Array(pw * ph * 4),
    out = new Float32Array(raw.length);
  r.readRenderTargetPixels(sum, 0, 0, pw, ph, raw);
  for (let j = 0; j < ph; j++) for (let k = 0; k < pw * 4; k++) out[j * pw * 4 + k] = raw[(ph - 1 - j) * pw * 4 + k] / passes;
  one.dispose();
  sum.dispose();
  return { data: out, w: pw, h: ph };
}

/** The tone of the mockups, from linear light to the screen, for colours that cover fully. */
export const tone = ([a, b, c]) => {
  const k = [a, b, c].map((v) => v / (1 + Math.max(v - 0.75, 0) * 0.6)),
    grey = 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2],
    s = NIGHT ? 0.95 : 0.97;
  return k.map((v) => cl(grey + (v - grey) * s) ** (1 / 2.2));
};
/** A picture of a whole ground. `alphaAt`: how much of it stays, from its place on the page. */
export function finish({ data, w, h }, alphaAt = () => 1) {
  const image = new ImageData(w, h);
  for (let n = 0; n < w * h; n++) {
    const a = data[n * 4 + 3];
    if (a < 0.002) continue;
    const [p, q, s] = tone([0, 1, 2].map((k) => data[n * 4 + k] / a));
    image.data.set([p * 255, q * 255, s * 255, 255 * cl(a) * alphaAt(n % w, (n / w) | 0)], n * 4);
  }
  return image;
}
/** The end of a picture that goes round melts into its start. `more`: how many pixels it was drawn past its end. */
export function round(image, more) {
  const w = image.width - more,
    out = new ImageData(w, image.height);
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < w; x++) {
      const at = (u) => image.data.subarray((y * image.width + u) * 4, (y * image.width + u) * 4 + 4),
        one = at(x),
        t = x < more ? ss(0, 1, x / more) : 1,
        other = t < 1 ? at(x + w) : one;
      const [a, b] = [one[3] * t, other[3] * (1 - t)],
        all = a + b;
      if (all > 0) out.data.set([0, 1, 2].map((k) => (one[k] * a + other[k] * b) / all).concat(all), (y * w + x) * 4);
    }
  return out;
}
export const canvasOf = (image) => {
  const c = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
  c.getContext("2d").putImageData(image, 0, 0);
  return c;
};
