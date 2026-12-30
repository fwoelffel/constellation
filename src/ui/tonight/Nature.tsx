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
