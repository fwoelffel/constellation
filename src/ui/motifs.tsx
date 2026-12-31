// Everything that grows and stands in the valley, drawn once bare and once in the light: flat facets, like a small painted model, with the light on the left.
// One scale for all of it: ten units are a metre. A door is 19 high, somebody 17, a heron 11, a rowing boat 41 long.
import { chance } from "./chance";
import { crown, crownShades } from "./facets";
import { Heron } from "./Nature";
import { bright, leavesIn, shaded, type Tone } from "./palette";
import type { Season } from "./season";

const MAIN = ["house", "mill", "farm", "observatory", "cottage"] as const;
const SUB = [
  "bridge",
  "jetty",
  "stones",
  "firs",
  "sheep",
  "oak",
  "orchard",
  "hay",
  "reeds",
  "birches",
  "gate",
  "poplars",
  "boat",
  "willow",
  "flowers",
  "hives",
] as const;
export type Kind = (typeof MAIN)[number] | (typeof SUB)[number];
/** What a star can show on the ground: a main star, a home with its lamp; the others, the rest. */
export const POOLS = { main: MAIN, sub: SUB };

export const isByWater = (kind: Kind) => ["jetty", "boat", "reeds", "stones", "willow"].includes(kind);

/** The paint of the model, in full daylight: `palette.ts` puts it in the light of the ambience, or takes it away. */
const INK = {
  cream: "#f3e0c0",
  brick: "#cf6650",
  plum: "#96688f",
  slate: "#7288b4",
  amber: "#dc9850",
  barn: "#bf5847",
  stone: "#b8b2be",
  wood: "#b27c52",
  beam: "#7a4f3a",
  hay: "#ecc368",
  glass: "#7f95b8",
  snow: "#ffffff",
  wool: "#fbf3ea",
  gold: "#f6d98c",
};
const FIR = ["#2d6156", "#468469", "#74ad82"];
const BLOSSOM = ["#d38aa2", "#f1b2c1", "#ffe0e2"];
const GOLDEN = ["#c08a35", "#e2b04a", "#f8dc88"];
/** The leaves of this tree: some do not have those of the others. */
const foliageOf = (kind: Kind, season: Season) =>
  season === "spring" && kind === "orchard"
    ? BLOSSOM
    : season === "autumn" && ["birches", "poplars", "willow"].includes(kind)
      ? GOLDEN
      : leavesIn(season);

const n = (value: number) => value.toFixed(1);

type FirProps = { x: number; h: number; w: number; seed: number; tone: Tone; season: Season };
/** Four skirts, the lowest first, each of three facets. */
function Fir({ x, h, w, seed, tone, season }: FirProps) {
  const [dark, middle, light] = FIR.map(tone) as [string, string, string];
  return (
    <>
      <path d={`M${x - 2} 0V${n(-h * 0.16)}h4V0z`} fill={tone(INK.beam)} />
      {[3, 2, 1, 0].map((i) => {
        const [top, low] = [-h + h * 0.19 * i, -h + h * (0.36 + 0.18 * i)];
        const half = (w / 2) * (0.46 + 0.18 * i) * (0.94 + 0.12 * chance(seed + i));
        const [a, b] = [x - half * (0.3 + 0.14 * chance(seed + i * 3)), x + half * (0.24 + 0.14 * chance(seed + i * 5))];
        const [low1, low2] = [low + 2 + 2 * chance(seed + i * 7), low + 2 + 2 * chance(seed + i * 9)];
        const tip = `M${x} ${n(top)}`;
        return (
          <g key={i}>
            <path d={`${tip}L${n(x - half)} ${n(low - 2)} ${n(a)} ${n(low1)}z`} fill={light} />
            <path d={`${tip}L${n(a)} ${n(low1)} ${n(b)} ${n(low2)}z`} fill={middle} />
            <path d={`${tip}L${n(b)} ${n(low2)} ${n(x + half)} ${n(low - 2)}z`} fill={dark} />
            {season === "winter" && (
              <path
                d={`${tip}L${n(x - half * 0.72)} ${n(top + (low - 2 - top) * 0.72)} ${n(x - half * 0.36)} ${n(top + (low - top) * 0.56)} ${n(x - half * 0.1)} ${n(top + (low - top) * 0.74)} ${n(x + half * 0.34)} ${n(top + (low - top) * 0.44)}z`}
                fill={tone(INK.snow)}
              />
            )}
          </g>
        );
      })}
    </>
  );
}

