// The small round pictures of the menu: a valley in each style, stars with their words or without, a house by a lake in the two ambiences, a home and firs for how much of the valley is there, the same tree in the four seasons, and a land in each colour of the interface. In flat facets lit from the left, and in daylight but for the night.
import type { ReactNode } from "react";
import { chance } from "./chance";
import { LIGHTS, mix, SEASONS, type Light, type Reveal, type Season } from "./season";
import type { StyleName } from "./styles";

const P = ({ c, d }: { c: string; d: string }) => <path fill={c} d={d} />;
const Dots = ({ c, d, w }: { c: string; d: string; w: number }) => <path stroke={c} strokeWidth={w} strokeLinecap="round" d={d} />;

const INK = { wood: "#b27c52", beam: "#7a4f3a", snow: "#ffffff", apple: "#cf6650", gold: "#f6d98c" };
/** Skies from the top down; hills and grass from the light to the shade, leaves from the shade to the light. */
const PAINTS: Record<Season, { sky: readonly [string, string]; hills: readonly [string, string]; grass: readonly [string, string, string]; leaves: readonly [string, string, string] }> = {
  winter: { sky: ["#b4caec", "#d5e0f4"], hills: ["#e1e8f4", "#bfcde3"], grass: ["#ffffff", "#e6edf7", "#d3ddee"], leaves: ["#7d8fae", "#a9b8d0", "#e6edf7"] },
  spring: { sky: ["#b5d6f3", "#dcebf5"], hills: ["#b3d5ae", "#97c1a0"], grass: ["#d3e59f", "#a0cc7e", "#8abd78"], leaves: ["#d38aa2", "#f1b2c1", "#ffe0e2"] },
  summer: { sky: ["#8fcbee", "#c4e6f2"], hills: ["#9cc5a5", "#7fb095"], grass: ["#c0d88a", "#88b96c", "#73aa69"], leaves: ["#4b8b5a", "#74ac61", "#adcf74"] },
  autumn: { sky: ["#f3c9b4", "#fbe2c2"], hills: ["#d7b28e", "#c1987b"], grass: ["#efd592", "#d2ab68", "#bf9860"], leaves: ["#a34c33", "#d0793e", "#f0b461"] },
};
/** The colours of the interface, as paint. */
const TINTS: Record<Season, string> = { winter: "#5f9fe0", spring: "#9fc060", summer: "#3f9a78", autumn: "#d0a060" };

type Mass = readonly [x: number, y: number, rx: number, ry: number, seed: number];
type Corner = readonly [x: number, y: number];
const SIDES = 7;
/** Leaves cut in facets: two rings of corners, and one path for each of five shades. */
function crown([x, y, rx, ry, seed]: Mass) {
  const paths = ["", "", "", "", ""];
  const ring = (far: number, turn: number, salt: number, dx: number, dy: number) =>
    Array.from({ length: SIDES }, (_, i): Corner => {
      const angle = ((i + turn + (chance(seed + salt + i) - 0.5) * 0.35) / SIDES) * 2 * Math.PI;
      const r = far * (0.9 + 0.2 * chance(seed + salt + i * 3.1));
      return [x + (Math.cos(angle) * r + dx) * rx, y + (Math.sin(angle) * r + dy) * ry];
    });
  const [outer, inner] = [ring(1, 0, 1, 0, 0), ring(0.52, 0.5, 40, -0.1, -0.16)];
  const cut = (corners: readonly Corner[], salt: number) => {
    const middle = (axis: 0 | 1) => corners.reduce((sum, corner) => sum + corner[axis] / corners.length, 0);
    // The light comes from above, on the left.
    const light = 0.5 - 0.3 * ((middle(0) - x) / rx) - 0.48 * ((middle(1) - y) / ry) + (chance(seed + salt) - 0.5) * 0.16;
    paths[Math.min(4, Math.max(0, Math.floor(light * 5)))] += `M${corners.map((corner) => corner.map((v) => v.toFixed(1)).join(" ")).join("L")}z`;
  };
  for (let i = 0; i < SIDES; i++) {
    const next = (i + 1) % SIDES;
    cut([outer[i]!, outer[next]!, inner[i]!], 80 + i);
    cut([inner[i]!, outer[next]!, inner[next]!], 100 + i);
  }
  cut(inner, 120);
  return paths;
}

