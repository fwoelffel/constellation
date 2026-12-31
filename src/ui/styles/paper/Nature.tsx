// The animals and the weather of the valley, on some evenings. They need no star, except the heron, who lives in the reeds of one.
import type { CSSProperties } from "react";
import { chance } from "@/ui/chance";
import type { Tone } from "./palette";

const vary = (values: Record<string, string | number>) => values as CSSProperties;
const n = (value: number) => value.toFixed(1);

/** Swallows over the lake, nearer to you than its banks: each on its own loop, as wide as `w` and as high as `h`. */
export const Swallows = ({ x, y, w, h, k, color }: { x: number; y: number; w: number; h: number; k: number; color: string }) =>
  Array.from({ length: 6 }, (_, i) => {
    const lasts = 15 + 8 * chance(i + 3);
    const own = vary({ "--tn-lasts": `${n(lasts)}s`, "--tn-since": `${n(-lasts * chance(i * 3 + 1))}s` });
    return (
      <g key={i} transform={`translate(${n(x + (chance(i * 7) - 0.5) * w * 0.5)} ${n(y + (chance(i * 5 + 2) - 0.5) * h)})`} style={own}>
        <g className="tn-across" style={vary({ "--tn-far": `${n(w * (0.5 + 0.4 * chance(i * 2 + 9)))}px` })}>
          <g className="tn-deep" style={vary({ "--tn-far": `${n(h * (0.6 + 0.4 * chance(i)))}px`, "--tn-lasts": `${n(lasts * 0.62)}s` })}>
            <g transform={`scale(${n(k)})`} fill={color} style={own}>
              <g className="tn-facing">
                <path d="M1.2 0Q.4.5-.7.3L-2.3.8-1.3 0-2.4-.4-.6-.4Q.5-.6 1.2 0z" />
                <path className="tn-flap" d="M.6-.2Q.4-1.5-1-2.4-.7-1.1-.5-.1zM.3-.2Q-.4-1.3-1.9-1.7-1.1-.8-.6-.1z" style={vary({ "--tn-step": ".24s", "--tn-turn": i })} />
              </g>
            </g>
          </g>
        </g>
      </g>
    );
  });

