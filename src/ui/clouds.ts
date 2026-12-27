import type { GoalId } from "@/domain/goal";
import { follow, type Light, type Source } from "./lights";
import { COLLAPSE_MS } from "./motion";

const REST_MS = 80; // clouds are slow: 12 frames a second are enough when nothing else moves
const AWAKE_MS = 1500; // after a gesture, long enough for a throw or a flight
const STARS = 1400;
const CLOUD_SCALE = 1 / 3; // clouds are soft: drawn small, then enlarged
const LIGHT_SCALE = 1 / 10;
const FOCUS = 300; // px around the open goal
const REACH = 230; // px of the sky around a done star
const HELD = 0.8; // a star in hand lights the clouds it goes through, done or not
const HELD_LIT = 1.7;
const SLIDE = 1300;
const ACCOMPLISHED = 1.25; // power of a star whose whole constellation is done
const TIE = 0.55; // power of its links
const GATHER_MS = 480; // dust falls, then the new star lights up
const SETTLE_MS = 900; // the clouds let go
const BIRTHS = 4; // at once; the shader has as many wells
const GRAINS = 150;
const BLOW_MS = 1500; // what is left of a star that has exploded

const FULL = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const LIGHT_VERTEX = `#version 300 es
layout(location = 0) in vec4 light; // place and reach in px, level
uniform vec2 view;
out vec2 at;
out float level;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  level = light.w;
  vec2 place = (light.xy + at * light.z) / view;
  gl_Position = vec4(place.x * 2.0 - 1.0, 1.0 - place.y * 2.0, 0.0, 1.0);
}`;

const LIGHT = `#version 300 es
precision highp float;
in vec2 at;
in float level;
out vec4 color;
void main() {
  float fall = max(0.0, 1.0 - dot(at, at));
  color = vec4(fall * fall * level * 0.25, 0.0, 0.0, 1.0); // a quarter: several add up before the top
}`;

const CLOUDS = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec2 view;
uniform vec2 centre; // of the view, in the clouds
uniform float depth;
uniform float time;
uniform sampler2D light;
uniform vec4 wells[4]; // where a star is being born: place in px, pull, flash
uniform float well; // px
uniform vec4 focus; // of the view on the open goal: place and radius in px, strength
uniform vec4 fronts[4]; // shock waves: place and radius in px, strength
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float soft = 0.0; // out of focus: details are lost first
float fbm(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += mix(noise(p), 0.5, i > 1 ? soft : 0.0) * size;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    size *= 0.5;
  }
  return sum;
}