const BOUGHS = "M20 25V8M20 23L12.5 16 9.5 10.5M12.5 16L8 16.5M20 20.5L27.5 14.5 30 8.5M27.5 14.5H32M20 15L15.5 9 15 5.5M20 13L24 8.5 24.5 4.5";
const SNOW = "M19.3 21.3L12.6 15.1 10 10.5M12 15.5L8.3 15.6M20.6 19L27.3 13.5 29.6 8.6M28 13.5H31.7M19.5 13.2L15.8 8.4 15.3 5.7M20.5 11.5L23.6 8 24.1 4.8";
const MASSES: readonly Mass[] = [
  [13.5, 17.5, 7, 6.2, 3],
  [26.5, 17.5, 7, 6.2, 9],
  [20, 12, 9.5, 8.5, 21],
];

function Tree({ season }: { season: Season }) {
  const { sky, hills, grass, leaves } = PAINTS[season];
  const [dark, middle, light] = leaves;
  const shades = [dark, mix(dark, middle, 0.5), middle, mix(middle, light, 0.5), light];
  return (
    <>
      <P c={sky[0]} d="M0 0H40V40H0z" />
      <P c={sky[1]} d="M0 17L40 9V40H0z" />
      {season === "summer" && <P c="#ffe08a" d="M33 4l3.2 1.3 1.3 3.2-1.3 3.2L33 13l-3.2-1.3-1.3-3.2 1.3-3.2z" />}
      <P c={hills[0]} d="M0 25L8 19 17 24 29 18 40 24V40H0z" />
      <P c={hills[1]} d="M8 19L17 24 14 30H6zM29 18L40 24V30H31z" />
      <P c={grass[0]} d="M0 29L20 27 40 29V40H0z" />
      <P c={grass[1]} d="M20 27L40 29V40H26z" />
      <P c={grass[2]} d="M0 35L26 40H0zM40 34L26 40H40z" />
      <P c={INK.wood} d="M18 33.5L19 20h1l.2 13.5z" />
      <P c={INK.beam} d="M20.2 33.5L20 20h1.2l1.2 13.5z" />
      {season === "winter" ? (
        <>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path stroke={INK.beam} strokeWidth="1.9" d={BOUGHS} />
            <path stroke={INK.snow} strokeWidth="1.3" d={SNOW} />
          </g>
          <P c={INK.snow} d="M13 34L17 31.5 20 32.5 23.5 31.2 28 34 20 35.5z" />
          <Dots c={INK.snow} w={1.7} d="M5 7h.1M34 20h.1M35.5 5h.1M6 22h.1M27 3.5h.1" />
        </>
      ) : (
        MASSES.map((mass, m) => crown(mass).map((d, i) => d && <P key={`${m} ${i}`} c={shades[i]!} d={d} />))
      )}
      {season === "spring" && (
        <>
          <P c={middle} d="M9 31l1.8-.8.4 1.6zM29 32.5l1.9-.3-.5 1.5zM14 35l1.7.2-.9 1.3zM32 27l1.5.9-1.6.6z" />
          <Dots c="#fff6df" w={1.5} d="M15 10h.1M22 8.5h.1M25 14h.1M12 17h.1M18.5 15h.1M28 18.5h.1" />
        </>
      )}
      {season === "summer" && <Dots c={INK.apple} w={2.3} d="M14.5 13.5h.1M22.5 11h.1M26.5 17.5h.1M19 18h.1M11.5 18.5h.1" />}
      {season === "autumn" && (
        <>
          <P c={middle} d="M8 27l2.2-.9.2 2zM31 25.5l2 .6-1.4 1.3zM11 33.5l2.4-.5-.7 1.7zM27 34l2.3.3-1.4 1.4z" />
          <P c={dark} d="M15 35l2-.7.1 1.5zM32 31l1.9-.4-.6 1.5zM6.5 21l1.7.7-1.4.9z" />
        </>
      )}
    </>
  );
}

