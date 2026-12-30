// The people of the valley, at its scale: ten units are a metre, and somebody is 17 tall.
import type { CSSProperties } from "react";
import type { Spot } from "./layout";

const vary = (values: Record<string, string | number>) => values as CSSProperties;
const n = (value: number) => value.toFixed(2);

type Limb = readonly [turn: number, bend: number]; // in radians from straight down, forwards
type FigureProps = {
  coat: string;
  hat?: string;
  scarf?: string;
  hasSkirt?: boolean;
  lean?: number;
  legs: readonly [Limb, Limb];
  arms: readonly [Limb, Limb];
  /** Seated: how high the hips are. */
  seat?: number;
  /** How far the legs swing, in degrees, forwards then backwards; without it, they stay as they are. */
  swing?: readonly [number, number];
  /** How long a step takes, in seconds. */
  step?: number;
  hasSkates?: boolean;
};
const [THIGH, SHIN, BACK, ARM] = [4.1, 4.2, 5.2, 2.9];
const TROUSERS = "#13212c";
const SKIN = "#e3c3a2";

/** Somebody seen from the side, who faces right, feet at 0. */
function Figure({ coat, hat, scarf, hasSkirt, lean = 0, legs, arms, seat, swing, step = 1, hasSkates }: FigureProps) {
  const hip = -(seat ?? THIGH + SHIN - 0.3);
  const [nx, ny] = [Math.sin(lean) * BACK, hip - Math.cos(lean) * BACK];
  const [hx, hy] = [nx + Math.sin(lean) * 1.8 + 0.2, ny - 1.9];
  const leg = ([turn, bend]: Limb, i: number) => {
    const [kx, ky] = [Math.sin(turn) * THIGH, Math.cos(turn) * THIGH];
    const [fx, fy] = [kx + Math.sin(turn - bend) * SHIN, ky + Math.cos(turn - bend) * SHIN];
    return (
      <g key={`leg${i}`} transform={`translate(0 ${n(hip)})`}>
        <g
          className={swing && "tn-limb"}
          style={swing && vary({ "--tn-fore": `${-swing[0]}deg`, "--tn-back": `${swing[1]}deg`, "--tn-step": `${step}s`, "--tn-turn": i })}
        >
          <path d={`M0 0L${n(kx)} ${n(ky)} ${n(fx)} ${n(fy)}l.9 0`} fill="none" stroke={TROUSERS} strokeWidth="1.6" />
          {hasSkates && <path d={`M${n(fx - 0.9)} ${n(fy + 1)}h3`} stroke="#dfe9ee" strokeWidth=".4" />}
        </g>
      </g>
    );
  };
  const arm = ([turn, bend]: Limb, i: number) => {
    const [ex, ey] = [nx + Math.sin(turn) * ARM, ny + 0.8 + Math.cos(turn) * ARM];
    const [x, y] = [ex + Math.sin(turn + bend) * ARM, ey + Math.cos(turn + bend) * ARM];
    return (
      <g key={`arm${i}`}>
        <path d={`M${n(nx)} ${n(ny + 0.8)}L${n(ex)} ${n(ey)} ${n(x)} ${n(y)}`} fill="none" stroke={coat} strokeWidth="1.3" />
        <circle cx={n(x)} cy={n(y)} r=".6" fill={SKIN} />
      </g>
    );
  };
  const low = hip + (hasSkirt ? 3.4 : 0.9);
  const wide = hasSkirt ? 2.4 : 1.3;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {leg(legs[1], 1)}
      {arm(arms[1], 1)}
      {leg(legs[0], 0)}
      <path
        d={`M${n(nx - 1)} ${n(ny + 0.4)}L${n(nx + 1)} ${n(ny + 0.4)} ${wide} ${n(low)} ${-wide} ${n(low)}z`}
        fill={coat}
        stroke={coat}
        strokeWidth=".9"
      />
      <circle cx={n(hx)} cy={n(hy)} r="1.2" fill={SKIN} />
      <path d={`M${n(hx - 1.35)} ${n(hy + (hat ? -0.1 : 0.7))}a1.35 1.35 0 0 1 2.6-.5z`} fill={hat ?? "#1a1512"} stroke={hat ?? "#1a1512"} strokeWidth=".3" />
      {hat && <circle cx={n(hx - 0.2)} cy={n(hy - 1.6)} r=".5" fill={hat} />}
      {scarf && (
        <path
          d={`M${n(nx + 0.8)} ${n(ny - 0.2)}H${n(nx - 0.7)}q-1.4.2-2.8 1.3`}
          fill="none"
          stroke={scarf}
          strokeWidth=".9"
        />
      )}
      {arm(arms[0], 0)}
    </g>
  );
}

/** Where they skate, on the ice between the far shore and the bank. `k`: the scale there. */
export type Rink = Readonly<{ x: number; y: number; rx: number; ry: number; k: number }>;

