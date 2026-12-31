// The light of a star, the same in the sky, in a list and in a sentence.
import type { CSSProperties } from "react";
import { chance } from "./chance";

/** The four rays of a star, as fine as needles, the ones on the sides hardly shorter. */
export const raysOf = (long: number, thin: number) =>
  `M0 ${-long}Q${thin} 0 0 ${long}Q${-thin} 0 0 ${-long}zM${-long * 0.95} 0Q0 ${thin} ${long * 0.95} 0Q0 ${-thin} ${-long * 0.95} 0z`;

type LookProps = { r: number; isMain: boolean };
/** A star to light: a pale ember in a little cold light, with a ring around a main one. Its lit sub-goals make it dawn, up to half of the light: the rest only comes with its own check. */
export const Unlit = ({ r, isMain, share, delay = 0 }: LookProps & { share: number; delay?: number }) => (
  <>
    <circle r={r * 3.2} fill="url(#tn-aura)" />
    {isMain && <circle r={r * 1.9} className="tn-crown" />}
    <g className="tn-dawn" opacity={share > 0 ? 0.3 + share * 0.35 : 0} style={{ transitionDelay: `${delay}ms` }}>
      <circle r={r * 3.6} fill="url(#tn-halo)" opacity=".6" />
      <path d={raysOf(r * 1.6, r * 0.4)} className="tn-rays" />
    </g>
    <circle r={r * 0.55} className="tn-cold" />
  </>
);

/** Warm, honey or cool, as real stars are. */
const TINTS = ["#fff6df", "#ffe9c0", "#f2f6ee"];
/** A lit star: a wide glow and long thin rays, twice as many for a main one. */
export const Lit = ({ r, isMain, seed }: LookProps & { seed: number }) => {
  const rays = raysOf(r * (2.4 + 0.4 * chance(seed + 1)), r * 0.46);
  return (
    <g style={{ "--tn-tint": TINTS[seed % TINTS.length] } as CSSProperties}>
      <circle r={r * (5 + 1.8 * chance(seed + 2))} fill="url(#tn-halo)" className="tn-halo" />
      {isMain && <path className="tn-rays" d={rays} transform="rotate(45) scale(.6)" />}
      <path className="tn-rays" d={rays} />
      <circle r={r * 0.6} className="tn-core" />
    </g>
  );
};

/** A failed star: gone back to dust, as a dandelion in seed. A ring of cold grains around a heart that is empty, then a few fainter ones that a breath has moved to one side. */
export const Fallen = ({ r, seed, grains = 11 }: { r: number; seed: number; grains?: number }) => (
  <>
    <circle r={r * 1.65} fill="url(#tn-aura)" opacity=".6" />
    {Array.from({ length: grains }, (_, i) => {
      const isOut = i > 5;
      const turn = 2 * Math.PI * (chance(seed) + (isOut ? i / 5 : i / 6) + 0.1 * (chance(seed + i) - 0.5));
      const far = r * (isOut ? 1.12 : 0.74) * (0.93 + 0.14 * chance(seed + i + 60));
      const breath = isOut ? r * 0.28 : 0;
      return (
        <circle
          key={i}
          className="tn-cold"
          cx={far * Math.cos(turn) + breath * Math.cos(seed)}
          cy={far * Math.sin(turn) + breath * Math.sin(seed)}
          r={r * (isOut ? 0.11 : 0.17) * (0.8 + 0.4 * chance(seed + i + 90))}
          opacity={isOut ? 0.6 : undefined}
        />
      );
    })}
  </>
);