/** Three skirts, the lowest first. */
const Fir = ({ x, y, h, light, dark }: { x: number; y: number; h: number; light: string; dark: string }) =>
  [0.4, 0.32, 0.24].map((half, i) => {
    const top = y - h * (0.52 + 0.24 * i);
    const low = `${(top + h * 0.46).toFixed(1)}H${x}z`;
    return (
      <g key={half}>
        <P c={light} d={`M${x} ${top.toFixed(1)}L${(x - h * half).toFixed(1)} ${low}`} />
        <P c={dark} d={`M${x} ${top.toFixed(1)}L${(x + h * half).toFixed(1)} ${low}`} />
      </g>
    );
  });

/** Painted with one colour, more or less light. */
function Land({ season }: { season: Season }) {
  const up = (t: number) => mix(TINTS[season], "#ffffff", t);
  const down = (t: number) => mix(TINTS[season], "#2a2558", t);
  const lands: Record<Season, ReactNode> = {
    winter: (
      <>
        <P c={up(0.38)} d="M0 28L9 15 18 27V40H0z" />
        <P c={up(0.2)} d="M9 15L18 27 12 30z" />
        <P c={up(0.1)} d="M8 40L24 7 25 40z" />
        <P c={down(0.28)} d="M24 7L40 30V40H25z" />
        <P c={INK.snow} d="M24 7L18.2 19 21.5 17.5 23.5 20.5 24.4 18zM9 15L5.5 20 8 19.2 9.8 21.2 12.8 20z" />
        <P c={up(0.6)} d="M24 7L32 18.5 28.5 18 26.8 20.5 24.4 18z" />
        <P c={up(0.55)} d="M0 34L16 31 40 36V40H0z" />
      </>
    ),
    spring: (
      <>
        <P c={up(0.4)} d="M0 24L13 17 30 23 40 19V40H0z" />
        <P c={up(0.12)} d="M0 28C10 23 20 24 28 31L20 40H0z" />
        <P c={down(0.1)} d="M40 24C30 24 20 30 12 40H40z" />
        <P c={down(0.32)} d="M40 31C33 32 27 35 24 40H40z" />
        <P c={down(0.42)} d="M7 40L5 29 9.5 40zM10 40L11.5 26 13 40zM13.5 40L18.5 30 16.5 40z" />
        <Dots c="#ffffff" w={2.2} d="M24 30h.1M31 28h.1M29 34h.1M35 34h.1" />
        <Dots c={INK.gold} w={2.2} d="M20 34.5h.1M27.5 26.8h.1M35 28.5h.1" />
      </>
    ),
    summer: (
      <>
        <P c={up(0.42)} d="M0 24L12 17 26 23 40 17V40H0z" />
        <Fir x={6} y={33} h={19} light={up(0.28)} dark={up(0.1)} />
        <Fir x={34} y={33} h={20} light={up(0.28)} dark={up(0.1)} />
        <P c={down(0.2)} d="M0 33L20 31 40 33V40H0z" />
        <Fir x={20} y={35} h={29} light={up(0.08)} dark={down(0.35)} />
        <P c={down(0.42)} d="M20 31L40 33V40H24z" />
      </>
    ),
    autumn: (
      <>
        <P c="#fff3d6" d="M11 6l3 1.2 1.2 3-1.2 3-3 1.2-3-1.2-1.2-3 1.2-3z" />
        <P c={up(0.42)} d="M0 25C8 24 14 20 21 16 27 21 33 23 40 23V40H0z" />
        <P c={up(0.16)} d="M21 16C27 21 33 23 40 23V28C30 28 20 24 21 16z" />
        <P c={up(0.05)} d="M0 34C10 33 20 29 28 22 26 30 32 34 26 40H0z" />
        <P c={down(0.3)} d="M28 22C32 27 36 30 40 31V40H26C32 34 26 30 28 22z" />
        <path fill="none" stroke={up(0.35)} strokeWidth=".9" strokeLinecap="round" d="M5 37C11 36.5 16 35 20 32.5M12 39C17 38 20 36.5 23 34" />
      </>
    ),
  };
  return (
    <>
      <P c={up(0.62)} d="M0 0H40V40H0z" />
      <P c={up(0.78)} d="M0 18L40 10V40H0z" />
      {lands[season]}
    </>
  );
}