/** Nine geese in a V, who cross the view to the left above the far shore. `half`: from the middle of the view to its side. */
export const Geese = ({ x, y, half, k, color }: { x: number; y: number; half: number; k: number; color: string }) => (
  <g transform={`translate(${n(x)} ${n(y)})`} fill={color} stroke={color}>
    <g className="tn-flock" style={vary({ "--tn-from": `${n(half + 10)}px`, "--tn-to": `${n(-half - 80 * k)}px`, "--tn-up": `${n(-48 * k)}px` })}>
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${n(Math.abs(i) * 15 * k)} ${n(i * 4.4 * k)}) scale(${n(k)})`} strokeLinecap="round">
          <path d="M-2-.3L-4.6-.9" strokeWidth=".7" />
          <ellipse cx="-4.9" cy="-1" rx=".8" ry=".5" stroke="none" />
          <path d="M-2.4 0Q0-1.2 3.4-.1 0 1.4-2.4 0z" stroke="none" />
          <path className="tn-flap" d="M-1.4-.2Q-.2-4.6 1.7-7.4 2.2-3 1.4-.2z" stroke="none" style={vary({ "--tn-step": ".68s", "--tn-turn": Math.abs(i) })} />
        </g>
      ))}
    </g>
  </g>
);

/** A green light in the grass, which comes and goes: too low and too soft to be a star. */
export function Firefly({ i, x, y, k, glow }: { i: number; x: number; y: number; k: number; glow: string }) {
  const lasts = 7 + 6 * chance(i + 4);
  return (
    <g transform={`translate(${n(x)} ${n(y)}) scale(${k.toFixed(2)})`}>
      <g
        className="tn-firefly"
        style={vary({
          "--tn-far": `${n((chance(i * 3) - 0.5) * 36)}px`,
          "--tn-down": `${n((chance(i * 5) - 0.7) * 14)}px`,
          "--tn-lasts": `${n(lasts)}s`,
          "--tn-since": `${n(-lasts * chance(i * 7 + 1))}s`,
        })}
      >
        <circle r="7" fill={glow} />
        <circle r=".8" fill="#eeffbe" />
      </g>
    </g>
  );
}

/** A bank of mist that drifts over the water. */
export const Mist = ({ i, x, y, k, fill }: { i: number; x: number; y: number; k: number; fill: string }) => (
  <g transform={`translate(${n(x)} ${n(y)})`} style={vary({ "--tn-lasts": `${Math.round(110 + 90 * chance(i + 2))}s`, "--tn-since": `${-i * 23}s` })}>
    <ellipse className="tn-across" rx={n((190 + 90 * chance(i)) * k)} ry={n((15 + 8 * chance(i + 6)) * k)} fill={fill} style={vary({ "--tn-far": `${n((50 + 70 * chance(i + 8)) * k)}px` })} />
  </g>
);

const PLUMAGE = { wood: "#7a4f3a", pale: "#e4e2ee", shade: "#8a93b8" };
/** The heron of the reeds, 1.1 m high. */
export const Heron = ({ tone }: { tone: Tone }) => (
  <g transform="scale(.18)">
    <path d="M1 6V-18M6 6V-18" stroke={tone(PLUMAGE.wood)} strokeWidth="3" />
    <path
      d="M-16-18Q-6-31 8-30Q14-33 11-43Q8-53 15-57Q20-59 21-55L36-52 21-51Q15-51 17-43Q20-30 11-22Q2-15-16-18z"
      fill={tone(PLUMAGE.pale)}
    />
    <path d="M-16-18Q-6-27 8-24" fill="none" stroke={tone(PLUMAGE.shade)} strokeWidth="4" strokeLinecap="round" />
  </g>
);

/** Where it flies to, from where it stands. */
export type Flight = Readonly<{ x: number; y: number }>;
/** It stays a while, flies away over the lake, and is back later. */
export const FlyingHeron = ({ tone, to }: { tone: Tone; to: Flight }) => {
  const wing = "M9-2Q6-20-6-32-14-14-11 0z";
  const flap = vary({ "--tn-step": ".75s", "--tn-turn": 0 });
  return (
    <>
      <g className="tn-stands">
        <Heron tone={tone} />
      </g>
      <g className="tn-flies" style={vary({ "--tn-x": `${n(to.x)}px`, "--tn-y": `${n(to.y)}px` })}>
        <g transform={`scale(${to.x < 0 ? -0.18 : 0.18} .18)`}>
          <path d="M-12 1L-34 4" stroke={tone(PLUMAGE.wood)} strokeWidth="2" strokeLinecap="round" />
          <g transform="translate(6 0)">
            <path className="tn-flap" d={wing} fill={tone(PLUMAGE.shade)} style={flap} />
          </g>
          <ellipse rx="14" ry="4.2" fill={tone(PLUMAGE.pale)} />
          <path d="M11-1Q20 4 19-3 19-7 25-6" fill="none" stroke={tone(PLUMAGE.pale)} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M25-7.4L38-4.8 25-4.4z" fill={tone(PLUMAGE.pale)} />
          <path className="tn-flap" d={wing} fill={tone(PLUMAGE.pale)} stroke={tone(PLUMAGE.shade)} strokeWidth="1.5" style={flap} />
        </g>
      </g>
    </>
  );
};

/** A cat who looks at the lake with you, seen from behind, and turns its head once in a while. */
export const Cat = ({ ink, rim }: { ink: string; rim: string }) => (
  <>
    <g transform="translate(-5 -1)">
      <path className="tn-wag" d="M0 0C-8 3-4 13-9 18" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
    </g>
    <path d="M-7 0C-9-10-3-14 1-17L6-13C6-7 5-3 6 0z" fill={ink} />
    <path d="M-7.3-2C-9-10-3-14-1.6-17" fill="none" stroke={rim} strokeWidth=".8" strokeLinecap="round" />
    <path className="tn-look" d="M-2-18a5 4.3 0 1 0 10 0a5 4.3 0 1 0-10 0M-1.6-19L-1.4-25.5 2.6-22zM7.6-19L7.4-25.5 3.4-22z" fill={ink} />
  </>
);
