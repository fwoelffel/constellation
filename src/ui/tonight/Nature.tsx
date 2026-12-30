// The animals and the weather of the valley, on some evenings. They need no star.
import type { CSSProperties } from "react";
import { chance } from "../chance";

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
    <g className="tn-flock" style={vary({ "--tn-from": `${n(half + 40)}px`, "--tn-to": `${n(-half * 1.4 - 160 * k)}px` })}>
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

/** Green lights in the grass, which come and go: too low and too soft to be stars. */
export const Fireflies = ({ at, glow }: { at: readonly { x: number; y: number; k: number }[]; glow: string }) =>
  at.map(({ x, y, k }, i) => {
    const lasts = 7 + 6 * chance(i + 4);
    return (
      <g key={i} transform={`translate(${n(x)} ${n(y)}) scale(${k.toFixed(2)})`}>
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
  });

/** Banks of mist that drift over the water. */
export const Mist = ({ at, k, fill }: { at: readonly { x: number; y: number }[]; k: number; fill: string }) =>
  at.map(({ x, y }, i) => (
    <g key={i} transform={`translate(${n(x)} ${n(y)})`} style={vary({ "--tn-lasts": `${Math.round(110 + 90 * chance(i + 2))}s`, "--tn-since": `${-i * 23}s` })}>
      <ellipse className="tn-across" rx={n((190 + 90 * chance(i)) * k)} ry={n((15 + 8 * chance(i + 6)) * k)} fill={fill} style={vary({ "--tn-far": `${n((50 + 70 * chance(i + 8)) * k)}px` })} />
    </g>
  ));