const LAKES: Record<Light, Record<"sky" | "hills" | "lake" | "grass" | "wall" | "roof", readonly [string, string]> & { pane: string }> = {
  day: { sky: PAINTS.summer.sky, hills: PAINTS.summer.hills, lake: ["#a9dcd6", "#6fb9c6"], grass: ["#c0d88a", "#88b96c"], wall: ["#fbeed6", "#dcc3a0"], roof: ["#d5836a", "#ad5843"], pane: "#5d8aa0" },
  // A style can have a night of its own.
  night: { sky: ["var(--tn-night-sky, #0b2540)", "var(--tn-night-sky-2, #1c4a63)"], hills: ["var(--tn-night-hills, #1f5a5c)", "var(--tn-night-hills-2, #16444b)"], lake: ["var(--tn-night-lake, #2b6b78)", "var(--tn-night-lake-2, #17475a)"], grass: ["var(--tn-night-grass, #2f6b52)", "var(--tn-night-grass-2, #1d4d42)"], wall: ["var(--tn-night-wall, #8d9a8a)", "var(--tn-night-wall-2, #566a66)"], roof: ["var(--tn-night-roof, #3f5164)", "var(--tn-night-roof-2, #283547)"], pane: "#ffd982" },
};
/** The sun is on the left and the moon on the right, to be seen both in the automatic one. */
function Lake({ light }: { light: Light }) {
  const { sky, hills, lake, grass, wall, roof, pane } = LAKES[light];
  return (
    <>
      <P c={sky[0]} d="M0 0H40V40H0z" />
      <P c={sky[1]} d="M0 17L40 9V40H0z" />
      {light === "day" ? (
        <P c="#ffe08a" d="M11 5l3.2 1.3 1.3 3.2-1.3 3.2L11 14l-3.2-1.3-1.3-3.2 1.3-3.2z" />
      ) : (
        <P c="#fff2d4" d="M30.5 4L26.3 5.7 24.5 9.8 26.3 14 30.5 15.7 34 14.4 30.6 12.8 29.2 9.8 29.8 6.6z" />
      )}
      <P c={hills[0]} d="M0 25L8 19 17 24 29 18 40 24V40H0z" />
      <P c={hills[1]} d="M8 19L17 24 14 30H6zM29 18L40 24V30H31z" />
      <P c={lake[0]} d="M0 26H40V40H0z" />
      <P c={lake[1]} d="M0 30L40 27V40H0z" />
      <P c={grass[0]} d="M0 35L12 31 40 34V40H0z" />
      <P c={grass[1]} d="M12 31L40 34V40H22z" />
      <P c={wall[0]} d="M12 34V24.5L17 19 22 24.5V34z" />
      <P c={wall[1]} d="M22 34V24.5H31V34z" />
      <P c={roof[0]} d="M17 18L11 24.6 12.4 25.6 17 20.6 21.6 25.6 23 24.6z" />
      <P c={roof[1]} d="M17 18H27L32.4 25H23z" />
      <P c={pane} d="M15.2 26.5h3.6v3.8h-3.6zM25 27.2h3.4v3.4H25z" />
    </>
  );
}

