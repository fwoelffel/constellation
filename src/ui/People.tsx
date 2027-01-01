// The people of the valley, at its scale: ten units are a metre, and somebody is 17 tall.
import type { CSSProperties } from "react";
import type { Spot } from "./layout";

const vary = (values: Record<string, string | number>) => values as CSSProperties;
const n = (value: number) => value.toFixed(2);

type Limb = readonly [turn: number, bend: number]; // in radians from straight down, forwards
type FigureProps = {
  coat: string;
  trousers?: string;
  hat?: string;
  scarf?: string;
  hasSkirt?: boolean;
  lean?: number;
  /** None for who stands in the water up to the waist, or sits in a boat. */
  legs?: readonly [Limb, Limb];
  arms: readonly [Limb, Limb];
  /** Seated: how high the hips are. */
  seat?: number;
  /** How far the legs swing, in degrees, forwards then backwards; without it, they stay as they are. */
  swing?: readonly [number, number];
  /** How long a step takes, in seconds. */
  step?: number;
  hasSkates?: boolean;
  hasBareArms?: boolean;
  /** What the front arm does, by the class that moves it from the shoulder. */
  gesture?: string;
  hasCup?: boolean;
};
const [THIGH, SHIN, BACK, ARM] = [4.1, 4.2, 5.2, 2.9];
const TROUSERS = "#13212c";
const SKIN = "#e3c3a2";

/** Somebody seen from the side, who faces right, feet at 0. */
function Figure({ coat, trousers = TROUSERS, hat, scarf, hasSkirt, lean = 0, legs, arms, seat, swing, step = 1, hasSkates, hasBareArms, gesture, hasCup }: FigureProps) {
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
          <path d={`M0 0L${n(kx)} ${n(ky)} ${n(fx)} ${n(fy)}l.9 0`} fill="none" stroke={trousers} strokeWidth="1.6" />
          {hasSkates && <path d={`M${n(fx - 0.9)} ${n(fy + 1)}h3`} stroke="#dfe9ee" strokeWidth=".4" />}
        </g>
      </g>
    );
  };
  const arm = ([turn, bend]: Limb, i: number) => {
    const [ex, ey] = [Math.sin(turn) * ARM, Math.cos(turn) * ARM];
    const [x, y] = [ex + Math.sin(turn + bend) * ARM, ey + Math.cos(turn + bend) * ARM];
    return (
      <g key={`arm${i}`} transform={`translate(${n(nx)} ${n(ny + 0.8)})`}>
        <g className={i === 0 ? gesture : undefined}>
          <path d={`M0 0L${n(ex)} ${n(ey)} ${n(x)} ${n(y)}`} fill="none" stroke={hasBareArms ? SKIN : coat} strokeWidth="1.3" />
          {i === 0 && hasCup && <path d={`M${n(x + 0.5)} ${n(y - 1.2)}v1.5`} stroke="#f1e8d2" strokeWidth="1.1" strokeLinecap="butt" />}
          <circle cx={n(x)} cy={n(y)} r=".6" fill={SKIN} />
        </g>
      </g>
    );
  };
  const low = hip + (hasSkirt ? 3.4 : 0.9);
  const wide = hasSkirt ? 2.4 : 1.3;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {legs && leg(legs[1], 1)}
      {arm(arms[1], 1)}
      {legs && leg(legs[0], 0)}
      <path
        d={`M${n(nx - 1)} ${n(ny + 0.4)}L${n(nx + 1)} ${n(ny + 0.4)} ${wide} ${n(low)} ${-wide} ${n(low)}z`}
        fill={coat}
        stroke={coat}
        strokeWidth=".9"
      />
      <circle cx={n(hx)} cy={n(hy)} r="1.2" fill={SKIN} />
      <path d={`M${n(hx - 1.35)} ${n(hy + (hat ? -0.1 : 0.2))}a1.35 1.35 0 0 1 2.6-.5z`} fill={hat ?? "#1a1512"} stroke={hat ?? "#1a1512"} strokeWidth=".3" />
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
  const turn = Math.atan2(dy, Math.abs(dx));
  const tilt = (turn * 180) / Math.PI;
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
            {/* pulled by its curved front, at the end of the rope */}
            <g transform={`translate(12 ${n(12 * Math.tan(turn))}) rotate(${n(tilt)}) scale(-1 1)`}>
              <Sled />
            </g>
            <path
              d={`M2.4-7.7L${n(12 - 6.3 * Math.cos(turn) + 2.2 * Math.sin(turn))} ${n(12 * Math.tan(turn) - 6.3 * Math.sin(turn) - 2.2 * Math.cos(turn))}`}
              stroke="#141e26"
              strokeWidth=".4"
            />
            <g transform="scale(-1 1)">
              <Figure {...COAT} lean={0.22} legs={[[0.05, 0.15], [0, 0.1]]} swing={[24, 24]} step={0.9} arms={[[-0.7, 0.1], [0.4, 0.4]]} />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