void main() {
  vec2 here = vec2(uv.x, 1.0 - uv.y) * view;
  float hollow = 0.0, flash = 0.0, front = 0.0;
  vec2 pushed = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 away = here - fronts[i].xy;
    float far = length(away), off = (far - fronts[i].z) / (well * 0.42);
    float ring = exp(-off * off) * fronts[i].w;
    pushed += away / max(far, 1.0) * ring;
    front += ring;
  }
  here -= pushed * well * 0.6;
  for (int i = 0; i < 4; i++) {
    vec2 away = here - wells[i].xy;
    float fall = exp(-dot(away, away) / (well * well));
    float turn = 1.9 * wells[i].z * fall;
    away = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * away;
    here = wells[i].xy + away * (1.0 + 0.9 * wells[i].z * fall); // clouds further away come closer
    hollow = max(hollow, wells[i].z * fall);
    flash += wells[i].w * fall * fall * fall;
  }
  vec2 aside = here - focus.xy;
  float far = length(aside) / focus.z;
  soft = focus.w * smoothstep(0.5, 1.5, far);
  float open = focus.w * exp(-far * far * 2.0);
  here = focus.xy + aside * (1.0 - 0.3 * open); // clouds draw aside
  vec2 p = ((here / view - 0.5) * view / depth + centre) / 430.0;
  vec2 bend = vec2(fbm(p + time * 0.006), fbm(p + 5.2 - time * 0.005));
  float body = fbm(p * 1.2 + 2.2 * bend);
  float veil = smoothstep(0.32, 0.78, body);
  float thread = pow(1.0 - abs(2.0 * fbm(p * 2.1 + 3.0 * bend + 11.0) - 1.0), 5.0);
  float lit = 1.0 - exp(-texture(light, uv).r * 4.0 * 1.1);

  vec3 cold = mix(vec3(0.10, 0.17, 0.42), vec3(0.24, 0.13, 0.40), smoothstep(0.35, 0.65, bend.x));
  vec3 warm = mix(vec3(0.72, 0.30, 0.44), vec3(0.86, 0.58, 0.30), smoothstep(0.38, 0.62, bend.y));
  vec3 cloud = cold * veil * 0.20;
  cloud += mix(cold * 1.4, warm, lit) * lit * (0.04 + 0.42 * veil + 0.28 * thread * veil);
  cloud *= (1.0 - 0.75 * hollow) * (1.0 - 0.5 * open) * (1.0 - 0.3 * soft);
  cloud += vec3(0.20, 0.30, 0.62) * flash * (0.25 + 0.75 * veil);
  cloud = cloud * (1.0 + 1.5 * front) + vec3(0.20, 0.30, 0.62) * front * 0.4 * (0.15 + 0.85 * veil);
  color = vec4(cloud, 1.0);
}`;

const SKY = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D clouds;
uniform float presence;
uniform float blaze; // 1 when a whole constellation shines
out vec4 color;

float linear(float c) { return pow(c, 2.2); }

void main() {
  float down = 1.0 - uv.y;
  vec3 top = vec3(4, 6, 15) / 255.0, middle = vec3(11, 18, 49) / 255.0, horizon = vec3(34, 44, 94) / 255.0;
  vec3 sky = down < 0.52 ? mix(top, middle, down / 0.52) : mix(middle, horizon, (down - 0.52) / 0.48);
  float dawn = length((vec2(uv.x, down) - vec2(0.5, 1.12)) / vec2(1.3, 0.6));
  sky = mix(vec3(55, 66, 124) / 255.0, sky, clamp(dawn / 0.7, 0.0, 1.0));
  sky += texture(clouds, uv).rgb * presence * (1.0 + 0.5 * blaze);
  // Links need 3:1 and titles more: the background never gets brighter than the horizon was,
  // but for the moment when only a constellation of done goals, all white and gold, is left on it.
  float shine = dot(vec3(linear(sky.r), linear(sky.g), linear(sky.b)), vec3(0.2126, 0.7152, 0.0722));
  sky *= pow(min(1.0, mix(0.05, 0.1, blaze) / max(shine, 0.0001)), 1.0 / 2.2);
  // Less than one level of noise hides the steps of a dark gradient.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = vec4(sky + (grain - 0.5) / 255.0, 1.0);
}`;

const STAR_VERTEX = `#version 300 es
layout(location = 0) in vec4 star; // place, distance, chance
uniform vec2 view;
uniform vec2 centre;
uniform float zoom;
uniform float time;
uniform float density;
uniform float soft;
out float shine;
const vec2 TILE = vec2(3600.0, 2400.0);
void main() {
  float near = 0.06 + 0.34 * star.z * star.z;
  vec2 place = mod(star.xy * TILE - centre * near, TILE) - TILE * 0.5;
  place = place * pow(zoom, near) / view * 2.0;
  gl_Position = vec4(place.x, -place.y, 0.0, 1.0);
  gl_PointSize = (1.0 + 1.3 * star.z * star.w) * density * (1.0 + 4.5 * soft * (0.4 + star.w));
  shine = (0.18 + 0.5 * star.w * star.w) * (0.8 + 0.2 * sin(time * (0.5 + star.w) + star.x * 90.0)) * (1.0 - 0.75 * soft);
}`;

const STAR = `#version 300 es
precision highp float;
in float shine;
uniform float presence;
uniform vec3 tint;
uniform float soft; // out of focus: a point becomes a disc, brighter at its edge
out vec4 color;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float round = mix(smoothstep(0.5, 0.2, r), smoothstep(0.5, 0.42, r) * (0.55 + 0.45 * smoothstep(0.2, 0.42, r)), soft);
  color = vec4(tint * shine * round * presence, 1.0);
}`;