/** A home in its colours, and firs that wait for their star, or not. The last has a lamp, smoke and somebody. */
function Vale({ reveal }: { reveal: Reveal | null }) {
  const { sky, hills, grass } = PAINTS.summer;
  const { wall, roof, pane } = LAKES.day;
  return (
    <>
      <P c={sky[0]} d="M0 0H40V40H0z" />
      <P c={sky[1]} d="M0 17L40 9V40H0z" />
      <P c={hills[0]} d="M0 25L8 19 17 24 29 18 40 24V40H0z" />
      <P c={hills[1]} d="M8 19L17 24 14 30H6zM29 18L40 24V30H31z" />
      <P c={grass[0]} d="M0 29L20 27 40 29V40H0z" />
      <P c={grass[1]} d="M20 27L40 29V40H26z" />
      {reveal ? (
        <P c="#ffe08a" d="M11 4l3.2 1.3 1.3 3.2-1.3 3.2L11 13l-3.2-1.3-1.3-3.2 1.3-3.2z" />
      ) : (
        <>
          <circle cx="11.5" cy="10.5" r="8" fill="#fff2d4" opacity=".75" />
          <P c="#a8500c" d="M11.5 3.2L13.1 8.9 18.8 10.5 13.1 12.1 11.5 17.8 9.9 12.1 4.2 10.5 9.9 8.9z" />
        </>
      )}
      <P c={wall[0]} d="M3.4 35V27.6L7.3 23.3 11.2 27.6V35z" />
      <P c={wall[1]} d="M11.2 35V27.6H18.2V35z" />
      <P c={roof[0]} d="M7.3 22.5L2.6 27.7 3.7 28.5 7.3 24.6 10.9 28.5 12 27.7z" />
      <P c={roof[1]} d="M7.3 22.5H15.1L19.3 28H12z" />
      <P c={reveal === "life" ? "#ffd05e" : pane} d="M5.9 29.6h2.8v3h-2.8zM13.5 29.8h2.7v2.7h-2.7z" />
      {reveal ? (
        <Fir x={29.5} y={35} h={21} light="#74ac61" dark="#45805a" />
      ) : (
        <g stroke="#4d6b58" strokeLinejoin="round">
          <Fir x={29.5} y={35} h={21} light="#fbf8e6" dark="#fbf8e6" />
        </g>
      )}
      {reveal === "life" && (
        <>
          <P c={roof[1]} d="M13 20.4h2.2v3H13z" />
          <Dots c="#ffffff" w={3} d="M14.4 17.6h.1M16.4 14.6h.1" />
          <Dots c="#ffffff" w={4.2} d="M19.4 11.4h.1" />
          <P c="#c8503c" d="M20.6 36.6L21.4 31.6H23.4L24.2 36.6z" />
          <Dots c="#5a3b30" w={2.6} d="M22.4 30h.1" />
        </>
      )}
    </>
  );
}

/** The classic style: smooth hills and round leaves, in the greens of a summer night. */
const Smooth = () => (
  <>
    <P c="#0b3b38" d="M0 0H40V40H0z" />
    <P c="#205a4c" d="M0 15H40V40H0z" />
    <P c="#fff2d4" d="M12 4.5l1.2 3.3 3.3 1.2-3.3 1.2L12 13.5l-1.2-3.3L7.5 9l3.3-1.2z" />
    <P c="#174a40" d="M0 21Q9 14 20 19T40 16V40H0z" />
    <P c="#437a60" d="M0 28Q12 21 25 26T40 25V40H0z" />
    <P c="#7a8769" d="M27.2 20h1.8v9h-1.8z" />
    <g fill="#6f9f86">
      <circle cx="28" cy="16.5" r="5.5" />
      <circle cx="24.5" cy="19.5" r="3.6" />
      <circle cx="32" cy="19.5" r="3.6" />
    </g>
    <circle cx="26.4" cy="14.6" r="2.8" fill="#b4c79a" />
    <P c="#0a2a27" d="M0 34Q14 28 27 33T40 33V40H0z" />
  </>
);

/** The paper style: a small model in flat facets, at dusk. */
const Folded = () => (
  <>
    <P c="#5b4d93" d="M0 0H40V40H0z" />
    <P c="#91689c" d="M0 18L40 11V40H0z" />
    <P c="#fff2d4" d="M12 4.5l1.2 3.3 3.3 1.2-3.3 1.2L12 13.5l-1.2-3.3L7.5 9l3.3-1.2z" />
    <P c="#6b8f8a" d="M0 25L10 20 20 24 31 19 40 23V40H0z" />
    <P c="#537a7c" d="M10 20L20 24 16 40H4zM31 19L40 23V40H35z" />
    <P c="#7a4f3a" d="M27.2 21h1.8v9h-1.8z" />
    <P c="#9cc58a" d="M28 9L34 15 28 18z" />
    <P c="#bfdc9a" d="M28 9L22 15 28 18z" />
    <P c="#74a67a" d="M34 15L32 23 28 24V18z" />
    <P c="#8fb882" d="M22 15L24 23 28 24V18z" />
    <P c="#3d3f78" d="M0 33L14 30 27 34 40 31V40H0z" />
    <P c="#2f3167" d="M14 30L27 34 22 40H8z" />
  </>
);