/** A clear piece of ground. `k`: the scale there. */
export type Patch = Readonly<Spot & { k: number }>;

const SNOW = "#edf4f7";
/** A ball of snow on the ground at 0, in the shade on one side. */
const Ball = ({ r }: { r: number }) => (
  <>
    <circle cy={-r} r={r} fill={SNOW} />
    <path d={`M${n(r * 0.6)} ${n(-r * 1.8)}A${r} ${r} 0 0 1 ${n(-r * 0.6)} ${n(-r * 0.2)}A${n(r * 1.15)} ${n(r * 1.15)} 0 0 0 ${n(r * 0.6)} ${n(-r * 1.8)}z`} fill="#8fb0c4" />
  </>
);
const put = (at: number) => ({ className: "tn-put", style: vary({ "--tn-at": `${at}s` }) });
const FATHER = { coat: "#1c3247", hat: "#c9713c", scarf: "#c9713c" };
/** Rolled, piled up, then dressed, once: afterwards it stays there, and so do they. */
export const Snowman = ({ patch: { x, y, k } }: { patch: Patch }) => (
  <g transform={`translate(${n(x)} ${n(y)}) scale(${n(k)})`}>
    <path className="tn-track" d="M-38 0H0" stroke="#5f869f" strokeWidth="2.4" opacity=".35" />
    <ellipse cx="4" cy=".3" rx="17" ry="1.6" fill="#3c5f78" opacity=".2" />
    <g className="tn-roll">
      <g className="tn-grow">
        <Ball r={3.5} />
      </g>
      <g className="tn-walker">
        <g transform="translate(-8 0)">
          <Figure {...FATHER} lean={0.6} legs={[[0.1, 0.2], [0, 0.15]]} swing={[22, 26]} step={1} arms={[[0.7, 0.1], [0.55, 0.1]]} />
        </g>
      </g>
    </g>
    <g className="tn-there">
      <g transform="translate(-9.5 0)">
        <Figure {...FATHER} lean={0.04} legs={[[0.12, 0.08], [-0.08, 0.02]]} arms={[[0.25, 0.35], [-0.12, 0.25]]} />
      </g>
    </g>
    <g {...put(21)}>
      <g transform="translate(0 -5.9)">
        <Ball r={2.6} />
      </g>
    </g>
    <g {...put(26)}>
      <g transform="translate(0 -10.2)">
        <Ball r={1.9} />
      </g>
    </g>
    <g {...put(31)} strokeLinecap="round" fill="none">
      <path d="M-2.2-9.4L-5.4-11.4M2.2-9.4L5.4-12M4.4-11.4L5.6-10.8" stroke="#2a2320" strokeWidth=".45" />
      <path d="M-1.5-10.4H1.6M1.1-10.2L1.7-7.6" stroke="#a9442f" strokeWidth="1" />
      <path d="M-.6-12.6h.01M.8-12.6h.01M.1-8.6h.01M.1-7h.01" stroke="#13212c" strokeWidth=".7" />
      <path d="M.2-12L2.2-11.7" stroke="#dc7d38" strokeWidth=".7" />
      <path d="M-2.2-13.7H2.2M0-14V-16" stroke="#13212c" strokeWidth=".7" />
      <path d="M0-13.8V-16.2" stroke="#13212c" strokeWidth="2.6" strokeLinecap="butt" />
    </g>
    <g transform="translate(9.5 .8) scale(-.68 .68)">
      <g className="tn-hop">
        <Figure coat="#6d3340" hat="#e6d9bd" scarf="#e6d9bd" lean={-0.06} legs={[[0.14, 0.05], [-0.1, 0]]} arms={[[0.9, 0.7], [0.5, 0.6]]} gesture="tn-talk" />
      </g>
    </g>
  </g>
);