/** One path for each shade. On paper there is only one colour: a single path then, with a line around the whole. */
function Facets({ paths, shades, tone, seam }: { paths: readonly string[]; shades: readonly string[]; tone: Tone; seam?: number }) {
  const colors = shades.map(tone);
  const isPlain = new Set(colors).size === 1;
  return (isPlain ? [paths.join("")] : paths).map(
    (d, i) => d && <path key={i} className={isPlain ? "tn-mass" : undefined} d={d} fill={colors[i]} {...(seam && { stroke: colors[i], strokeWidth: seam })} />,
  );
}
type Mass = readonly [x: number, y: number, rx: number, ry: number];
/** A mass cut in facets, in these colours. */
const Crown = ({ mass: [x, y, rx, ry], seed, colors, tone, sides }: { mass: Mass; seed: number; colors: readonly string[]; tone: Tone; sides?: number }) => {
  return <Facets paths={crown(x, y, rx, ry, seed, sides)} shades={crownShades(colors)} tone={tone} />;
};
/** The leaves of a tree, or its branches with a little snow on them. */
function Leaves({ masses, seed, colors, tone, season }: { masses: readonly Mass[]; seed: number; colors: readonly string[]; tone: Tone; season: Season }) {
  if (season !== "winter") return masses.map((mass, i) => <Crown key={i} mass={mass} seed={seed + i * 17} colors={colors} tone={tone} />);
  const boughs = masses.flatMap(([x, y, rx, ry], m) =>
    Array.from({ length: 7 }, (_, i) => {
      const turn = -2.9 + (2.66 * i) / 6 + (chance(seed + m * 17 + i) - 0.5) * 0.3;
      const far = 0.75 + 0.35 * chance(seed + m * 17 + i * 3);
      const [ex, ey] = [x + Math.cos(turn) * rx * far, y + Math.sin(turn) * ry * far];
      const [mx, my] = [x + (ex - x) * 0.4, y + ry * 0.35 + (ey - y) * 0.3];
      return {
        bough: `M${n(x)} ${n(y + ry)}L${n(mx)} ${n(my)} ${n(ex)} ${n(ey)}M${n(mx)} ${n(my)}l${n(rx * 0.1)} ${n(-ry * 0.5)}`,
        tip: `M${n(mx)} ${n(my - 1)}L${n(ex)} ${n(ey - 1)}`,
      };
    }),
  );
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={boughs.map(({ bough }) => bough).join("")} stroke={tone(INK.beam)} strokeWidth="1.5" />
      <path d={boughs.map(({ tip }) => tip).join("")} stroke={tone(INK.snow)} strokeWidth="1.1" />
    </g>
  );
}

type Corner = readonly [x: number, y: number];
/** Tiles between the ridge (`a` to `b`) and the eaves (`c` to `d`), each of its own shade. */
function Tiles({ a, b, c, d, rows = 3, cols = 7, seed, color, tone }: { a: Corner; b: Corner; c: Corner; d: Corner; rows?: number; cols?: number; seed: number; color: string; tone: Tone }) {
  const at = (u: number, v: number) => {
    const [x, y] = [0, 1].map((i) => (a[i]! + (b[i]! - a[i]!) * u) * (1 - v) + (c[i]! + (d[i]! - c[i]!) * u) * v);
    return `${n(x!)} ${n(y!)}`;
  };
  const shades = [shaded(color, 0.16), color, bright(color, 0.14)];
  const paths = shades.map(() => "");
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols + (row % 2); col++) {
      const half = (row % 2) / 2;
      const [u0, u1] = [col - half, col + 1 - half].map((u) => Math.min(1, Math.max(0, u / cols))) as [number, number];
      paths[Math.floor(chance(seed + row * 13 + col * 1.7) * 3)] += `M${at(u0, row / rows)}L${at(u1, row / rows)}L${at(u1, (row + 1) / rows)}L${at(u0, (row + 1) / rows)}z`;
    }
  return (
    <>
      <Facets paths={paths} shades={shades} tone={tone} seam={0.4} />
      <path d={Array.from({ length: rows - 1 }, (_, i) => `M${at(0, (i + 1) / rows)}L${at(1, (i + 1) / rows)}`).join("")} stroke={tone(shaded(color, 0.34))} strokeWidth=".9" />
      <path d={`M${at(0, 0)}L${at(1, 0)}`} stroke={tone(bright(color, 0.4))} strokeWidth="1.8" strokeLinecap="round" />
    </>
  );
}
/** Planks or posts of a fence, with their light side. */
const Fence = ({ xs, from, to, tone, tall = 10 }: { xs: readonly number[]; from: number; to: number; tone: Tone; tall?: number }) => (
  <>
    <path d={`M${from} ${-tall * 0.72}H${to}M${from} ${-tall * 0.34}H${to}`} stroke={tone(shaded(INK.cream, 0.14))} strokeWidth="1.5" />
    <path d={xs.map((x) => `M${x} .5V${-tall}`).join("")} stroke={tone(INK.cream)} strokeWidth="2.2" />
  </>
);