/** The diorama style: a wooden house by a round tree, near the lake. */
const Cosy = () => (
  <>
    <P c="#a3ccdd" d="M0 0H40V40H0z" />
    <P c="#8fae9c" d="M0 18L9 9 15 14 23 6 32 15 40 11V22H0z" />
    <P c="#5fc0c4" d="M0 20H40V30H0z" />
    <P c="#86ab4c" d="M0 27Q14 23 40 26V40H0z" />
    <P c="#5b7078" d="M8 21L17 13 21 20V31H8z" />
    <P c="#c9733f" d="M17 11L6 21 8 23 17 15.5 26 23 28 21z" />
    <P c="#ffe9b8" d="M11 23h4v4h-4z" />
    <P c="#5d3d2c" d="M17.5 24h3.6v7h-3.6zM31 25h2v8h-2z" />
    <P c="#3f7a34" d="M32 11a7.5 7.5 0 0 1 5 13q-5 3-10 0a7.5 7.5 0 0 1 5-13z" />
    <P c="#7fb348" d="M32 11a7.5 7.5 0 0 1 4 8q-5-3-10 1a7.5 7.5 0 0 1 6-9z" />
    <P c="#b2d05e" d="M0 34Q16 29 40 35V40H0z" />
  </>
);

/** Stars over the hills at night, with something written under each, or nothing. */
function Words({ isHidden }: { isHidden: boolean }) {
  const { sky, hills } = LAKES.night;
  return (
    <>
      <P c={sky[0]} d="M0 0H40V40H0z" />
      <P c={sky[1]} d="M0 22L40 14V40H0z" />
      <P c={hills[0]} d="M0 34L10 30 20 33 31 28 40 32V40H0z" />
      <P c={hills[1]} d="M10 30L20 33 17 40H6zM31 28L40 32V40H34z" />
      <P c="#ffe9b0" d="M13 5l1.6 4.4 4.4 1.6-4.4 1.6L13 17l-1.6-4.4L7 11l4.4-1.6zM28 12l1.3 3.7 3.7 1.3-3.7 1.3L28 22l-1.3-3.7L23 17l3.7-1.3z" />
      {!isHidden && <path stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" d="M7 20.5H19M9.5 24H16.5M22.5 25.5H33.5" />}
    </>
  );
}

const framed = (inner: ReactNode) => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    {inner}
  </svg>
);
/** One for each, and a slice of them all for the automatic one. */
const setOf = <T extends string>(all: readonly T[], draw: (one: T) => ReactNode) => {
  const slice = 40 / all.length;
  return {
    automatic: framed(
      <>
        {all.map((one, i) => (
          <svg key={one} x={i * slice} width={slice} height="40" viewBox={`${i * slice} 0 ${slice} 40`}>
            {draw(one)}
          </svg>
        ))}
        <path stroke="#ffffff" d={all.map((_, i) => (i > 0 ? `M${i * slice} 0V40` : "")).join("")} />
      </>,
    ),
    ...(Object.fromEntries(all.map((one) => [one, framed(draw(one))])) as Record<T, ReactNode>),
  };
};
// Made once: nothing in them ever changes.
export const VIGNETTES = {
  style: { classic: framed(<Smooth />), paper: framed(<Folded />), diorama: framed(<Cosy />) } satisfies Record<StyleName, ReactNode>,
  goals: { automatic: framed(<Words isHidden={false} />), hidden: framed(<Words isHidden />) },
  ambience: setOf(LIGHTS, (light) => <Lake light={light} />),
  valley: { automatic: framed(<Vale reveal={null} />), colours: framed(<Vale reveal="colours" />), life: framed(<Vale reveal="life" />) },
  season: setOf(SEASONS, (season) => <Tree season={season} />),
  accent: setOf(SEASONS, (season) => <Land season={season} />),
};