/** Two people on a blanket, by their lantern. */
export const Picnic = ({ patch: { x, y, k }, glow }: { patch: Patch; glow: string }) => (
  <g transform={`translate(${n(x)} ${n(y)}) scale(${n(k)})`}>
    <ellipse cx="4" cy="-.5" rx="34" ry="13" fill={glow} opacity=".7" />
    <path d="M-15-1.5L12-3.5 17 2.5-11 4.5z" fill="#e9d8c4" />
    <path d="M-9.6-1.9L-5.4 4.1M-4.2-2.3L.2 3.7M1.2-2.7L5.8 3.3M6.6-3.1L11.4 2.9M-13.7.5L13.7-1.5M-12.3 2.5L15.3.5" stroke="#be545e" strokeWidth=".9" opacity=".42" />
    <g transform="translate(-8 1)">
      <Figure coat="#29505a" seat={0.8} lean={-0.16} legs={[[1.42, 0.05], [2.3, 1.7]]} arms={[[0.9, 1.9], [-0.55, 0]]} gesture="tn-sip" hasCup />
    </g>
    <g transform="translate(9 .4) scale(-.96 .96)">
      <Figure coat="#b0566b" seat={0.8} lean={0.02} legs={[[2.25, 1.65], [1.4, 0.02]]} arms={[[0.8, 0.7], [-0.4, 0]]} gesture="tn-talk" />
    </g>
    <path d="M-1.6-1.6h4.4l-.5 2.8h-3.4z" fill="#a6763f" />
    <path d="M-1.2-1.6Q.6-5 2.4-1.6" fill="none" stroke="#a6763f" strokeWidth=".5" />
    <path d="M-1.9-1.5h5" stroke="#f1e8d2" strokeWidth=".6" />
    <path d="M3.6 1.4v-2.6h2.2v2.6zM3.9-1.2Q4.7-3.4 5.5-1.2" fill="#ffe2a0" stroke="#3a3324" strokeWidth=".5" />
    <path d="M-3 2.6h2.4M6.8 2.4h2.2" stroke="#fdf6e3" strokeWidth=".8" strokeLinecap="round" />
  </g>
);

/** Circles that spread on the water around somebody. */
const Rings = ({ wide = 10 }: { wide?: number }) =>
  [0, 1, 2].map((i) => (
    <ellipse key={i} className="tn-circle" rx={wide} ry={wide * 0.2} fill="none" stroke="#deeed6" strokeWidth=".6" style={vary({ "--tn-turn": i })} />
  ));
const HAIR = "#1a1512";

/** Two friends up to the waist, a child in a ring, and somebody who swims to and fro behind them. */
export const Bathers = ({ rink: { x, y, rx, ry, k } }: { rink: Rink }) => {
  const friends = (
    <>
      <Figure coat={SKIN} seat={0.4} lean={-0.06} arms={[[1.1, 0.5], [0.5, 0.4]]} gesture="tn-talk" />
      <g transform="translate(13 .6) scale(-.96 .96)">
        <Figure coat="#a9442f" hasBareArms seat={0.4} lean={0.08} arms={[[0.7, 0.9], [-0.4, 0.3]]} />
      </g>
    </>
  );
  return (
    <>
      <g transform={`translate(${n(x)} ${n(y - ry * 0.55)})`} style={vary({ "--tn-lasts": "64s" })}>
        <g className="tn-across" style={vary({ "--tn-far": `${n(rx * 0.75)}px` })}>
          <g transform={`scale(${n(k * 0.96)})`}>
            <Rings />
            <g className="tn-facing" strokeLinecap="round">
              <path d="M-3 .1L-10 .5M-12-.4L-15 .3" stroke="#deeed6" strokeWidth=".7" opacity=".5" />
              <path d="M-5-.3L-.6-.7" stroke={SKIN} strokeWidth="1.3" />
              <g transform="translate(-1.2 -.6)">
                <path className="tn-stroke" d="M0 0L3-.6 5.8 0" fill="none" stroke={SKIN} strokeWidth="1.2" strokeLinejoin="round" />
              </g>
              <circle cx=".9" cy="-1.3" r="1.25" fill={SKIN} />
              <path d="M-.4-1.3a1.35 1.35 0 0 1 2.5-.7z" fill={HAIR} stroke={HAIR} strokeWidth=".3" />
            </g>
          </g>
        </g>
      </g>
      <g transform={`translate(${n(x - rx * 0.1)} ${n(y + ry * 0.7)}) scale(${n(k)})`}>
        <g transform="translate(.4 .3)">
          <Rings />
        </g>
        <g transform="translate(13 .8)">
          <Rings />
        </g>
        <g transform="scale(1 -.5)" opacity=".18">
          {friends}
        </g>
        {friends}
        <path
          className="tn-splash"
          d="M5-2.4h.01M6.4-4.2h.01M7.8-3.2h.01M8.8-5h.01M6-1h.01M9-1.6h.01"
          stroke="#ebf5e6"
          strokeWidth=".9"
          strokeLinecap="round"
        />
        <g transform="translate(30 -1)">
          <Rings wide={12} />
          <g className="tn-bob">
            <g transform="scale(.68)">
              <Figure coat="#d9a84f" hasBareArms seat={-0.6} lean={-0.08} arms={[[1, 0.3], [-1, -0.3]]} />
            </g>
            <ellipse cy=".2" rx="4" ry="1.3" fill="none" stroke="#f1e8d2" strokeWidth="1.5" />
            <path d="M-3.9.3A4 1.3 0 0 0-1.8 1.4M1.8 1.4A4 1.3 0 0 0 3.9.3" fill="none" stroke="#a9442f" strokeWidth="1.5" />
          </g>
        </g>
      </g>
    </>
  );
};

