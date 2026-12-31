// What moves in the valley: smoke, leaves and petals, somebody at a window. Each comes with the light of the star that shows its place.
import type { CSSProperties } from "react";
import { chance } from "./chance";
import type { Kind } from "./found";
import { FlyingHeron, type Flight, type Plumage } from "./Nature";
import type { Season } from "./season";

/** The windows and the doors that a lamp lights, by home, from its foot. */
export type Lamps = Partial<Record<Kind, readonly (readonly [x: number, y: number, w: number, h: number])[]>>;
type Chimneys = Partial<Record<Kind, readonly [x: number, y: number]>>;
const CHIMNEYS: Chimneys = { house: [33, -69], cottage: [24.5, -67] };
/** Where leaves come off: how far on each side of the trunk, and between which heights. */
type Crowns = Partial<Record<Kind, readonly [half: number, top: number, low: number]>>;
const CROWNS: Crowns = {
  oak: [40, -84, -46],
  orchard: [56, -38, -16],
  birches: [40, -88, -40],
  poplars: [54, -76, -24],
  willow: [40, -78, -36],
};
/** The petals and the leaves, in the air as in the grass. */
export const FALLING = { spring: ["#fdf6e3", "#f0b9c8"], autumn: ["#c8642f", "#e0a04c", "#8f4526"] };
const fallingFrom = (kind: Kind, season: Season, crowns: Crowns) =>
  !crowns[kind] ? null : season === "autumn" ? FALLING.autumn : season === "spring" && kind === "orchard" ? FALLING.spring : null;

const vary = (values: Record<string, string | number>) => values as CSSProperties;

/** Puffs so soft that they melt into one another. */
const Smoke = ({ at: [x, y], fill }: { at: readonly [number, number]; fill: string }) => (
  <g transform={`translate(${x} ${y})`}>
    {Array.from({ length: 9 }, (_, i) => (
      <circle key={i} className="tn-puff" r="6" fill={fill} style={vary({ "--tn-turn": i })} />
    ))}
  </g>
);

function Shed({ crown: [half, top, low], seed, colors, count }: { crown: NonNullable<Crowns[Kind]>; seed: number; colors: readonly string[]; count: number }) {
  return Array.from({ length: count }, (_, i) => {
    const pick = (salt: number) => chance(seed + i * 7.3 + salt);
    const [x, y] = [(pick(1) * 2 - 1) * half, top + pick(2) * (low - top)];
    const lasts = 17 + pick(3) * 9;
    return (
      <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
        <path
          className="tn-leaf"
          d="M-1 0Q0-1.1 1.2 0Q0 .8-1 0z"
          fill={colors[i % colors.length]}
          style={vary({
            "--tn-far": `${(40 + pick(4) * 70).toFixed(1)}px`,
            "--tn-down": `${(pick(5) * 14 - y).toFixed(1)}px`,
            "--tn-lasts": `${lasts.toFixed(1)}s`,
            "--tn-since": `${(-pick(6) * lasts).toFixed(1)}s`,
          })}
        />
      </g>
    );
  });
}

export const windowsOf = (kind: Kind, lamps: Lamps) => (lamps[kind] ?? []).filter(([, y, , h]) => y + h < 0); // the others are doors

/** Somebody who crosses the room, stops at the window with a cup, and goes back later. Seen from the side, and no larger than the door allows. */
function Passer({ windows, id }: { windows: ReturnType<typeof windowsOf>; id: string }) {
  const first = windows[0]!;
  const left = Math.min(...windows.map(([x]) => x)) - 4;
  const right = Math.max(...windows.map(([x, , w]) => x + w)) + 4;
  return (
    <>
      <clipPath id={id}>
        <path d={windows.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`).join("")} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <g transform={`translate(0 ${Math.min(0, first[1] + 20)})`}>
          <g
            className="tn-passer"
            style={vary({ "--tn-from": `${left}px`, "--tn-halt": `${first[0] + first[2] / 4}px`, "--tn-to": `${right}px` })}
          >
            {/* the back, the chest and the skirt, then the head and its hair, then the arm and the cup */}
            <path d="M-.5-14.4Q-1.8-14-1.9-12.3L-1.3-9.2Q-2.3-5-2.2 0H2Q2-5 1.1-9.2L1.3-11.8Q1.3-13.9.4-14.4V-15.3H-.5z" />
            <path d="M-.9-15Q-1.2-15.3-1.1-16.2Q-1-17.4.1-17.4Q1.1-17.4 1.1-16.4L1.5-15.8 1.1-15.6Q1.1-14.9.4-14.9z" />
            <path d="M.1-17.4Q-1.7-17.7-1.7-15.8Q-1.8-14.5-2.2-13.7L-.9-14Q-.4-15.5.1-17.4z" />
            <path d="M-.2-13.2L.7-10.9 2.3-12.3" fill="none" strokeWidth=".9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M2-13.5H3V-12.2H2z" />
          </g>
        </g>
        {windows.map(([x, y, w, h]) => (
          <path key={x} d={`M${x + w / 2} ${y}v${h}`} stroke="#5b5a3c" />
        ))}
      </g>
    </>
  );
}

type LifeProps = {
  id: string;
  kind: Kind;
  seed: number;
  season: Season;
  isFar: boolean;
  /** Somebody is home, and up. */
  isHome: boolean;
  smoke: string;
  lamps: Lamps;
  /** Where a style draws them elsewhere than the others. */
  chimneys?: Chimneys;
  crowns?: Crowns;
  /** This evening, the heron of the reeds flies away. */
  heron?: { tone: Plumage; to: Flight };
};
export const Life = ({ id, kind, seed, season, isFar, isHome, smoke, lamps, chimneys = CHIMNEYS, crowns = CROWNS, heron }: LifeProps) => {
  const falling = fallingFrom(kind, season, crowns);
  return (
    <>
      {chimneys[kind] && season !== "summer" && <Smoke at={chimneys[kind]} fill={smoke} />}
      {falling && <Shed crown={crowns[kind]!} seed={seed} colors={falling} count={isFar ? 4 : 18} />}
      {isHome && <Passer windows={windowsOf(kind, lamps)} id={id} />}
      {heron && (
        <g transform="translate(5 1)">
          <FlyingHeron {...heron} />
        </g>
      )}
    </>
  );
};
