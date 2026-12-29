import type { CSSProperties } from "react";
import type { GoalId, Progress } from "@/domain/goal";
import { chance, seedOf } from "./chance";

const ORBITS_SHOWN = 12; // more of them would only be a blot

/**
 * An orbit is a circle seen almost from its edge: an ellipse, in front of the star on one half and behind it on the other.
 * Each satellite has its own size, flatness, direction, pace and start, or together they would look like a wheel.
 */
function orbitOf(id: GoalId, index: number) {
  const seed = seedOf(id) + index * 101;
  return {
    tilt: (seedOf(id) + index * 137.5) % 360, // the golden angle: spread out, however many there are
    far: 14.5 + 4.5 * chance(seed + 1), // px
    flat: 0.2 + 0.14 * chance(seed + 2),
    way: chance(seed + 3) < 0.5 ? -1 : 1,
    year: 17 + 17 * chance(seed + 4), // seconds
    lead: chance(seed + 5), // share of the way already done
  };
}

const orbitsOf = (id: GoalId, total: number) => Array.from({ length: total }, (_, index) => orbitOf(id, index));

type Props = { id: GoalId; progress: Progress };

/** The far halves of the orbits, or their near ones. */
export const Orbits = ({ id, progress: { total }, side }: Props & { side: "far" | "near" }) => (
  <g className={`orbits ${side}`}>
    {total <= ORBITS_SHOWN &&
      orbitsOf(id, total).map(({ tilt, far, flat, way }, index) => (
        <path
          key={index}
          d={`M${-far} 0A${far} ${far * flat} 0 0 ${side === "far" ? 1 : 0} ${far} 0`}
          transform={`rotate(${tilt}) scale(1 ${way})`}
        />
      ))}
  </g>
);

/**
 * Thick at the satellite, on the right, then soon thin: seen from its edge, in front of the star, a trail thin from the
 * start would be a hair, and at the ends of the orbit, seen flat, one that stays thick would be a blade.
 */
function wake(far: number, total: number) {
  const length = total > ORBITS_SHOWN ? 0.9 : 2; // radians
  const steps = Array.from({ length: 15 }, (_, step) => step / 14);
  const edge = (side: 1 | -1) =>
    steps.map((step) => {
      const reach = far + side * (1.2 * (1 - step) ** 5 + 2 * (1 - step));
      return `${(reach * Math.cos(length * step)).toFixed(2)} ${(-reach * Math.sin(length * step)).toFixed(2)}`;
    });
  return `M${[...edge(1), ...edge(-1).reverse()].join("L")}Z`;
}

/**
 * One satellite for each sub-goal, lit when it is done, with the trail it leaves. The last ones are those that failed. The 3D is in the keyframes, in
 * transforms and opacities only: the graphics card moves them on its own.
 */
export const Satellites = ({ id, progress: { done, failed, total } }: Props) => (
  <span className="satellites" style={{ "--size": Math.min(1, 14 / total) } as CSSProperties}>
    {orbitsOf(id, total).map(({ tilt, far, flat, way, year, lead }, index) => (
      <span
        key={index}
        className={index < done ? "satellite lit" : index >= total - failed ? "satellite failed" : "satellite"}
        style={{ "--tilt": `${tilt}deg`, "--far": `${far}px`, "--flat": flat * way, "--year": `${year}s`, "--lead": lead } as CSSProperties}
      >
        <svg className="trail" viewBox="-18 -18 36 36" aria-hidden="true">
          <path className="wake" d={wake(far, total)} fill="url(#wake)" />
        </svg>
        <svg className="body" viewBox="-18 -18 36 36" aria-hidden="true">
          <circle className="dark" r={2} />
          <circle className="bright" r={2.4} />
        </svg>
      </span>
    ))}
  </span>
);