/** Somebody who rows to and fro, their back to where they go, a lantern at the bow. */
export const Rower = ({ rink: { x, y, rx, k }, glow }: { rink: Rink; glow: string }) => (
  <g transform={`translate(${n(x)} ${n(y)})`} style={vary({ "--tn-lasts": "150s" })}>
    <g className="tn-across" style={vary({ "--tn-far": `${n(rx)}px` })}>
      <g transform={`scale(${n(k)})`}>
        <g className="tn-facing" strokeLinecap="round">
          <ellipse cx="18" cy="-1" rx="30" ry="14" fill={glow} opacity=".6" />
          <path d="M-24 .4h-8M-29 2h-9M-38 .2h-5" stroke="#deeed6" strokeWidth=".7" opacity=".45" />
          <path d="M18 3h2.6M17.6 5h3.4M18.4 7h1.6" stroke="#ffe2a0" strokeWidth=".9" opacity=".5" />
          <g transform="translate(0 -3) scale(-1 1)">
            <g className="tn-row">
              <Figure coat="#e6dcbc" seat={0} arms={[[1.25, 0.1], [1.15, 0.1]]} />
            </g>
          </g>
          <path d="M-20.5-5Q0-2 20.5-5.8Q18 0 9 1.3H-11Q-18.4.4-20.5-5z" fill="#0d2b28" />
          <path d="M-20.5-5Q0-2 20.5-5.8" fill="none" stroke="#a7b08d" strokeWidth=".9" />
          <g transform="translate(-5 -3.8)">
            <path className="tn-oar" d="M0-3V7.4M0 5V8.4" fill="none" stroke="#c9c39c" strokeWidth=".9" />
          </g>
          <path d="M18.6-5.6V-13.4H21" fill="none" stroke="#0d2b28" strokeWidth=".8" />
          <path d="M19.8-12.6h2.4v3.2h-2.4z" fill="#ffe2a0" stroke="#0d2b28" strokeWidth=".5" />
        </g>
      </g>
    </g>
  </g>
);

/** A straight way by the lake, `far` on each side of its middle, `tilt` degrees down to the right. */
export type Walk = Readonly<Spot & { far: number; tilt: number; k: number }>;

const FUR = "#8d5a2c";
/** A dog half a metre high, who looks right. */
const Dog = () => (
  <g strokeLinecap="round">
    {[-2.8, 2.6, -2.4, 3].map((x, i) => (
      <g key={x} transform={`translate(${x} -3.2)`}>
        <path
          className="tn-limb"
          d="M0 0V3.2"
          stroke={i < 2 ? "#4d2e14" : FUR}
          strokeWidth=".8"
          style={vary({ "--tn-fore": "-26deg", "--tn-back": "26deg", "--tn-step": ".5s", "--tn-turn": i % 2 })}
        />
      </g>
    ))}
    <path d="M-2.8-4.2H2.8" stroke={FUR} strokeWidth="2.6" />
    <path d="M3.2-5L4.2-6.1H5.5" fill="none" stroke={FUR} strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M3.8-6.7L3.3-5.2" stroke="#4d2e14" strokeWidth=".9" />
    <g transform="translate(-3.8 -4.8)">
      <path
        className="tn-limb"
        d="M0 0L-2.4-2"
        stroke={FUR}
        strokeWidth=".8"
        style={vary({ "--tn-fore": "-14deg", "--tn-back": "20deg", "--tn-step": ".6s", "--tn-turn": 0 })}
      />
    </g>
  </g>
);