const HIVES = [-42, -26, -9, 8, 25, 41].map((x, i) => [x, i % 2 ? 4 : -3] as const);

/** What the snow covers. The firs carry theirs in their own drawing. */
const caps = (size: number, tops: readonly (readonly [x: number, y: number])[]) =>
  tops.map(([x, y]) => `M${n(x)} ${n(y)}l${n(-11 * size)} ${n(12 * size)} ${n(5 * size)} ${n(-1 * size)} ${n(4 * size)} ${n(4 * size)} ${n(4 * size)} ${n(-4 * size)} ${n(4 * size)} ${n(2 * size)} ${n(5 * size)} ${n(-2 * size)}z`).join("");
const SNOW: Partial<Record<Kind, string>> = {
  house: "M-22-58H37L65-28 57-33 50-30 41-33 32-29 22-32 13-29 5-32-22-54-49-25-53-27zM26-68H40V-72H26z",
  mill: "M-16-62L-10-78 0-85 10-78 16-62 9-68 2-64-5-68z",
  farm: "M-24-61H35L61-31 53-36 45-32 35-36 24-32 13-35 3-32-24-57-49-30-53-32zM64-57L70-66 80-69 87-57 80-61 72-59z",
  observatory: "M-34-46L-28-66-14-77 0-79 13-75-4-70-14-60-22-62zM30-19L37-32H61L67-19 60-24 52-20 44-24 36-20z",
  cottage: "M-45-19L-34-42-17-55H17L34-42 45-19 36-30 26-26 14-32 2-28-10-32-22-27-34-31zM19-66H30V-70H19z",
  bridge: "M-62-2L-44-25-22-38 0-41 22-38 44-25 62-2V-6L44-29 22-42 0-45-22-42-44-29-62-6z",
  gate: "M-69-8L-44-10-20-9V-11.5L-44-13-69-10.5zM22-9L46-10 70-6V-8.5L46-13 22-11.5z",
  hay: caps(0.75, [
    [-34, -24],
    [6, -26],
    [40, -23],
  ]),
  hives: caps(
    0.42,
    HIVES.map(([x, y]) => [x, y - 15]),
  ),
  boat: "M-21-4L0 .5 20-6.5 0-3z",
  jetty: "M-20-2L6-47 15-47 4-2z",
};

/** Where a lamp stands in each drawing of a main star: it comes on last. */
export const LAMPS: Partial<Record<Kind, readonly (readonly [x: number, y: number, w: number, h: number])[]>> = {
  house: [[-32, -24, 13, 12]],
  mill: [[-5, -17, 9, 17]],
  farm: [
    [-14, -21, 11, 21],
    [30, -18, 8, 8],
  ],
  observatory: [[-4, -20, 9, 20]],
  cottage: [
    [-27, -17, 10, 9],
    [9, -17, 10, 9],
  ],
};

/** Their panes, before the lamp comes on. */
const Panes = ({ kind, tone }: { kind: Kind; tone: Tone }) =>
  LAMPS[kind]?.map(([x, y, w, h]) => (
    <g key={x}>
      <path d={`M${x} ${y}h${w}v${h}h${-w}z`} fill={tone(y + h < 0 ? INK.glass : INK.wood)} stroke={tone(INK.beam)} strokeWidth="1.6" />
      <path d={`M${x + w / 2} ${y}v${h}${y + h < 0 ? `M${x} ${y + h / 2}h${w}` : ""}`} stroke={tone(INK.beam)} strokeWidth="1" />
    </g>
  ));

type MotifProps = { kind: Kind; seed: number; tone: Tone; season: Season; isHeronAway?: boolean };
export function Motif(props: MotifProps) {
  return (
    <>
      <Drawing {...props} />
      <Panes {...props} />
      {props.season === "winter" && SNOW[props.kind] && <path d={SNOW[props.kind]} fill={props.tone(INK.snow)} />}
    </>
  );
}