const GLIDE = { lean: 0.26, legs: [[0.24, 0.42], [0.1, 0.12]], swing: [10, 38], step: 1.5, hasSkates: true } as const;
const behind = [[-0.75, 0.9], [-0.7, 0.85]] as const; // the hands behind the back

/** Each goes round at its own pace: across by one element, near and far by another, and turned the way it goes by a third. */
export const Skaters = ({ rink: { x, y, rx, ry, k } }: { rink: Rink }) => {
  const groups = [
    { wide: 1, deep: 1, at: 0, lasts: 27, size: 1, who: <Figure {...GLIDE} coat="#1c3247" hat="#c9713c" scarf="#c9713c" arms={behind} /> },
    {
      wide: 0.5,
      deep: 0.55,
      at: 0.28,
      lasts: 24,
      size: 0.97,
      who: (
        <>
          <g transform="translate(6.5 0) scale(1.05)">
            <Figure {...GLIDE} coat="#22394a" scarf="#a9442f" arms={[[-0.7, 0.5], [-1.1, 0.2]]} />
          </g>
          <Figure {...GLIDE} coat="#6d3340" hat="#e6d9bd" scarf="#e6d9bd" hasSkirt arms={[[-0.6, 0.4], [1.1, 0.2]]} />
        </>
      ),
    },
    {
      wide: 0.42,
      deep: 0.5,
      at: -0.5,
      lasts: 22,
      size: 0.66, // a child, who falls once in a while
      who: (
        <>
          <g className="tn-upright">
            <Figure {...GLIDE} coat="#2d5a58" hat="#d9a84f" scarf="#d9a84f" lean={0.1} swing={[8, 16]} arms={[[1.35, 0.15], [-1.3, -0.15]]} />
          </g>
          <g className="tn-fallen">
            <Figure coat="#2d5a58" hat="#d9a84f" scarf="#d9a84f" lean={-0.35} seat={1.2} hasSkates legs={[[1.45, 0.1], [1.2, -0.2]]} arms={[[-0.6, 0], [-0.4, 0]]} />
          </g>
        </>
      ),
    },
  ];
  return groups.map(({ wide, deep, at, lasts, size, who }) => (
    <g key={lasts} transform={`translate(${n(x + at * rx)} ${n(y)})`} style={vary({ "--tn-lasts": `${lasts}s` })}>
      <g className="tn-across" style={vary({ "--tn-far": `${n(rx * wide)}px` })}>
        <g className="tn-deep" style={vary({ "--tn-far": `${n(ry * deep)}px` })}>
          <g transform={`scale(${n(k * size)})`}>
            <g className="tn-facing">
              <g transform="scale(1 -.5)" opacity=".16">
                {who}
              </g>
              {who}
            </g>
          </g>
        </g>
      </g>
    </g>
  ));
};

/** A slope to sledge down, from the top to the bottom. `k`: the scale there. */
export type Run = Readonly<{ from: Spot; to: Spot; k: number }>;

const COAT = { coat: "#a9442f", hat: "#e6d9bd", scarf: "#e6d9bd" };
/** A sledge 1.1 m long, whose runners are on the snow at 0. */
const Sled = () => (
  <g fill="none" strokeLinecap="round">
    <path d="M-5.5-.2H4.5Q6-.4 6.3-2.2M-3.5-.2V-2.2M3-.2V-2.2" stroke="#2b2019" strokeWidth=".6" />
    <path d="M-5-2.5H5" stroke="#b0713f" strokeWidth="1" />
  </g>
);
export function Sledge({ run: { from, to, k } }: { run: Run }) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const side = Math.sign(dx);
  const tilt = (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI;
  return (
    <g transform={`translate(${n(from.x)} ${n(from.y)})`}>
      <path d={`M0 0L${n(dx)} ${n(dy)}`} stroke="#3c5f78" strokeWidth={n(1.6 * k)} strokeLinecap="round" opacity=".3" />
      <g className="tn-slope" style={vary({ "--tn-x": `${n(dx)}px`, "--tn-y": `${n(dy)}px` })}>
        <g transform={`scale(${n(k * side)} ${n(k)})`}>
          <g className="tn-rider" transform={`rotate(${n(tilt)})`}>
            <Sled />
            <g transform="translate(-2 -2.8)">
              <Figure {...COAT} seat={0.8} lean={-0.2} legs={[[1.45, 0.25], [1.3, 0.1]]} arms={[[0.9, 0.3], [0.7, 0.3]]} />
            </g>
          </g>
          <g className="tn-climber">
            <g transform={`translate(12 ${n(12 * Math.tan((tilt * Math.PI) / 180))}) rotate(${n(tilt)})`}>
              <Sled />
            </g>
            <path d={`M4.5-8L6.5 ${n(-1.5 + 6 * Math.tan((tilt * Math.PI) / 180))}`} stroke="#141e26" strokeWidth=".4" />
            <g transform="scale(-1 1)">
              <Figure {...COAT} lean={0.22} legs={[[0.05, 0.15], [0, 0.1]]} swing={[24, 24]} step={0.9} arms={[[-0.7, 0.1], [0.4, 0.4]]} />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}
