// Everything that grows and stands in the valley, drawn once in the dark and once in the light.
// One scale for all of it: ten units are a metre. A door is 19 high, somebody 17, a heron 11, a rowing boat 41 long.
import { chance } from "./chance";
import { Heron } from "./Nature";
import { mix, paint, paintIn, type Look, type Season } from "./season";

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

/** The colours of the light, the only ones the drawings use. */
const LIT = {
  body: "#24584a",
  mid: "#437a60",
  high: "#b4c79a",
  pale: "#e2dcb4",
  wall: "#a7b08d",
  shade: "#54705f",
  roof: "#2f5b4d",
  wood: "#7a8769",
  leaf: "#24584a",
  leafMid: "#437a60",
  leafHigh: "#b4c79a",
  snow: "#f4f8f0",
};
export type Tone = typeof LIT;

/** By day, walls, roofs and wood have colours of their own, in every season. */
const DAYLIGHT: Partial<Tone> = { wall: "#f3e6cd", shade: "#cfb795", roof: "#b8644c", wood: "#a0744f" };
const GOLD = { leaf: "#85652a", leafMid: "#c99a3d", leafHigh: "#f3d98a" };
/** The trees that do not have the leaves of the others. */
const FOLIAGE: Partial<Record<Season, Partial<Record<Kind, Partial<Tone>>>>> = {
  spring: { orchard: { leaf: "#9a6b7e", leafMid: "#dda8b6", leafHigh: "#fdebec" } },
  autumn: { birches: GOLD, poplars: GOLD, willow: GOLD },
};
/** The air between you and the far shore: what is far fades into it, in the dark as in the light. */
export const litTone = (depth: number, look: Look, season: Season, kind: Kind) => {
  const [haze, near] = [paint(look, "ground", "#6f9f86"), paint(look, "ground", "#123c34")];
  const own: Partial<Tone> = { ...(look.light === "day" && DAYLIGHT), ...FOLIAGE[season]?.[kind] };
  return Object.fromEntries(
    Object.entries(LIT).map(([key, green]) => {
      const color = own[key as keyof Tone] ?? paintIn(season, look.light, key.startsWith("leaf") ? "leaves" : "things", green);
      return [key, mix(mix(color, haze, 0.42 * (1 - depth)), near, 0.22 * depth)];
    }),
  ) as Tone;
};
/** One colour for all of it, but the snow. */
const plain = (color: string, snow: string) => ({ ...Object.fromEntries(Object.keys(LIT).map((key) => [key, color])), snow }) as Tone;
/** What no star has lit, by night: a shape in the dark. */
export const darkTone = (depth: number, season: Season) => {
  const color = paintIn(season, "night", "things", mix("#062421", "#020e0d", Math.min(1, depth * 1.25)));
  return plain(color, mix(color, "#8fb0c2", 0.22));
};
/** By day: a drawing to colour in, whose lines are in `pencilIn`. */
export const paperTone = (season: Season) => plain(paintIn(season, "day", "things", "#f0eedd"), "#ffffff");
export const pencilIn = (season: Season) => paintIn(season, "day", "things", "#123c34");

const n = (value: number) => value.toFixed(1);

type FirProps = { x: number; h: number; w: number; seed: number; tone: Tone; season: Season };
function Fir({ x, h, w, seed, tone, season }: FirProps) {
  const isWhite = season === "winter";
  const tiers = 8;
  const [left, right, light]: [string[], string[], string[]] = [[], [], []];
  for (let i = 1; i <= tiers; i++) {
    const y = -h + (h * 0.9 * i) / tiers;
    const half = (w / 2) * ((i + 0.3) / tiers);
    const [a, b] = [chance(seed + i), chance(seed + i * 5 + 2)];
    left.push(`${n(x - half * (0.82 + a * 0.3))} ${n(y + 2)}`, `${n(x - half * 0.42)} ${n(y - 1)}`);
    right.unshift(`${n(x + half * 0.42)} ${n(y - 1)}`, `${n(x + half * (0.82 + b * 0.3))} ${n(y + 2)}`);
    light.push(`M${n(x - 0.5)} ${n(y - h / tiers)}q${n(-half * 0.3)} ${n(h * 0.06)} ${n(-half * 0.78)} ${n(h * 0.088)}`);
  }
  return (
    <>
      <path d={`M${x - 1.6} 0V${-h * 0.15}h3.2V0z`} fill={tone.wood} />
      <path d={`M${x} ${-h - 3}L${left.join("L")}L${right.join("L")}z`} fill={tone.body} />
      <path
        d={light.join("")}
        fill="none"
        stroke={isWhite ? tone.snow : tone.high}
        strokeWidth={isWhite ? 4 : 1.3}
        strokeLinecap="round"
        opacity=".75"
      />
    </>
  );
}