function Drawing({ kind, seed, tone, season, isHeronAway }: MotifProps) {
  /** The same, on the side that is away from the light. */
  const dim = (color: string, t?: number) => tone(shaded(color, t));
  const colors = foliageOf(kind, season);
  switch (kind) {
    case "house":
      return (
        <>
          <path d="M-46 0V-30L-22-52 2-30V0z" fill={tone(INK.cream)} />
          <path d="M-22 0V-52L2-30V0z" fill={dim(INK.cream, 0.08)} />
          <path d="M2 0V-30H58V0z" fill={dim(INK.cream)} />
          <path d="M-46 0V-5H2V0z" fill={tone(INK.stone)} />
          <path d="M2 0V-5H58V0z" fill={dim(INK.stone)} />
          <path d="M-45 0V-31M1 0V-30M-45-30H1M-22-30V-51M57 0V-28M24-5V-28" stroke={tone(INK.beam)} strokeWidth="2.2" />
          <path d="M-9 0V-19H-1V0z" fill={tone(INK.slate)} />
          <path d="M36-10V-20H46V-10z" fill={dim(INK.glass)} stroke={tone(INK.beam)} strokeWidth="1.4" />
          <path d="M28-46V-68H38V-46z" fill={tone(INK.stone)} />
          <path d="M34-46V-68H38V-46z" fill={dim(INK.stone)} />
          <path d="M26-67H40V-71H26z" fill={dim(INK.stone, 0.15)} />
          <Tiles a={[-22, -55]} b={[36, -55]} c={[5, -27]} d={[64, -27]} seed={seed} color={INK.brick} tone={tone} />
          <path d="M-51-26L-22-55 6-26" fill="none" stroke={tone(bright(INK.brick, 0.3))} strokeWidth="3.6" strokeLinejoin="round" />
          <Fence xs={[66, 76, 86, 96]} from={60} to={100} tone={tone} tall={12} />
        </>
      );
    case "mill":
      return (
        <>
          <path d="M-20 0L-13-62H-4L-7 0z" fill={tone(bright(INK.cream))} />
          <path d="M-7 0L-4-62H6L9 0z" fill={tone(INK.cream)} />
          <path d="M9 0L6-62H13L20 0z" fill={dim(INK.cream)} />
          <path d="M-20 0L-19.2-7H19.2L20 0z" fill={dim(INK.stone, 0.12)} />
          <path d="M-16-61L-10-76 0-82-3-61z" fill={tone(bright(INK.plum, 0.2))} />
          <path d="M-3-61L0-82 7-61z" fill={tone(INK.plum)} />
          <path d="M7-61L0-82 10-76 16-61z" fill={dim(INK.plum)} />
          <path d="M-3.5-42V-50H4V-42z" fill={tone(INK.glass)} stroke={tone(INK.beam)} strokeWidth="1.3" />
          <g transform="translate(-3 -66) rotate(24)">
            {[0, 90, 180, 270].map((turn) => (
              <g key={turn} transform={`rotate(${turn})`}>
                <path d="M1-14H13V-53H1z" fill={tone(INK.wool)} opacity=".92" />
                <path d="M0 0V-54M13-14V-53M1-14H13M1-24H13M1-34H13M1-44H13M1-53H13" fill="none" stroke={tone(INK.wood)} strokeWidth="1.3" />
                <path d="M0 0V-54" stroke={tone(INK.beam)} strokeWidth="2.4" />
              </g>
            ))}
            <circle r="3.5" fill={tone(INK.amber)} />
          </g>
          <Fence xs={[28, 38, 48]} from={22} to={52} tone={tone} />
        </>
      );
    case "farm":
      return (
        <>
          <path d="M66 0V-58H75V0z" fill={tone(INK.cream)} />
          <path d="M75 0V-58H84V0z" fill={dim(INK.cream)} />
          <path d="M65-57L69-65 75-68V-57z" fill={tone(bright(INK.slate, 0.2))} />
          <path d="M75-57V-68L82-65 86-57z" fill={dim(INK.slate)} />
          <path d="M66-14H84M66-28H84M66-42H84" stroke={dim(INK.stone, 0.2)} strokeWidth="1.3" />
          <path d="M-46 0V-34L-24-54-2-34V0z" fill={tone(INK.barn)} />
          <path d="M-2 0V-34H54V0z" fill={dim(INK.barn)} />
          <path d="M-40 0V-36M-16-1V-44M8 0V-30M18 0V-30M46 0V-30" stroke={dim(INK.barn, 0.42)} strokeWidth="1" />
          <path d="M-45 0V-34M-3 0V-34M-45-33H-3" stroke={tone(INK.wool)} strokeWidth="2" />
          <path d="M-28-37H-20V-45H-28z" fill={tone(INK.beam)} stroke={tone(INK.wool)} strokeWidth="1.5" />
          <Tiles a={[-24, -57]} b={[34, -57]} c={[2, -30]} d={[60, -30]} seed={seed} color={INK.slate} tone={tone} />
          <path d="M-50-31L-24-57 2-31" fill="none" stroke={tone(INK.wool)} strokeWidth="3" strokeLinejoin="round" />
        </>
      );
    case "observatory":
      return (
        <>
          <path d="M-34 0V-34H-8V0z" fill={tone(bright(INK.cream, 0.25))} />
          <path d="M-8 0V-34H16V0z" fill={tone(INK.cream)} />
          <path d="M16 0V-34H34V0z" fill={dim(INK.cream)} />
          <path d="M-34 0V-5H34V0z" fill={dim(INK.stone, 0.14)} />
          {(
            [
              ["M-35-39L-29-60-14-73-18-39z", bright(INK.slate, 0.32)],
              ["M-18-39L-14-73 0-76 2-39z", bright(INK.slate, 0.12)],
              ["M2-39L0-76 14-73 18-39z", INK.slate],
              ["M18-39L14-73 29-60 35-39z", shaded(INK.slate, 0.32)],
            ] as const
          ).map(([d, color]) => (
            <path key={d} d={d} fill={tone(color)} />
          ))}
          <path d="M6-39L10-62 14-73 24-66 20-56 18-39z" fill={tone(INK.beam)} />
          <path d="M11-50L31-84 38-80 18-45z" fill={tone(INK.gold)} />
          <path d="M15-47.5L35-82 38-80 18-45z" fill={dim(INK.gold, 0.2)} />
          <path d="M-38-34H38V-39.5H-38z" fill={tone(INK.wood)} />
          <path d="M-26-27H-14V-14H-26z" fill={tone(INK.glass)} stroke={tone(INK.beam)} strokeWidth="1.5" />
          <path d="M34 0V-20H62V0z" fill={dim(INK.cream, 0.16)} />
          <path d="M31-19L38-31H48V-19z" fill={tone(INK.brick)} />
          <path d="M48-19V-31H60L66-19z" fill={dim(INK.brick)} />
        </>
      );
    case "cottage":
      return (
        <>
          <path d="M-36 0V-26H14V0z" fill={tone(INK.cream)} />
          <path d="M14 0V-26H36V0z" fill={dim(INK.cream, 0.2)} />
          <path d="M-36 0V-4H36V0z" fill={dim(INK.stone, 0.1)} />
          <path d="M-35 0V-24M-9 0V-24M7 0V-24M35 0V-24" stroke={tone(INK.beam)} strokeWidth="2" />
          <path d="M-6 0V-18H4V0z" fill={tone(INK.plum)} />
          <path d="M20-46V-66H29V-42z" fill={tone(INK.stone)} />
          <path d="M25-46V-66H29V-42z" fill={dim(INK.stone)} />
          {(
            [
              ["M-45-19L-34-42-17-52-20-24-32-21z", bright(INK.amber, 0.24)],
              ["M-20-24L-17-52H1L0-22-10-25z", INK.amber],
              ["M0-22L1-52H17L20-24 10-26z", shaded(INK.amber, 0.1)],
              ["M20-24L17-52 34-42 45-19 32-21z", shaded(INK.amber, 0.3)],
            ] as const
          ).map(([d, color]) => (
            <path key={d} d={d} fill={tone(color)} />
          ))}
          <path d="M-37-31L-20-36M-19-37L0-35 18-37M20-36L38-32" fill="none" stroke={dim(INK.amber, 0.36)} strokeWidth="1" />
          <path d="M-17-52H17" stroke={tone(bright(INK.amber, 0.5))} strokeWidth="2.4" strokeLinecap="round" />
          <Fence xs={[-60, -51, -42]} from={-62} to={-40} tone={tone} />
          <Fence xs={[42, 51, 60]} from={40} to={62} tone={tone} />
        </>
      );
    case "bridge":
      return (
        <>
          <path d="M-62 6L-44-17-22-30 0-34 22-30 44-17 62 6H34L20-10 0-16-20-10-34 6z" fill={dim(INK.stone)} />
          <path d="M-62-2L-44-25-22-38 0-41V-30L-22-27-44-14-62 6z" fill={tone(INK.stone)} />
          <path d="M0-41L22-38 44-25 62-2V6L44-14 22-27 0-30z" fill={dim(INK.stone, 0.14)} />
          <path d="M-62-2L-44-25-22-38 0-41 22-38 44-25 62-2" fill="none" stroke={tone(bright(INK.stone, 0.55))} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M-52-14L-48-7M-33-31L-30-21M-11-39L-10-29M11-39L10-29M33-31L30-21M52-14L48-7" stroke={dim(INK.stone, 0.5)} strokeWidth="1.2" />
        </>
      );
    case "stones":
      return (
        <>
          {[
            [-32, 7, 6.5],
            [-22, 3, 6],
            [-14, -2, 5.5],
            [-5, -6, 5.2],
            [2, -11, 4.8],
            [9, -15, 4.4],
            [14, -20, 4],
            [20, -24, 3.6],
            [24, -28, 3.2],
          ].map(([x, y, r], i) => (
            <Crown key={x} mass={[x!, y!, r!, r! * 0.5]} seed={seed + i * 5} colors={[shaded(INK.stone, 0.45), INK.stone, bright(INK.stone, 0.7)]} tone={tone} sides={6} />
          ))}
          <path
            d="M-58 8L-59-6-61-18M-52 8L-52-5-49-15M44-2L44-12 42-20M50-2L51-10 54-18"
            fill="none"
            stroke={tone(colors[1]!)}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      );
    case "sheep":
      return (
        <>
          {[
            [-50, -3, 0.44, 1],
            [-33, 5, 0.52, -1],
            [-15, -5, 0.42, 1],
            [-4, 7, 0.54, 1],
            [18, -2, 0.46, -1],
            [35, 6, 0.52, 1],
            [52, -4, 0.43, -1],
          ].map(([x, y, s, side], i) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s! * side!} ${s})`}>
              <path d="M-8 0V-6M-4 0V-6M5 0V-6M9 0V-6" stroke={tone(INK.beam)} strokeWidth="2" />
              <Crown mass={[0, -11, 13.5, 8.5]} seed={seed + i * 9} colors={[shaded(INK.wool, 0.42), shaded(INK.wool, 0.1), "#ffffff"]} tone={tone} />
              <path d="M11-16L18-17 21-11 17-7 12-9z" fill={tone(INK.beam)} />
            </g>
          ))}
        </>
      );
    case "orchard":
      return (
        <>
          {[
            [-50, -10],
            [-16, -13],
            [18, -10],
            [50, -12],
            [-34, 6],
            [2, 8],
            [38, 7],
          ].map(([x, y], i) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <path d="M-1.8 0L-1.2-16H1.2L1.8 0z" fill={tone(INK.beam)} />
              <Leaves season={season} tone={tone} colors={colors} seed={seed + i * 11} masses={[[0, -24, 13, 12.5]]} />
              {(season === "summer" || season === "autumn") && <path d="M-6-22h.1M3-28h.1M5-19h.1M-2-32h.1" stroke={tone(INK.brick)} strokeWidth="3" strokeLinecap="round" />}
            </g>
          ))}
        </>
      );
    case "reeds":
      return (
        <>
          {[0, 1].map((side) => (
            <path
              key={side}
              d={Array.from({ length: 40 }, (_, i) => {
                if (i % 2 !== side) return "";
                const x = -62 + i * 2.6 + (i > 21 ? 24 : 0);
                const h = 12 + chance(seed + i) * 15;
                return `M${n(x - 1)} 6L${n(x + (chance(seed + i * 3) - 0.4) * 9)} ${n(-h)} ${n(x + 1.2)} 6z`;
              }).join("")}
              fill={tone(season === "winter" ? INK.hay : colors[1 + side]!)}
            />
          ))}
          <path d="M-52-23V-17M-31-27V-21M31-26V-20M52-24V-18" stroke={tone(INK.beam)} strokeWidth="2.4" strokeLinecap="round" />
          {!isHeronAway && (
            <g transform="translate(5 1)">
              <Heron tone={tone} />
            </g>
          )}
        </>
      );
    case "poplars":
      return (
        <>
          {[-52, -27, -2, 23, 48].map((x, i) => {
            const h = 78 + chance(seed + i) * 26 - Math.abs(i - 1) * 6;
            return (
              <g key={x} transform={`translate(${x} ${n(i * 1.5)})`}>
                <path d="M-1.8 0V-14H1.8V0z" fill={tone(INK.beam)} />
                {season === "winter" ? (
                  <path
                    d={[0.2, 0.32, 0.44, 0.56, 0.68].reduce(
                      (d, t) => `${d}M0 ${n(-h * t)}L-5 ${n(-h * (t + 0.09))}-6 ${n(-h * (t + 0.2))}M0 ${n(-h * (t + 0.05))}L5 ${n(-h * (t + 0.12))} 6 ${n(-h * (t + 0.24))}`,
                      `M0-10V${n(-h * 0.96)}`,
                    )}
                    fill="none"
                    stroke={tone(INK.beam)}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                ) : (
                  <Crown mass={[0, -h * 0.54, 9, h * 0.46]} seed={seed + i * 13} colors={colors} tone={tone} />
                )}
              </g>
            );
          })}
        </>
      );
    case "willow":
      return (
        <>
          <path d="M-8 2L-5-22-9-44-3-46 1-38 5-48 10-46 4-20 9 2z" fill={tone(INK.beam)} />
          <Leaves season={season} tone={tone} colors={colors} seed={seed} masses={[[0, -66, 36, 19]]} />
          {[0, 1, 2].map((shade) => (
            <path
              key={shade}
              d={Array.from({ length: 13 }, (_, i) => {
                if (Math.min(2, Math.floor(i / 5 + chance(seed + i * 5))) !== shade) return "";
                const x = -44 + i * 7.3;
                const top = -70 + Math.abs(i - 6) * 2.8;
                const long = 38 + chance(seed + i) * 22;
                const wide = season === "winter" ? 1 : 3.8;
                return `M${n(x * 0.86)} ${n(top)}L${n(x * 1.12 - wide)} ${n(top + long * 0.55)} ${n(x * 1.08)} ${n(top + long)} ${n(x * 1.12 + wide)} ${n(top + long * 0.5)}z`;
              }).join("")}
              fill={tone(season === "winter" ? INK.wood : colors[2 - shade]!)}
            />
          ))}
        </>
      );
    case "flowers": {
      const stems = Array.from(
        { length: 72 },
        (_, i) => [-74 + chance(seed + i) * 148, -10 + chance(seed + i * 3) * 24, 4 + chance(seed + i * 7) * 6] as const,
      );
      return (
        <>
          <path
            d={stems.map(([x, y, h]) => `M${n(x)} ${n(y)}l1 ${n(-h / 2)} -1 ${n(-h / 2)}`).join("")}
            fill="none"
            stroke={tone(colors[0]!)}
            strokeWidth="1.3"
          />
          {["#f3a6b8", INK.gold, "#ffffff", "#b59ad6"].map((color, shade) => (
            <path
              key={color}
              d={stems
                .filter((_, i) => i % 4 === shade)
                .map(([x, y, h]) => `M${n(x - 1.9)} ${n(y - h)}l1.9-1.9 1.9 1.9-1.9 1.9z`)
                .join("")}
              fill={tone(season === "winter" ? INK.hay : color)}
            />
          ))}
        </>
      );
    }
    case "hives":
      return (
        <>
          {HIVES.map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(.42)`}>
              <path d="M-11 0V-7M11 0V-7" stroke={tone(INK.beam)} strokeWidth="2.4" />
              <path d="M-13-6H13V-10H-13z" fill={tone(INK.wood)} />
              <path d="M-11-10L-12-20-8-30 0-34-2-10z" fill={tone(bright(INK.hay))} />
              <path d="M-2-10L0-34 8-30 12-20 11-10z" fill={dim(INK.hay, 0.2)} />
              <path d="M-11.5-16H11.5M-11-22H11M-9-28H9" stroke={dim(INK.hay, 0.42)} strokeWidth="1.4" />
              <path d="M-3-10V-15H3V-10z" fill={tone(INK.beam)} />
            </g>
          ))}
        </>
      );
    case "jetty":
      return (
        <>
          <path d="M-24 0L6-50 18-50 6 0z" fill={tone(INK.wood)} />
          <path d="M-19-8L-14-16H10L8-8zM-9.5-24L-4.5-32H14L12-24zM0-40L6-50H18L16-40z" fill={tone(bright(INK.wood, 0.22))} />
          <path d="M-24 0H6V3H-24z" fill={dim(INK.wood, 0.4)} />
          <path d="M6-46V-60M18-46V-58M-12-16V-32M12-18V-32" stroke={tone(INK.beam)} strokeWidth="2.8" />
          <path d="M24-36L42-31 62-37 57-26 48-24H34L27-28z" fill={tone(INK.brick)} />
          <path d="M42-31L62-37 57-26 48-24z" fill={dim(INK.brick)} />
          <path d="M24-36L42-31 62-37" fill="none" stroke={tone(INK.cream)} strokeWidth="1.6" />
          <path d="M18-52L22-42 27-35" fill="none" stroke={tone(INK.cream)} strokeWidth=".8" />
        </>
      );
    case "firs":
      return (
        <>
          <Fir x={-27} h={74} w={42} seed={seed} tone={tone} season={season} />
          <Fir x={24} h={64} w={38} seed={seed + 40} tone={tone} season={season} />
          <Fir x={-1} h={100} w={52} seed={seed + 80} tone={tone} season={season} />
        </>
      );
    case "oak":
      return (
        <>
          <path d="M-7 0L-4-18-5-34-16-48-12-51-2-40 0-58 4-40 15-52 18-48 6-33 6-16 10 0z" fill={tone(INK.wood)} />
          <path d="M2 0L1-20 4-40 15-52 18-48 6-33 6-16 10 0z" fill={tone(INK.beam)} />
          <Leaves
            season={season}
            tone={tone}
            colors={colors}
            seed={seed}
            masses={[
              [24, -55, 23, 17],
              [-23, -56, 23, 17],
              [0, -73, 30, 21],
            ]}
          />
        </>
      );
    case "hay":
      return (
        <>
          {(
            [
              [-34, 1, 0.64],
              [40, -2, 0.53],
              [6, 6, 0.82],
            ] as const
          ).map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <path d="M-17 0L-16-17 0-38-5 3z" fill={tone(bright(INK.hay, 0.4))} />
              <path d="M-5 3L0-38 8 2z" fill={tone(INK.hay)} />
              <path d="M8 2L0-38 16-17 17 0z" fill={dim(INK.hay, 0.28)} />
              <path d="M0-37V-44" stroke={tone(INK.beam)} strokeWidth="2" />
            </g>
          ))}
        </>
      );
    case "birches":
      return (
        <>
          {[-36, -15, 7, 30].map((x, i) => {
            const h = 60 + chance(seed + i) * 30;
            return (
              <g key={x}>
                <path d={`M${x - 1.4} 0L${x} ${n(-h)}H${x + 1.6}L${x + 1.6} 0z`} fill={tone(INK.wool)} />
                <path d={`M${x} -10h1.6M${x - 1} -21h1.6M${x} -33h1.6`} stroke={tone(INK.beam)} strokeWidth="1.5" />
                <Leaves
                  season={season}
                  tone={tone}
                  colors={colors}
                  seed={seed + i * 9}
                  masses={[
                    [x, -h * 0.74, 12, 20],
                    [x + 1, -h, 8, 17],
                  ]}
                />
              </g>
            );
          })}
        </>
      );
    case "gate":
      return (
        <g transform="scale(1 .6)">
          <path d="M-72 6L-68-13-44-16-20-15V4z" fill={tone(INK.stone)} />
          <path d="M22 4V-15L46-16 70-10 74 9z" fill={dim(INK.stone, 0.18)} />
          <path
            d="M-70-3L-46-6-20-5M-58 5V-4M-40 4V-5M-28 4V-5M-62-4V-13M-50-6V-15M-32-5V-15M22-5L46-6 72 0M32 4V-5M48 5V-6M62 7V-2M38-5V-15M56-3V-13"
            fill="none"
            stroke={dim(INK.stone, 0.42)}
            strokeWidth="1.3"
          />
          <path d="M-68-13L-44-16-20-15M22-15L46-16 70-10" stroke={tone(bright(INK.stone, 0.6))} strokeWidth="3" fill="none" />
          <path d="M-15-18H17M-15-11H17M-15-4H17M-15-3L17-18" stroke={tone(INK.wood)} strokeWidth="2.6" />
          <path d="M-18 5V-24M20 5V-24" stroke={tone(INK.beam)} strokeWidth="4" />
        </g>
      );
    case "boat":
      return (
        <>
          <g transform="translate(0 3) scale(.55)">
            <path d="M-38-13L0-9 36-17 0-3z" fill={tone(INK.beam)} />
            <path d="M-38-13L-20-6 0-3-2 7H-18L-30 2z" fill={tone(bright(INK.slate, 0.2))} />
            <path d="M0-3L18-8 36-17 30-1 14 6-2 7z" fill={dim(INK.slate, 0.25)} />
            <path d="M-38-13L-20-6 0-3 18-8 36-17" fill="none" stroke={tone(INK.cream)} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M-12 14L50-22" stroke={tone(INK.wood)} strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <path
            d="M-37 6L-39-22-35 6zM-33 7L-28-26-31 7zM-28 7L-22-17-26 7zM33 6L31-20 35 6zM37 6L42-24 39 6zM29 6L26-14 31 6z"
            fill={tone(season === "winter" ? INK.hay : colors[1]!)}
          />
          <path d="M-38-22V-16M-28-26V-20M42-24V-18M31-20V-14" stroke={tone(INK.beam)} strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
  }
}
