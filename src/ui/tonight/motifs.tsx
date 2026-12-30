// Everything that grows and stands in the valley, drawn once in the dark and once in the light.
import { chance } from "../chance";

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

/** The same, as the words say it. */
export const FOUND: Record<Kind, string> = {
  house: "a house with a lamp at its window",
  mill: "a windmill with a lamp at its door",
  farm: "a farm with its yard lit",
  observatory: "a small observatory with its dome open",
  cottage: "a cottage with two bright windows",
  jetty: "a jetty on the lake",
  bridge: "a stone bridge over the stream",
  stones: "stepping stones across the water",
  firs: "three firs",
  oak: "an old oak",
  hay: "a few haystacks",
  birches: "a row of birches",
  gate: "a wall and its gate",
  boat: "a boat pulled ashore",
  sheep: "sheep asleep in the grass",
  orchard: "a small orchard",
  reeds: "a heron in the reeds",
  poplars: "a line of poplars",
  willow: "a willow by the water",
  flowers: "a meadow in flower",
  hives: "a row of beehives",
};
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
};
export type Tone = typeof LIT;

const hex = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [p, q] = [hex(a), hex(b)];
  return `#${p
    .map((v, i) =>
      Math.round(v + (q[i]! - v) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};
/** The air between you and the far shore: what is far fades into it, in the dark as in the light. */
export const litTone = (depth: number) =>
  Object.fromEntries(
    Object.entries(LIT).map(([key, color]) => [key, mix(mix(color, "#6f9f86", 0.42 * (1 - depth)), "#123c34", 0.22 * depth)]),
  ) as Tone;
export const darkTone = (depth: number) => {
  const color = mix("#062421", "#020e0d", Math.min(1, depth * 1.25));
  return Object.fromEntries(Object.keys(LIT).map((key) => [key, color])) as Tone;
};

const n = (value: number) => value.toFixed(1);

function Fir({ x, h, w, seed, tone }: { x: number; h: number; w: number; seed: number; tone: Tone }) {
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
      <path d={light.join("")} fill="none" stroke={tone.high} strokeWidth="1.3" strokeLinecap="round" opacity=".75" />
    </>
  );
}

type Mass = readonly [x: number, y: number, rx: number, ry: number];
/** Leaves in clumps: dark ones behind, then lighter ones and dabs of light on the side of the sky. */
function Leaves({ masses, seed, tone }: { masses: readonly Mass[]; seed: number; tone: Tone }) {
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
        d={
          masses
            .map(
              ([x, y, rx, ry]) =>
                `M${x - rx * 0.8} ${y}a${rx * 0.8} ${ry * 0.8} 0 1 0 ${rx * 1.6} 0a${rx * 0.8} ${ry * 0.8} 0 1 0 ${-rx * 1.6} 0`,
            )
            .join("") + all(20, 1, 5.4, 0, 0.86)
        }
        fill={tone.body}
      />
      <path d={all(15, 50, 3.6, 0.16, 0.8)} fill={tone.mid} />
      <path d={all(17, 90, 1.5, 0.3, 0.72)} fill={tone.high} opacity=".8" />
    </>
  );
}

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

export function Motif({ kind, seed, tone }: { kind: Kind; seed: number; tone: Tone }) {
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
            [-30, 6, 13],
            [-15, -1, 11],
            [-4, -10, 9.5],
            [8, -17, 8],
            [17, -24, 7],
            [25, -30, 5.5],
          ].map(([x, y, r]) => (
            <g key={x}>
              <ellipse cx={x} cy={y! + r! * 0.3} rx={r} ry={r! * 0.42} fill={tone.shade} />
              <ellipse cx={x} cy={y} rx={r! * 0.92} ry={r! * 0.32} fill={tone.pale} />
            </g>
          ))}
          <path
            d="M-58 8Q-57-14-62-30M-52 8Q-52-10-48-26M44-2Q45-18 41-30M50-2Q51-14 56-26"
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
            [-46, -4, 0.8, 1],
            [-14, 6, 1.1, 1],
            [18, -6, 0.78, -1],
            [46, 5, 1.05, -1],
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
              <Leaves tone={tone} seed={seed + i * 11} masses={[[0, -24, 13, 12]]} />
              <path d="M-6-22h.1M3-28h.1M5-19h.1M-2-32h.1" stroke={tone.pale} strokeWidth="3.2" strokeLinecap="round" />
            </g>
          ))}
        </>
      );
    case "reeds":
      return (
        <>
          <path
            d={Array.from({ length: 22 }, (_, i) => {
              const x = -58 + i * 5.2 + (i > 9 ? 14 : 0);
              const h = 22 + chance(seed + i) * 34;
              return `M${n(x)} 6Q${n(x + 1)} ${n(-h * 0.6)} ${n(x + (chance(seed + i * 3) - 0.4) * 14)} ${n(-h)}`;
            }).join("")}
            fill="none"
            stroke={tone.high}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path d="M-52-42V-31M-31-48V-37M38-50V-38M57-40V-30" stroke={tone.wood} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M1 6V-18M6 6V-18" stroke={tone.wood} strokeWidth="1.4" />
          <path
            d="M-16-18Q-6-31 8-30Q14-33 11-43Q8-53 15-57Q20-59 21-55L36-52 21-51Q15-51 17-43Q20-30 11-22Q2-15-16-18z"
            fill={tone.pale}
          />
          <path d="M-16-18Q-6-27 8-24" fill="none" stroke={tone.shade} strokeWidth="2.6" strokeLinecap="round" />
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
                  fill={tone.body}
                />
                <path
                  d={`M-1 ${n(-h * 0.9)}Q-5 ${n(-h * 0.6)}-5.5 ${n(-h * 0.36)}M0 ${n(-h * 0.7)}Q-2 ${n(-h * 0.5)}-1.5 ${n(-h * 0.28)}M3 ${n(-h * 0.55)}Q4 ${n(-h * 0.4)} 3-14`}
                  fill="none"
                  stroke={tone.high}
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
          <Leaves tone={tone} seed={seed} masses={[[0, -66, 34, 18]]} />
          <path
            d={Array.from({ length: 21 }, (_, i) => {
              const x = -46 + i * 4.6;
              const top = -72 + Math.abs(i - 10) * 1.9;
              return `M${n(x * 0.8)} ${n(top)}Q${n(x * 1.15)} ${n(top + 14)} ${n(x * 1.1)} ${n(top + 38 + chance(seed + i) * 24)}`;
            }).join("")}
            fill="none"
            stroke={tone.mid}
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
            stroke={tone.high}
            strokeWidth="1"
            strokeLinecap="round"
            opacity=".8"
          />
        </>
      );
    case "flowers": {
      const stems = Array.from(
        { length: 44 },
        (_, i) => [-74 + chance(seed + i) * 148, -10 + chance(seed + i * 3) * 24, 8 + chance(seed + i * 7) * 12] as const,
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
            strokeWidth="4.6"
            strokeLinecap="round"
          />
          <path
            d={stems
              .filter((_, i) => i % 3 === 0)
              .map(([x, y, h]) => `M${n(x + 4)} ${n(y - h + 4)}h.1`)
              .join("")}
            fill="none"
            stroke={tone.high}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        </>
      );
    }
    case "hives":
      return (
        <>
          {[-42, -14, 14, 42].map((x, i) => (
            <g key={x} transform={`translate(${x} ${i % 2 ? 4 : -2})`}>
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
          <Fir x={-27} h={74} w={42} seed={seed} tone={tone} />
          <Fir x={24} h={64} w={38} seed={seed + 40} tone={tone} />
          <Fir x={-1} h={100} w={52} seed={seed + 80} tone={tone} />
        </>
      );
    case "oak":
      return (
        <>
          <path d="M-7 0Q-3-16-5-34L-16-48-12-51-2-40 0-58 4-40 15-52 18-48 6-33Q5-14 10 0z" fill={tone.wood} />
          <Leaves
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
              [-34, 1, 0.85],
              [6, 6, 1.1],
              [40, -2, 0.7],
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
        </>
      );
    case "boat":
      return (
        <>
          <path d="M-38-13Q-4 1 36-17Q32 4 14 6L-18 7Q-34 4-38-13z" fill={tone.shade} />
          <path d="M-38-13Q-4 1 36-17Q2-13-38-13z" fill={tone.wall} />
          <path d="M-20-10L-14-4M4-11L10-5M-12 14L50-22" stroke={tone.pale} strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M-62 8Q-60-20-66-44M-56 8Q-55-14-50-52M-50 8Q-48-14-42-34M58 6Q58-16 53-38M64 6Q66-20 70-46M52 6Q50-10 45-26"
            fill="none"
            stroke={tone.high}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path d="M-66-44V-34M-50-52V-41M70-46V-36M53-38V-29" stroke={tone.wood} strokeWidth="3.6" strokeLinecap="round" />
        </>
      );
  }
}