// Dust falling into a star that is being born, each grain with a short trail.
const FALL_VERTEX = `#version 300 es
uniform vec2 view;
uniform vec2 place;
uniform float zoom;
uniform float age; // 1 when the star lights up
uniform float seed;
uniform float density;
out float shine;
float chance(float n) { return fract(sin(n * 127.1 + seed * 311.7) * 43758.5453); }
void main() {
  float grain = float(gl_VertexID / 5), lag = float(gl_VertexID % 5);
  float late = 0.35 * chance(grain + 0.3);
  float t = clamp((age - lag * 0.016 - late) / (1.0 - late), 0.0, 1.0);
  float away = (45.0 + 150.0 * chance(grain + 0.1)) * (1.0 - pow(t, 2.4));
  float angle = 6.2832 * chance(grain + 0.7) + 2.8 * t * t;
  vec2 at = (place + vec2(cos(angle), sin(angle)) * away * zoom) / view;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
  gl_PointSize = (1.6 + 1.8 * chance(grain + 0.9)) * density * (1.0 - 0.12 * lag);
  shine = smoothstep(0.0, 0.3, t) * step(t, 0.995) * (1.0 - 0.18 * lag) * (0.45 + 0.55 * chance(grain + 0.5));
}`;

// What an exploded star throws: fast at first, then slowed down by the gas.
const BLOW_VERTEX = `#version 300 es
uniform vec2 view;
uniform vec2 place;
uniform float zoom;
uniform float age; // 1 when all is over
uniform float seed;
uniform float density;
out float shine;
float chance(float n) { return fract(sin(n * 127.1 + seed * 311.7) * 43758.5453); }
void main() {
  float grain = float(gl_VertexID / 5), lag = float(gl_VertexID % 5);
  float t = max(0.0, age - lag * 0.007);
  float speed = chance(grain + 0.1);
  float away = (40.0 + 250.0 * speed * speed) * (1.0 - exp(-5.0 * t));
  float angle = 6.2832 * chance(grain + 0.7) + 0.35 * t;
  vec2 at = (place + vec2(cos(angle), sin(angle)) * away * zoom) / view;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
  gl_PointSize = (1.8 + 2.4 * chance(grain + 0.9)) * density * (1.0 - 0.12 * lag);
  float life = 0.45 + 0.55 * chance(grain + 0.3);
  shine = pow(max(0.0, 1.0 - t / life), 1.4) * (1.0 - 0.18 * lag) * (0.5 + 0.5 * chance(grain + 0.5));
}`;

const PALE = [0.84, 0.88, 1] as const;
const WARM = [1, 0.8, 0.48] as const;

type Target = { frame: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number };

type Glow = { stars: readonly HTMLElement[]; power: number; wait: number | null; reach: number | null };
type Birth = { star: HTMLElement; start: number; seed: number };
type Blast = { x: number; y: number; isLit: boolean; start: number; seed: number }; // px of the sky

const msOf = ({ style }: HTMLElement | SVGElement, name: string) => parseFloat(style.getPropertyValue(name));
const powerOf = (star: HTMLElement) =>
  (star.classList.contains("ghost") ? 0.35 : 1) * (1 - 0.25 * Number(star.dataset.blur ?? 0)); // the open goal has the light

/**
 * A sky with depth: clouds and stars far behind the goals move less than them, and done goals light the clouds.
 * null when the browser cannot draw it without hurting: the style sheet has a still sky.
 */