const STROLL = { lean: 0.05, legs: [[0.05, 0.12], [0.02, 0.1]], swing: [20, 24] } as const;
/** Two grown-ups, a child and their dog, who goes further than them and has to come back. */
export const Walkers = ({ walk: { x, y, far, tilt, k }, glow }: { walk: Walk; glow: string }) => {
  const all = [
    {
      at: 0,
      goes: 1,
      size: 1,
      who: (
        <>
          <ellipse cx="5" cy="-4" rx="24" ry="12" fill={glow} opacity=".6" />
          <Figure {...STROLL} coat="#26383a" scarf="#b5502c" step={0.9} arms={[[0.75, 0.5], [-0.3, 0.2]]} />
          <path d="M4.8-8.8v1.2M3.9-7.6h1.8v2.6h-1.8z" fill="#ffe2a0" stroke="#2a2320" strokeWidth=".4" />
        </>
      ),
    },
    { at: -8, goes: 1, size: 0.96, who: <Figure {...STROLL} coat="#5a3a2c" hat="#3a2a20" scarf="#d29a45" step={0.86} arms={[[0.2, 0.3], [-0.25, 0.2]]} /> },
    { at: 11, goes: 0.96, size: 0.66, who: <Figure {...STROLL} coat="#c06a2c" hat="#e2b45e" step={0.62} arms={[[0.5, 0.4], [-0.5, 0.2]]} /> },
    { at: 4, goes: 1.16, size: 1, who: <Dog /> },
  ];
  return (
    <g transform={`translate(${n(x)} ${n(y)}) skewY(${n(tilt)})`} style={vary({ "--tn-lasts": `${Math.round((far * 4) / (7 * k))}s` })}>
      {all.map(({ at, goes, size, who }) => (
        <g key={at} className="tn-across" style={vary({ "--tn-far": `${n(far * goes)}px` })}>
          <g transform={`skewY(${n(-tilt)}) translate(${n(at * k)} 0) scale(${n(k * size)})`}>
            <g className="tn-facing">
              <ellipse rx="4" ry=".9" fill="#1b1f1a" opacity=".22" />
              {who}
            </g>
          </g>
        </g>
      ))}
    </g>
  );
};

const SWIMMER = { coat: "#a9442f", trousers: SKIN, hasBareArms: true };
/** Somebody who gets ready, runs along the jetty, jumps and swims away. `k`: the scale of the jetty, whose foot is there. */
export const Jumper = ({ jetty: { x, y, k } }: { jetty: Patch }) => (
  <g transform={`translate(${n(x)} ${n(y)}) scale(${n(k)})`}>
    <g className="tn-swims">
      <Rings />
      <circle cy="-1.1" r="1.25" fill={SKIN} />
      <path d="M-1.3-1.1a1.35 1.35 0 0 1 2.6-.2z" fill={HAIR} stroke={HAIR} strokeWidth=".3" />
    </g>
    <g transform="translate(-19 -34)">
      <path
        className="tn-plunge"
        d="M-6-3h.01M-4-6.4h.01M-2.2-4h.01M-.6-8h.01M1-5h.01M2.4-7.2h.01M4-3.6h.01M5.8-4.6h.01M-7.4-1h.01M7.2-1.4h.01"
        stroke="#ebf5e6"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </g>
    <g className="tn-ready">
      <g transform="translate(-18 -4) scale(-1 1)">
        <Figure {...SWIMMER} legs={[[0.12, 0.08], [-0.1, 0.02]]} arms={[[0.4, 0.3], [-0.2, 0.2]]} gesture="tn-talk" />
      </g>
    </g>
    <g className="tn-dash">
      <Figure {...SWIMMER} lean={0.2} legs={[[0.2, 0.5], [0.1, 0.4]]} swing={[34, 34]} step={0.32} arms={[[0.8, 1.2], [-0.7, 0.9]]} />
    </g>
    <g className="tn-leap">
      <g transform="scale(-1 1)">
        <Figure {...SWIMMER} lean={0.25} legs={[[1.5, 1.9], [1.3, 1.9]]} arms={[[2.4, 0.3], [2, 0.2]]} />
      </g>
    </g>
  </g>
);