type Mass = readonly [x: number, y: number, rx: number, ry: number];
/** Leaves in clumps: dark ones behind, then lighter ones and dabs of light on the side of the sky. */
function Leaves({ masses, seed, tone, season }: { masses: readonly Mass[]; seed: number; tone: Tone; season: Season }) {
  if (season === "winter") {
    // Only the branches are left, with a little snow on them.
    const boughs = masses.flatMap(([x, y, rx, ry], m) =>
      Array.from({ length: 9 }, (_, i) => {
        const turn = -2.9 + (2.66 * i) / 8 + (chance(seed + m * 17 + i) - 0.5) * 0.3;
        const far = 0.75 + 0.35 * chance(seed + m * 17 + i * 3);
        const [ex, ey] = [x + Math.cos(turn) * rx * far, y + Math.sin(turn) * ry * far];
        const [mx, my] = [x + Math.cos(turn) * rx * 0.3, y + ry * 0.1];
        const [fx, fy] = [(mx + ex) / 2, (my + ey) / 2];
        const fork = `M${n(fx)} ${n(fy)}l${n(rx * 0.16)} ${n(-ry * 0.34)}`;
        return {
          bough: `M${n(x)} ${n(y + ry)}Q${n(mx)} ${n(my)} ${n(ex)} ${n(ey)}${fork}`,
          tip: `M${n(fx)} ${n(fy - 1)}L${n(ex)} ${n(ey - 1)}`,
        };
      }),
    );
    return (
      <g fill="none" strokeLinecap="round">
        <path d={boughs.map(({ bough }) => bough).join("")} stroke={tone.wood} strokeWidth="1.3" />
        <path d={boughs.map(({ tip }) => tip).join("")} stroke={tone.snow} strokeWidth="1" />
      </g>
    );
  }
  const dabs = (count: number, [x, y, rx, ry]: Mass, from: number, size: number, lift: number, reach: number) =>
    Array.from({ length: count }, (_, i) => {
      const turn = chance(from + i * 2.7) * 6.283;
      const far = Math.sqrt(chance(from + i * 1.9 + 4)) * reach;
      const r = size * (0.7 + 0.6 * chance(from + i * 3.1 + 8));
      const [cx, cy] = [x + Math.cos(turn) * far * rx - lift * rx, y + Math.sin(turn) * far * ry - lift * ry * 1.3];
      return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r * 0.82)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r * 0.82)} 0 1 0 ${n(-2 * r)} 0`;
    }).join("");
  const all = (count: number, from: number, size: number, lift: number, reach: number) =>
    masses
      .map((mass, i) =>
        dabs(Math.round(count * Math.sqrt((mass[2] * mass[3]) / 400)), mass, seed + from + i * 17, size, lift, reach),
      )
      .join("");
  return (
    <>
      <path
        className="tn-mass"
        d={
          masses
            .map(
              ([x, y, rx, ry]) =>
                `M${x - rx * 0.8} ${y}a${rx * 0.8} ${ry * 0.8} 0 1 0 ${rx * 1.6} 0a${rx * 0.8} ${ry * 0.8} 0 1 0 ${-rx * 1.6} 0`,
            )
            .join("") + all(20, 1, 5.4, 0, 0.86)
        }
        fill={tone.leaf}
      />
      <path className="tn-mass" d={all(15, 50, 3.6, 0.16, 0.8)} fill={tone.leafMid} />
      <path className="tn-dabs" d={all(17, 90, 1.5, 0.3, 0.72)} fill={tone.leafHigh} opacity=".8" />
    </>
  );
}

const HIVES = [-42, -26, -9, 8, 25, 41].map((x, i) => [x, i % 2 ? 4 : -3] as const);

/** What the snow covers. The firs, the walls and the stones carry theirs in their own drawing. */
const caps = (size: number, tops: readonly (readonly [x: number, y: number])[]) => {
  const cap = [2, -12, 11, -14, 9, 2, 11, 14, -5, -4, -11, -2, -6, -2, -11, 2].map((at) => n(at * size)).join(" ");
  return tops.map(([x, y]) => `M${n(x - 11 * size)} ${n(y + 13 * size)}q${cap}z`).join("");
};
const SNOW: Partial<Record<Kind, string>> = {
  house: "M-22-57H37L64-29Q57-34 51-31T38-32 26-30 14-32 5-29L-22-54-49-25-53-27zM26-68H40V-72H26z",
  mill: "M-16-64Q-14-82 0-85Q14-82 16-64Q8-70 0-66T-16-64z",
  farm: "M-24-60H35L60-32Q53-37 46-34T32-35 20-32 8-34 2-32L-24-57-49-30-53-32zM64-57Q75-73 86-57Q80-62 75-60T64-57z",
  observatory: "M-34-46Q-30-76 0-79Q9-78 14-74Q-6-72-14-62T-34-46zM30-19L37-32H61L67-19Q61-25 55-21T44-22 30-19z",
  cottage: "M-44-20Q-34-54-16-55H16Q34-54 44-20Q37-34 28-31T12-33-4-30-20-33-44-20zM19-66H30V-70H19z",
  bridge: "M-62-2Q-34-41 0-41T62-2V-6Q34-45 0-45T-62-6z",
  gate: "M-69-8Q-44-11-20-9V-11.5Q-44-14-69-10.5zM22-9Q46-11 70-6V-8.5Q46-14 22-11.5z",
  hay: caps(0.75, [
    [-34, -23],
    [6, -25],
    [40, -22],
  ]),
  hives: caps(
    0.42,
    HIVES.map(([x, y]) => [x, y - 15]),
  ),
  boat: "M-21-4Q-2 3.5 20-6.5Q1-4-21-4z",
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

type MotifProps = { kind: Kind; seed: number; tone: Tone; season: Season; isHeronAway?: boolean };
export function Motif(props: MotifProps) {
  return (
    <>
      <Drawing {...props} />
      {props.season === "winter" && SNOW[props.kind] && <path d={SNOW[props.kind]} fill={props.tone.snow} />}
    </>
  );
}

function Drawing({ kind, seed, tone, season, isHeronAway }: MotifProps) {
  switch (kind) {
    case "house":
      return (
        <>
          <path d="M-46 0V-30L-22-52 2-30V0z" fill={tone.wall} />
          <path d="M2 0V-30H58V0z" fill={tone.shade} />
          <path d="M-22-54L36-54 64-28H4z" fill={tone.roof} />
          <path d="M-51-26L-22-54 6-26" fill="none" stroke={tone.high} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M-22-54H36M-12-46H44M-3-38H54" stroke={tone.mid} strokeWidth="1.1" />
          <path d="M28-50V-68H38V-50z" fill={tone.wall} />
          <path d="M-9 0V-19H-1V0zM36-10V-20H46V-10z" fill={tone.roof} />
          <path d="M66 0V-13M76 0V-12M86 0V-12M96 1V-11M60-9L100-7M60-4L100-3" stroke={tone.wood} strokeWidth="1.6" />
        </>
      );
    case "mill":
      return (
        <>
          <path d="M-20 0L-13-62H13L20 0z" fill={tone.shade} />
          <path d="M-20 0L-13-62H-1L-2 0z" fill={tone.wall} />
          <path d="M-16-61Q-14-80 0-82Q14-80 16-61z" fill={tone.roof} />
          <path d="M-17-14H-3M-16-28H-2M-15-42H-2M3-20H16M3-34H15M3-48H13" stroke={tone.mid} strokeWidth="1" />
          <g transform="translate(-3 -66) rotate(24)">
            {[0, 90, 180, 270].map((turn) => (
              <g key={turn} transform={`rotate(${turn})`}>
                <path d="M0 0V-54" stroke={tone.wood} strokeWidth="2.2" />
                <path
                  d="M1-14H13V-53H1M1-22H13M1-30H13M1-38H13M1-46H13M7-14V-53"
                  fill="none"
                  stroke={tone.high}
                  strokeWidth="1.1"
                />
              </g>
            ))}
            <circle r="3.5" fill={tone.pale} />
          </g>
          <path d="M20 0V-10M34 0V-9M48 1V-8M18-7L50-5" stroke={tone.wood} strokeWidth="1.6" />
        </>
      );
    case "farm":
      return (
        <>
          <path d="M-46 0V-34L-24-54-2-34V0z" fill={tone.wall} />
          <path d="M-2 0V-34H54V0z" fill={tone.shade} />
          <path d="M-24-57H34L60-31H2z" fill={tone.roof} />
          <path d="M-50-31L-24-57 2-31" fill="none" stroke={tone.high} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M-38 0V-24H-20V0M-38-24L-20 0M-20-24L-38 0" fill="none" stroke={tone.roof} strokeWidth="1.6" />
          <path d="M-28-37H-20V-44H-28z" fill={tone.roof} />
          <path d="M66 0V-58Q75-68 84-58V0z" fill={tone.wall} />
          <path d="M76 0V-63Q80-63 84-58V0z" fill={tone.shade} />
          <path d="M66-14H84M66-28H84M66-42H84M-10-49H42M0-41H50" stroke={tone.mid} strokeWidth="1.1" />
        </>
      );
    case "observatory":
      return (
        <>
          <path d="M-34 0V-34H34V0z" fill={tone.shade} />
          <path d="M-34 0V-34H4V0z" fill={tone.wall} />
          <path d="M-38-34H38V-39H-38z" fill={tone.wood} />
          <path d="M-35-39Q-34-74 0-76Q34-74 35-39z" fill={tone.mid} />
          <path d="M-35-39Q-34-74 0-76Q-16-66-18-39z" fill={tone.wall} />
          <path d="M6-39Q8-62 14-73Q20-71 25-66Q19-56 18-39z" fill={tone.roof} />
          <path d="M11-50L31-84 38-80 18-45z" fill={tone.pale} />
          <path d="M-35-39Q-34-74 0-76" fill="none" stroke={tone.high} strokeWidth="2.2" />
          <path d="M-26-27H-14V-14H-26z" fill={tone.roof} />
          <path d="M34 0V-20H62V0z" fill={tone.wall} />
          <path d="M31-20L38-30H60L66-20z" fill={tone.roof} />
        </>
      );
    case "cottage":
      return (
        <>
          <path d="M-36 0V-24H36V0z" fill={tone.wall} />
          <path d="M14 0V-24H36V0z" fill={tone.shade} />
          <path d="M-44-20Q-34-50-16-52H16Q34-50 44-20Q30-26 20-23Q10-29 0-23Q-10-29-20-23Q-32-26-44-20z" fill={tone.wood} />
          <path
            d="M-36-28Q-28-44-18-48M-22-30Q-16-42-10-48M-6-30Q-4-42-1-48M10-30Q9-42 8-48M24-30Q21-42 16-48"
            fill="none"
            stroke={tone.high}
            strokeWidth="1.1"
            opacity=".7"
          />
          <path d="M20-50V-66H29V-46z" fill={tone.shade} />
          <path d="M-6 0V-18H4V0z" fill={tone.roof} />
          <path
            d="M-60 0V-9M-52 0V-10M-44 0V-9M44 0V-9M52 0V-10M60 0V-9M-62-6H-42M42-6H62"
            stroke={tone.pale}
            strokeWidth="1.6"
          />
        </>
      );
    case "bridge":
      return (
        <>
          <path d="M-62 6Q-34-34 0-34T62 6H34Q24-16 0-16T-34 6z" fill={tone.shade} />
          <path d="M-62-2Q-34-41 0-41T62-2V4Q34-34 0-34T-62 4z" fill={tone.wall} />
          <path d="M-34 6Q-24-16 0-16T34 6" fill="none" stroke={tone.high} strokeWidth="2.4" strokeDasharray="6 1.5" />
          <path
            d="M-48-6L-42-1M-37-17L-33-10M-24-26L-21-18M-9-30L-8-21M8-30L7-21M23-26L20-18M37-17L33-10"
            stroke={tone.body}
            strokeWidth="1"
          />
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
          ].map(([x, y, r]) => (
            <g key={x}>
              <ellipse cx={x} cy={y! + r! * 0.3} rx={r} ry={r! * 0.42} fill={tone.shade} />
              <ellipse cx={x} cy={y} rx={r! * 0.92} ry={r! * 0.32} fill={tone.pale} />
            </g>
          ))}
          <path
            d="M-58 8Q-57-6-61-18M-52 8Q-52-5-49-15M44-2Q45-12 42-20M50-2Q51-10 54-18"
            fill="none"
            stroke={tone.high}
            strokeWidth="1.5"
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
          ].map(([x, y, s, side]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s! * side!} ${s})`}>
              <path d="M-9 0V-6M-4 0V-6M5 0V-6M9 0V-6" stroke={tone.body} strokeWidth="2" />
              <path d="M-13-8Q-16-15-9-17Q-5-22 1-19Q8-21 11-16Q16-13 13-8Q12-3 5-4Q-2-2-7-4Q-12-3-13-8z" fill={tone.wall} />
              <path
                d="M-13-10Q-15-15-9-17Q-5-22 1-19Q8-21 11-16"
                fill="none"
                stroke={tone.pale}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path d="M12-14Q19-17 21-11Q20-7 16-8Q12-9 12-14z" fill={tone.body} />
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
              <path d="M-1.5 0V-16H1.5V0z" fill={tone.wood} />
              <Leaves season={season} tone={tone} seed={seed + i * 11} masses={[[0, -24, 13, 12]]} />
              {season !== "winter" && (
                <path d="M-6-22h.1M3-28h.1M5-19h.1M-2-32h.1" stroke={tone.pale} strokeWidth="3.2" strokeLinecap="round" />
              )}
            </g>
          ))}
        </>
      );
    case "reeds":
      return (
        <>
          <path
            d={Array.from({ length: 40 }, (_, i) => {
              const x = -62 + i * 2.6 + (i > 21 ? 24 : 0);
              const h = 12 + chance(seed + i) * 15;
              return `M${n(x)} 6Q${n(x + 1)} ${n(-h * 0.5)} ${n(x + (chance(seed + i * 3) - 0.4) * 9)} ${n(-h)}`;
            }).join("")}
            fill="none"
            stroke={tone.high}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path d="M-52-23V-17M-31-27V-21M31-26V-20M52-24V-18" stroke={tone.wood} strokeWidth="2.2" strokeLinecap="round" />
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
                <path d="M-1.5 0V-14H1.5V0z" fill={tone.wood} />
                <path
                  d={`M0 ${n(-h)}Q8 ${n(-h * 0.62)} 8.5 ${n(-h * 0.36)}Q7-9 0-8Q-7-9-8.5 ${n(-h * 0.36)}Q-8 ${n(-h * 0.62)} 0 ${n(-h)}z`}
                  fill={season === "winter" ? "none" : tone.leaf}
                />
                {season === "winter" && (
                  <path
                    d={[0.2, 0.32, 0.44, 0.56, 0.68].reduce(
                      (d, t) =>
                        `${d}M0 ${n(-h * t)}q-6 ${n(-h * 0.06)}-6 ${n(-h * 0.2)}M0 ${n(-h * (t + 0.05))}q6 ${n(-h * 0.06)} 6 ${n(-h * 0.2)}`,
                      `M0-10V${n(-h * 0.96)}`,
                    )}
                    fill="none"
                    stroke={tone.wood}
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                )}
                <path
                  d={`M-1 ${n(-h * 0.9)}Q-5 ${n(-h * 0.6)}-5.5 ${n(-h * 0.36)}M0 ${n(-h * 0.7)}Q-2 ${n(-h * 0.5)}-1.5 ${n(-h * 0.28)}M3 ${n(-h * 0.55)}Q4 ${n(-h * 0.4)} 3-14`}
                  fill="none"
                  stroke={tone.leafHigh}
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity=".7"
                />
              </g>
            );
          })}
        </>
      );
    case "willow":
      return (
        <>
          <path d="M-8 2Q-3-20-9-44L-3-46Q0-36 5-48L10-46Q3-22 9 2z" fill={tone.wood} />
          <Leaves season={season} tone={tone} seed={seed} masses={[[0, -66, 34, 18]]} />
          <path
            d={Array.from({ length: 21 }, (_, i) => {
              const x = -46 + i * 4.6;
              const top = -72 + Math.abs(i - 10) * 1.9;
              return `M${n(x * 0.8)} ${n(top)}Q${n(x * 1.15)} ${n(top + 14)} ${n(x * 1.1)} ${n(top + 38 + chance(seed + i) * 24)}`;
            }).join("")}
            fill="none"
            stroke={tone.leafMid}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d={Array.from({ length: 14 }, (_, i) => {
              const x = -44 + i * 6.4;
              const top = -70 + Math.abs(i - 7) * 2.6;
              return `M${n(x * 0.8)} ${n(top)}Q${n(x * 1.12)} ${n(top + 14)} ${n(x * 1.06)} ${n(top + 30 + chance(seed + i * 3) * 18)}`;
            }).join("")}
            fill="none"
            stroke={tone.leafHigh}
            strokeWidth="1"
            strokeLinecap="round"
            opacity=".8"
          />
        </>
      );
    case "flowers": {
      const stems = Array.from(
        { length: 90 },
        (_, i) => [-74 + chance(seed + i) * 148, -10 + chance(seed + i * 3) * 24, 4 + chance(seed + i * 7) * 6] as const,
      );
      return (
        <>
          <path
            d={stems.map(([x, y, h]) => `M${n(x)} ${n(y)}q1 ${n(-h / 2)} 0 ${n(-h)}`).join("")}
            fill="none"
            stroke={tone.mid}
            strokeWidth="1.3"
          />
          <path
            d={stems.map(([x, y, h]) => `M${n(x)} ${n(y - h)}h.1`).join("")}
            fill="none"
            stroke={tone.pale}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d={stems
              .filter((_, i) => i % 3 === 0)
              .map(([x, y, h]) => `M${n(x + 3)} ${n(y - h + 2)}h.1`)
              .join("")}
            fill="none"
            stroke={tone.high}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      );
    }
    case "hives":
      return (
        <>
          {HIVES.map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(.42)`}>
              <path d="M-11 0V-7M11 0V-7" stroke={tone.wood} strokeWidth="2" />
              <path d="M-13-7H13V-10H-13z" fill={tone.wood} />
              <path d="M-11-10Q-13-32 0-34Q13-32 11-10z" fill={tone.shade} />
              <path d="M-11-10Q-13-32 0-34Q-3-20-2-10z" fill={tone.wall} />
              <path d="M-11.5-16H11.5M-11-22H11M-9-28H9" stroke={tone.pale} strokeWidth="1.2" opacity=".7" />
              <path d="M-3-10V-14H3V-10z" fill={tone.body} />
            </g>
          ))}
        </>
      );
    case "jetty":
      return (
        <>
          <path d="M-24 0L6-50 18-50 6 0z" fill={tone.wood} />
          <path d="M-19-8H8M-14-16H10M-9.5-24H12M-4.5-32H14M0-40H16" stroke={tone.shade} strokeWidth="1.2" />
          <path d="M-24 0L6-50" stroke={tone.high} strokeWidth="1.4" />
          <path d="M6-46V-60M18-46V-58M-12-16V-32M12-18V-32" stroke={tone.wall} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24-36Q42-28 62-37Q58-24 48-24H34Q27-26 24-36z" fill={tone.body} />
          <path d="M24-36Q42-28 62-37" fill="none" stroke={tone.pale} strokeWidth="1.5" />
          <path d="M18-52Q22-40 27-35" fill="none" stroke={tone.high} strokeWidth=".8" />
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
          <path d="M-7 0Q-3-16-5-34L-16-48-12-51-2-40 0-58 4-40 15-52 18-48 6-33Q5-14 10 0z" fill={tone.wood} />
          <Leaves
            season={season}
            tone={tone}
            seed={seed}
            masses={[
              [-23, -56, 22, 16],
              [24, -55, 22, 16],
              [0, -74, 29, 20],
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
              [6, 6, 0.82],
              [40, -2, 0.53],
            ] as const
          ).map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <path d="M-17 0Q-20-20-6-31L0-38 6-31Q20-20 17 0Q0 5-17 0z" fill={tone.shade} />
              <path d="M-17 0Q-20-20-6-31L0-38Q-2-16-3 2Q-10 2-17 0z" fill={tone.wall} />
              <path
                d="M-14-5Q-14-18-5-29M-9-2Q-9-18-2-32M4-1Q6-16 2-30M11-3Q12-16 5-28"
                fill="none"
                stroke={tone.pale}
                strokeWidth="1"
                opacity=".8"
              />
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
                <path d={`M${x} 0L${x + 1} ${n(-h)}`} stroke={tone.pale} strokeWidth="2.4" />
                <Leaves
                  season={season}
                  tone={tone}
                  seed={seed + i * 9}
                  masses={[
                    [x, -h * 0.72, 11, 20],
                    [x + 1, -h, 7, 17],
                  ]}
                />
                <path d={`M${x} -10h2M${x - 1} -21h2M${x} -33h2`} stroke={tone.body} strokeWidth="1.4" />
              </g>
            );
          })}
        </>
      );
    case "gate":
      return (
        <>
          <g transform="scale(1 .6)">
            <path d="M-72 6L-68-13Q-44-18-20-15L-20 4zM22 4L22-15Q46-18 70-10L74 9z" fill={tone.shade} />
            <path
              d="M-68-13Q-44-18-20-15M22-15Q46-18 70-10"
              stroke={tone.pale}
              strokeWidth="2.6"
              fill="none"
              strokeDasharray="9 2 6 2"
            />
            <path d="M-66-5H-22M-68 0H-22M24-6H70M24 0H72" stroke={tone.wall} strokeWidth="1.8" strokeDasharray="8 3 5 3" />
            <path d="M-18 5V-24M20 5V-24" stroke={tone.wall} strokeWidth="4" />
            <path d="M-15-18H17M-15-11H17M-15-4H17M-15-3L17-18" stroke={tone.high} strokeWidth="1.8" />
          </g>
        </>
      );
    case "boat":
      return (
        <>
          <g transform="translate(0 3) scale(.55)">
            <path d="M-38-13Q-4 1 36-17Q32 4 14 6L-18 7Q-34 4-38-13z" fill={tone.shade} />
            <path d="M-38-13Q-4 1 36-17Q2-13-38-13z" fill={tone.wall} />
            <path d="M-20-10L-14-4M4-11L10-5M-12 14L50-22" stroke={tone.pale} strokeWidth="1.8" strokeLinecap="round" />
          </g>
          <path
            d="M-36 6Q-35-8-38-22M-32 7Q-31-6-28-26M-27 7Q-26-5-22-17M34 6Q34-6 31-20M38 6Q39-8 42-24M30 6Q29-4 26-14"
            fill="none"
            stroke={tone.high}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path d="M-38-22V-16M-28-26V-20M42-24V-18M31-20V-14" stroke={tone.wood} strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
  }
}