export function createNebula(canvas: HTMLCanvasElement) {
  const night = canvas.parentElement!;
  const gl = canvas.getContext("webgl2", {
    alpha: false, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const isDeep = gl.getExtension("EXT_color_buffer_float") !== null;

  function program(vertex: string, fragment: string) {
    const made = gl!.createProgram();
    for (const [type, source] of [[gl!.VERTEX_SHADER, vertex], [gl!.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      gl!.attachShader(made, shader);
    }
    gl!.linkProgram(made);
    if (!gl!.getProgramParameter(made, gl!.LINK_STATUS)) return null;
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl!.getUniformLocation(made, name));
      return places.get(name)!;
    };
    return { use: () => gl!.useProgram(made), at };
  }
  const lighting = program(LIGHT_VERTEX, LIGHT);
  const clouding = program(FULL, CLOUDS);
  const composing = program(FULL, SKY);
  const dusting = program(STAR_VERTEX, STAR);
  const falling = program(FALL_VERTEX, STAR);
  const blowing = program(BLOW_VERTEX, STAR);
  if (!lighting || !clouding || !composing || !dusting || !falling || !blowing) return null;

  function attribute(perInstance: boolean) {
    const array = gl!.createVertexArray();
    const buffer = gl!.createBuffer();
    gl!.bindVertexArray(array);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
    gl!.enableVertexAttribArray(0);
    gl!.vertexAttribPointer(0, 4, gl!.FLOAT, false, 0, 0);
    if (perInstance) gl!.vertexAttribDivisor(0, 1);
    return { array, buffer };
  }
  const nothing = gl.createVertexArray();
  const lamps = attribute(true);
  const dust = attribute(false);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: STARS * 4 }, Math.random), gl.STATIC_DRAW);

  function target(): Target {
    const texture = gl!.createTexture();
    const frame = gl!.createFramebuffer();
    gl!.bindTexture(gl!.TEXTURE_2D, texture);
    for (const side of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T]) gl!.texParameteri(gl!.TEXTURE_2D, side, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, frame);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, texture, 0);
    return { frame, texture, width: 0, height: 0 };
  }
  const glow = target();
  const clouds = target();

  function fit(into: Target, scale: number) {
    const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    if (into.width === w && into.height === h) return;
    Object.assign(into, { width: w, height: h });
    gl!.bindTexture(gl!.TEXTURE_2D, into.texture);
    if (isDeep) gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA16F, w, h, 0, gl!.RGBA, gl!.HALF_FLOAT, null);
    else gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
  }

  function paintOn(into: Target | null) {
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, into?.frame ?? null);
    gl!.viewport(0, 0, into?.width ?? canvas.width, into?.height ?? canvas.height);
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  /** What moves on its own stops; what answers a gesture does not. */
  const isResting = () => still.matches || night.classList.contains("paused");
  const lights = new Map<GoalId, Light>();
  let sources = new Map<GoalId, Glow>(); // by goal or by link: a link shines between its two stars
  const seen = new WeakSet<Element>(); // births and explosions happen once
  let births: Birth[] = [];
  let blasts: Blast[] = [];
  let feast: { count: string; since: number; start: number; chord: number } | null = null;
  let width = 0;
  let height = 0;
  let density = 1;
  let time = 40 * Math.random();
  let presence = 1;
  let isFirst = true;

  /** Where the sky is, as the camera left it. */
  function look() {
    const sky = night.querySelector<HTMLElement>(".sky")!;
    const [inner, outer] = [sky.getBoundingClientRect(), night.getBoundingClientRect()];
    const zoom = inner.width / sky.offsetWidth || 1;
    return { zoom, x: inner.left - outer.left, y: inner.top - outer.top, width: sky.offsetWidth, height: sky.offsetHeight };
  }

  /** Where a star is, moved by the springs or by a trip between galaxies. */
  function locate({ style, dataset }: HTMLElement, view: ReturnType<typeof look>) {
    const [, dx = 0, dy = 0, size = 1] = (/^translate\((\S+)px, (\S+)px\)(?: scale\((\S+)\))?$/.exec(style.transform) ?? [])
      .map((text) => (text === undefined ? undefined : Number(text)));
    const [left, top] = [parseFloat(style.left), parseFloat(style.top)];
    // The stars a trip leaves behind are placed in px of the view.
    return dataset.leaving === undefined
      ? { x: (left / 100) * view.width + dx, y: (top / 100) * view.height + dy, size }
      : { x: (left + dx - view.x) / view.zoom, y: (top + dy - view.y) / view.zoom, size: size / view.zoom };
  }

  // Each galaxy has its own sky: during a trip the clouds glide from what was in view to what will be.
  let shown = { x: 0, y: 0, zoom: 1 };
  let trip: { canvas: HTMLElement; from: typeof shown; turn: number } | null = null;
  const slide = { x: 0, y: 0 };

  /** The moment when all of it shines, from 0 to 1. */
  const chordAt = (age: number, chord: number) =>
    age < chord ? 0 : Math.min(1, (age - chord) / 200) * Math.min(1, Math.exp((chord + 200 - age) / 380));

  /** How much brighter the light of a feast makes what it reaches at `reach`. */
  function blaze(age: number, reach: number, chord: number): number {
    if (age < reach) return 0;
    return 0.4 + 1.5 * Math.exp((reach - age) / 260) + 2 * chordAt(age, chord);
  }

  function feastOf(sky: HTMLElement, now: number): typeof feast {
    const count = sky.dataset.feast;
    if (count === undefined || still.matches) return null;
    return feast?.count === count ? feast : { count, since: now, start: msOf(sky, "--start"), chord: msOf(sky, "--chord") };
  }

  let drawn = "";
  let lastView: ReturnType<typeof look> | null = null;
  const focus = { x: 0, y: 0, strength: 0 };
  let shining = 0; // of the chord: a gesture may stop the feast in the middle of it
  function scatter(
    grains: NonNullable<ReturnType<typeof program>>,
    x: number, y: number, zoom: number, age: number, seed: number, tint: readonly [number, number, number],
  ) {
    grains.use();
    gl!.uniform2f(grains.at("view"), width, height);
    gl!.uniform2f(grains.at("place"), x, y);
    gl!.uniform1f(grains.at("zoom"), zoom);
    gl!.uniform1f(grains.at("age"), age);
    gl!.uniform1f(grains.at("seed"), seed);
    gl!.uniform1f(grains.at("density"), density);
    gl!.uniform1f(grains.at("presence"), 1);
    gl!.uniform3f(grains.at("tint"), ...tint);
    gl!.drawArrays(gl!.POINTS, 0, GRAINS * 5);
  }

  /** True if there is more to come. */
  function draw(seconds: number, isDue: boolean): boolean {
    const view = look();
    const canvas = night.querySelector<HTMLElement>(".voyage canvas");
    const isTravelling = canvas !== null;
    if (canvas !== (trip?.canvas ?? null)) {
      trip = canvas && { canvas, from: shown, turn: 0 };
      if (canvas) blasts = [];
      // Another sky has replaced the last one: lights that are not in it go out where they were on screen.
      for (const light of canvas && lastView ? lights.values() : []) {
        light.x = (lastView!.x + light.x * lastView!.zoom - view.x) / view.zoom;
        light.y = (lastView!.y + light.y * lastView!.zoom - view.y) / view.zoom;
        light.size *= lastView!.zoom / view.zoom;
      }
      if (canvas && lastView) {
        focus.x = (lastView.x + focus.x * lastView.zoom - view.x) / view.zoom;
        focus.y = (lastView.y + focus.y * lastView.zoom - view.y) / view.zoom;
      }
    }
    lastView = view;
    if (trip) {
      // Behind the axis the sky turns around, things go the other way: a whole turn is about a screen of clouds.
      const [turn, tilt] = [Number(trip.canvas.dataset.turn), Number(trip.canvas.dataset.tilt)];
      const distance = ((turn - trip.turn) / (2 * Math.PI)) * SLIDE;
      slide.x -= distance * Math.cos(tilt);
      slide.y -= distance * Math.sin(tilt);
      trip.turn = turn;
    }
    const placed = new Map<GoalId, Source>();
    const now = performance.now();
    feast = feastOf(night.querySelector<HTMLElement>(".sky")!, now);
    const age = feast ? now - feast.since : 0;
    const isAblaze = feast !== null && age >= feast.start;
    for (const [id, { stars, power, wait, reach }] of sources) {
      const at = stars.map((star) => locate(star, view));
      const mean = (of: "x" | "y" | "size") => at.reduce((sum, place) => sum + place[of], 0) / at.length;
      const light = { x: mean("x"), y: mean("y"), size: mean("size"), power: power * Number(stars[0]!.style.opacity || 1), wait };
      if (feast && reach !== null) {
        const more = blaze(age, reach, feast.chord);
        light.size *= 1 + 0.16 * more;
        light.power *= stars.length > 1 && age < reach ? 0 : 1 + more;
      } else if (isAblaze) light.power *= 0.2;
      placed.set(id, light);
    }
    for (const star of night.querySelectorAll<HTMLElement>(".voyage .achieved")) {
      const power = powerOf(star) * Number(star.style.opacity || 1);
      placed.set(star.dataset.leaving!, { ...locate(star, view), power, wait: null });
    }
    const held = night.querySelector<HTMLElement>(".star.held");
    if (held) {
      const power = sources.has(held.dataset.goal!) ? HELD_LIT : HELD;
      placed.set(held.dataset.goal!, { ...locate(held, view), power, wait: null });
    }
    const isAtOnce = isFirst || still.matches;
    if (isAtOnce) for (const source of placed.values()) Object.assign(source, { wait: null });
    const isChanging = follow(lights, placed, isAtOnce ? 60 : seconds, isAtOnce || isTravelling || isAblaze) && !isAtOnce;
    isFirst = false;
    shining = Math.max(feast ? chordAt(age, feast.chord) : 0, shining * Math.exp(-seconds / 0.2));
    if (still.matches || shining < 0.01) shining = 0;
    const wanted = isTravelling ? 0 : 1;
    presence = Math.abs(presence - wanted) < 0.01 ? wanted : wanted + (presence - wanted) * Math.exp(-seconds / 0.16);

    const open = isTravelling ? null : night.querySelector<HTMLElement>(".focused .star.open");
    if (open) {
      const at = locate(open, view);
      // From one goal to the next the focus glides; from nowhere, it is there.
      const pace = isAtOnce || focus.strength === 0 ? 0 : Math.exp(-seconds / 0.14);
      focus.x = at.x + (focus.x - at.x) * pace;
      focus.y = at.y + (focus.y - at.y) * pace;
    }
    const sharp = open && !feast ? 1 : 0; // a constellation that shines is not blurred
    const blurred = isAtOnce ? sharp : sharp + (focus.strength - sharp) * Math.exp(-seconds / 0.17);
    focus.strength = Math.abs(blurred - sharp) < 0.004 ? sharp : blurred;

    births = still.matches ? [] : births.filter(({ start }) => now - start < GATHER_MS + SETTLE_MS);
    blasts = still.matches ? [] : blasts.filter(({ start }) => now - start < COLLAPSE_MS + BLOW_MS);
    const novas = blasts.map(({ x, y, isLit, start, seed }) => ({
      x: view.x + x * view.zoom, y: view.y + y * view.zoom, isLit, seed,
      before: Math.min(1, (now - start) / COLLAPSE_MS), after: Math.max(0, now - start - COLLAPSE_MS),
    }));

    const state = [view.x, view.y, view.zoom, width, height, sources.size, isTravelling, still.matches, focus.strength, Math.round(focus.x), Math.round(focus.y)].join();
    const isMoving = isChanging || presence !== wanted || isTravelling || feast !== null || shining > 0 || births.length > 0 || blasts.length > 0 || state !== drawn;
    if (!isMoving && !isDue) return false;
    drawn = state;
    if (!isResting()) time += seconds;

    // The point of the sky in the middle of the view. Without motion, the background stays where it is.
    const there = still.matches
      ? { x: 0, y: 0, zoom: 1 }
      : { x: (width / 2 - view.x) / view.zoom, y: (height / 2 - view.y) / view.zoom, zoom: view.zoom };
    const n = Number(canvas?.dataset.progress ?? 1);
    const progress = n * n * (3 - 2 * n);
    const between = (a: number, b: number) => a + (b - a) * progress;
    const from = trip?.from ?? there;
    shown = { x: between(from.x, there.x), y: between(from.y, there.y), zoom: between(from.zoom, there.zoom) };
    const { zoom, ...centre } = shown;
    const dolly = still.matches ? 0 : focus.strength; // a step forward

    fit(glow, LIGHT_SCALE);
    fit(clouds, CLOUD_SCALE);

    paintOn(glow);
    gl!.clearColor(0, 0, 0, 1);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE);
    lighting!.use();
    gl!.uniform2f(lighting!.at("view"), width, height);
    gl!.bindVertexArray(lamps.array);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, lamps.buffer);
    const values = [...lights.values()].flatMap(({ x, y, size, level }) => [
      view.x + x * view.zoom, view.y + y * view.zoom, REACH * view.zoom * size, level,
    ]);
    for (const { x, y, isLit, before, after } of novas) {
      const level = before < 1 ? 0 : Math.min(1, after / 50) * Math.exp(-after / 330);
      values.push(x, y, REACH * view.zoom * (1 + after / 1100), level * (isLit ? 3 : 1.6));
    }
    gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array(values), gl!.DYNAMIC_DRAW);
    gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, values.length / 4);
    gl!.disable(gl!.BLEND);

    gl!.bindVertexArray(nothing);
    paintOn(clouds);
    clouding!.use();
    gl!.bindTexture(gl!.TEXTURE_2D, glow.texture);
    gl!.uniform2f(clouding!.at("view"), width, height);
    gl!.uniform2f(clouding!.at("centre"), centre.x * 0.45 + slide.x, centre.y * 0.45 + slide.y);
    gl!.uniform1f(clouding!.at("depth"), zoom ** 0.45 * (1 + 0.05 * dolly));
    gl!.uniform1f(clouding!.at("time"), time);
    gl!.uniform1f(clouding!.at("well"), 130 * view.zoom);
    const cradles = births.map(({ star, start, seed }) => {
      const { x, y } = locate(star, view);
      return { x: view.x + x * view.zoom, y: view.y + y * view.zoom, seed, before: Math.min(1, (now - start) / GATHER_MS), after: Math.max(0, now - start - GATHER_MS) };
    });
    const wells = [...cradles, ...novas].slice(-BIRTHS);
    gl!.uniform4fv(clouding!.at("wells"), Array.from({ length: BIRTHS }, (_, i) => {
      if (!wells[i]) return [0, 0, 0, 0];
      const { x, y, before, after } = wells[i];
      const pull = after > 0 ? Math.exp(-after / 190) : before * before * (3 - 2 * before);
      return [x, y, pull, Math.min(1, after / 60) * Math.exp(-after / 230)];
    }).flat());
    gl!.uniform4f(
      clouding!.at("focus"), view.x + focus.x * view.zoom, view.y + focus.y * view.zoom, FOCUS * Math.sqrt(view.zoom), focus.strength,
    );
    gl!.uniform4fv(clouding!.at("fronts"), Array.from({ length: BIRTHS }, (_, i) => {
      const nova = novas[i];
      if (!nova || nova.before < 1) return [0, 0, 0, 0];
      return [nova.x, nova.y, 460 * view.zoom * (1 - Math.exp(-nova.after / 480)), Math.exp(-nova.after / 340)];
    }).flat());
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    paintOn(null);
    composing!.use();
    gl!.bindTexture(gl!.TEXTURE_2D, clouds.texture);
    gl!.uniform1f(composing!.at("presence"), 0.85 + 0.15 * presence);
    gl!.uniform1f(composing!.at("blaze"), shining);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    gl!.enable(gl!.BLEND);
    dusting!.use();
    gl!.uniform3f(dusting!.at("tint"), ...PALE);
    gl!.bindVertexArray(dust.array);
    gl!.uniform2f(dusting!.at("view"), width, height);
    gl!.uniform2f(dusting!.at("centre"), centre.x, centre.y);
    gl!.uniform1f(dusting!.at("zoom"), zoom * (1 + 0.12 * dolly));
    gl!.uniform1f(dusting!.at("soft"), focus.strength);
    gl!.uniform1f(dusting!.at("time"), time);
    gl!.uniform1f(dusting!.at("density"), density);
    gl!.uniform1f(dusting!.at("presence"), presence);
    gl!.drawArrays(gl!.POINTS, 0, STARS);
    gl!.bindVertexArray(nothing);
    for (const { x, y, before, seed } of cradles) if (before < 1) scatter(falling!, x, y, view.zoom, before, seed, PALE);
    for (const { x, y, after, seed, isLit } of novas) {
      if (after > 0) scatter(blowing!, x, y, view.zoom, after / BLOW_MS, seed, isLit ? WARM : PALE);
    }
    gl!.disable(gl!.BLEND);
    return isMoving;
  }

  let request = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = 0;
  let awakeUntil = 0;
  let isLost = false;

  function frame(now: number) {
    request = 0;
    if (isLost || !night.querySelector(".sky")) return;
    const elapsed = now - last;
    const isMoving = draw(Math.min(elapsed, 100) / 1000, !isResting() && elapsed >= REST_MS - 10);
    if (isMoving || elapsed >= REST_MS - 10) last = now;
    if (isMoving || now < awakeUntil) request = requestAnimationFrame(frame);
    else if (!isResting()) timer = setTimeout(next, REST_MS);
  }
  function next() {
    clearTimeout(timer);
    if (!request) request = requestAnimationFrame(frame);
  }
  function wake() {
    awakeUntil = performance.now() + AWAKE_MS;
    next();
  }

  /** After each render: which stars are lit, and where. */
  function sync() {
    const known = sources;
    sources = new Map(
      [...night.querySelectorAll<HTMLElement>("[data-goal].achieved")].map((star) => [
        star.dataset.goal!,
        {
          stars: [star],
          power: powerOf(star) * (star.classList.contains("accomplished") ? ACCOMPLISHED : 1),
          reach: star.classList.contains("chosen") ? msOf(star, "--reach") : null,
          wait: !known.has(star.dataset.goal!) && star.classList.contains("ignite")
            ? msOf(star, "--turn") / 1000 + 0.1
            : null,
        },
      ]),
    );
    for (const link of night.querySelectorAll<SVGElement>("[data-child].accomplished")) {
      const [parent, child] = [link.dataset.parent!, link.dataset.child!];
      const stars = [parent, child].flatMap((id) => sources.get(id)?.stars ?? []);
      sources.set(`${parent} ${child}`, {
        stars, power: TIE * Math.min(...stars.map(powerOf)), wait: null, reach: link.classList.contains("chosen") ? msOf(link, "--at") : null,
      });
    }
    for (const star of night.querySelectorAll<HTMLElement>("[data-goal].fresh")) {
      if (seen.has(star)) continue;
      seen.add(star);
      births = [...births, { star, start: performance.now(), seed: Math.random() }].slice(-BIRTHS);
    }
    for (const nova of night.querySelectorAll<SVGGElement>("[data-gone][transform]")) {
      if (seen.has(nova)) continue;
      seen.add(nova);
      const { e: x, f: y } = nova.transform.baseVal.getItem(0).matrix;
      const isLit = nova.classList.contains("lit");
      blasts = [...blasts, { x, y, isLit, start: performance.now(), seed: Math.random() }].slice(-BIRTHS);
    }
    wake();
  }

  const resizing = new ResizeObserver(() => {
    ({ clientWidth: width, clientHeight: height } = night);
    density = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    if (!isLost && night.querySelector(".sky")) draw(0, true); // resizing has just wiped it
    wake();
  });
  resizing.observe(night);

  const listeners = new AbortController();
  const { signal } = listeners;
  for (const type of ["pointerdown", "pointerup", "wheel", "keydown", "scroll"]) {
    window.addEventListener(type, wake, { signal, capture: true, passive: true });
  }
  still.addEventListener("change", wake, { signal });
  canvas.addEventListener("webglcontextlost", () => {
    isLost = true;
    night.style.removeProperty("--gather");
    canvas.hidden = true; // back to the still sky, until the next visit
  }, { signal });

  // A star waits for the dust only where there is some.
  night.style.setProperty("--gather", `${GATHER_MS}ms`);

  function dispose() {
    night.style.removeProperty("--gather");
    listeners.abort();
    resizing.disconnect();
    cancelAnimationFrame(request);
    clearTimeout(timer);
  }

  return { sync, dispose };
}