const SEATED = { seat: 3.1, legs: [[1.85, 1.55], [1.75, 1.5]] } as const;
const Log = () => <path d="M-3-1.3H2.4" stroke="#3a281b" strokeWidth="2.6" strokeLinecap="round" />;
/** Three people around a fire, one of whom toasts something at the end of a stick. */
export const Campfire = ({ patch: { x, y, k }, glow }: { patch: Patch; glow: string }) => (
  <g transform={`translate(${n(x)} ${n(y)}) scale(${n(k)})`}>
    <ellipse className="tn-flicker" cy="-3" rx="62" ry="27" fill={glow} />
    <g transform="translate(-15 .6)">
      <Log />
      <Figure {...SEATED} coat="#2c4f49" lean={0.12} arms={[[1.15, 0.1], [0.7, 0.9]]} />
      <path d="M5.6-5.2L11.6-6.6" stroke="#5a4130" strokeWidth=".45" strokeLinecap="round" />
      <circle cx="11.8" cy="-6.5" r=".8" fill="#fff2dc" />
    </g>
    <g transform="translate(15 0) scale(-1 1)">
      <Log />
      <Figure {...SEATED} coat="#8c4a3a" lean={0.04} arms={[[0.8, 1.1], [0.5, 1.3]]} gesture="tn-talk" />
    </g>
    <g transform="translate(24 2) scale(-.68 .68)">
      <Log />
      <Figure {...SEATED} coat="#d9b45e" lean={-0.05} arms={[[1, 0.6], [0.5, 1]]} />
    </g>
    <path d="M-4.6.9L4-1.1M4.6.9L-4-1.1" stroke="#2b1c12" strokeWidth="1.5" strokeLinecap="round" />
    {(
      [
        ["M-3.2-.4Q-3-4.6.6-8.6 3-4.4 3.2-.4z", "#ee8a3c", 1.3],
        ["M-2.1-.4Q-1.9-3.4-.2-6 1.9-3 2.1-.4z", "#ffc060", 0.9],
        ["M-1.2-.4Q-1-2.2.2-3.7 1.1-1.8 1.2-.4z", "#fff0bf", 0.7],
      ] as const
    ).map(([d, color, step], i) => (
      <path key={d} className="tn-flame" d={d} fill={color} style={vary({ "--tn-step": `${step}s`, "--tn-turn": i })} />
    ))}
    {Array.from({ length: 6 }, (_, i) => (
      <circle key={i} className="tn-spark" cy="-7" r=".4" fill="#ffbe64" style={vary({ "--tn-turn": i, "--tn-far": `${((i * 5) % 7) - 3}px` })} />
    ))}
  </g>
);

/** A child who flies a kite a metre high, and somebody with them. `side`: 1 when it flies to the right. */
export const Kite = ({ patch: { x, y, k }, side }: { patch: Patch; side: number }) => (
  <g transform={`translate(${n(x)} ${n(y)}) scale(${n(k * side)} ${n(k)})`}>
    <ellipse cx="-4" cy=".2" rx="10" ry="1.2" fill="#02100f" opacity=".22" />
    <g transform="translate(-9 -.4)">
      <Figure coat="#29505a" scarf="#d9c9a0" lean={-0.06} legs={[[0.12, 0.08], [-0.1, 0.02]]} arms={[[0.3, 0.5], [-0.2, 0.3]]} />
    </g>
    <g transform="translate(3.3 -9.6)">
      <g className="tn-kite">
        <path d="M0 0Q46-26 92-88" fill="none" stroke="#f0f0dc" strokeWidth=".35" opacity=".5" />
        <g transform="translate(92 -88) rotate(32)">
          <g className="tn-dip">
            <g transform="translate(0 5.6)">
              <g className="tn-tail" fill="none" strokeLinecap="round">
                <path d="M0 0Q2 3 0 6T0 12.5" stroke="#f4dc7e" strokeWidth=".5" />
                <path d="M-.2 3.4l2.2 1M-1.8 7.4l2.2 1M-.8 11.2l2.2 1" stroke="#f0b9c8" strokeWidth=".9" />
              </g>
            </g>
            <path d="M0-5.2L3.7-.9 0 5.6z" fill="#cf6076" />
            <path d="M0-5.2L-3.7-.9 0 5.6z" fill="#ee9fae" />
            <path d="M0-5.2V5.6M-3.7-.9H3.7" stroke="#7c3345" strokeWidth=".35" />
          </g>
        </g>
      </g>
    </g>
    <g transform="scale(.68)">
      <Figure coat="#e7c65f" lean={-0.12} legs={[[0.2, 0.1], [-0.22, 0.05]]} arms={[[1.9, 0.1], [1.7, 0.2]]} />
    </g>
  </g>
);
