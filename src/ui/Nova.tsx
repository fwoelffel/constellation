import type { CSSProperties } from "react";
import type { GoalId } from "@/domain/goal";
import { COLLAPSE_MS, type Gone } from "./motion";
import { SHARDS } from "./Star";

/** The star of a deleted goal falls in on itself, then explodes. The springs put it where the star was. */
export function Nova({ id, gone: { isDone, ties } }: { id: GoalId; gone: Gone }) {
  return (
    <g data-gone={id} className={isDone ? "nova lit" : "nova"} style={{ "--turn": `${COLLAPSE_MS}ms` } as CSSProperties}>
      {ties.map((tie) => (
        <line key={tie} className="tie" data-tie={tie} pathLength={1} />
      ))}
      <circle className="ember" r={8} />
      <circle className="flash" r={52} fill="url(#nova-flash)" />
      <circle className="front" r={110} />
      <circle className="front late" r={70} />
      {SHARDS.map(([angle, reach, late]) => (
        <g key={angle} transform={`rotate(${angle + 9})`}>
          <line className="shard" x2={11} style={{ "--reach": `${reach * 2}px`, "--late": `${late}ms` } as CSSProperties} />
        </g>
      ))}
    </g>
  );
}
