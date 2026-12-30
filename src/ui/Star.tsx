import { useState, type CSSProperties } from "react";
import type { DueStatus, Goal, GoalId, IsoDate, Progress } from "@/domain/goal";
import { t } from "./language";
import type { Feed, Turn } from "./motion";
import { Orbits, Satellites } from "./Satellites";
import { dueBadge, starName } from "./wording";

export const starElement = (id: GoalId) => document.querySelector<HTMLElement>(`[data-goal="${CSS.escape(id)}"]`);

// Four long rays and four short ones.
const SPARKLE =
  "M0-13C.8-4.5 1.6-3 3.6-3.6 3-1.6 4.5-.8 13 0 4.5.8 3 1.6 3.6 3.6 1.6 3 .8 4.5 0 13-.8 4.5-1.6 3-3.6 3.6-3 1.6-4.5.8-13 0-4.5-.8-3-1.6-3.6-3.6-1.6-3-.8-4.5 0-13Z";

// What a star throws when it lights up: angle, reach in px, delay in ms. Uneven, or it looks like a cog.
export const SHARDS = [
  [-81, 62, 0], [-47, 40, 50], [-19, 68, 10], [22, 44, 70], [51, 58, 0], [96, 38, 40],
  [127, 64, 20], [158, 42, 60], [193, 70, 0], [229, 48, 30], [252, 36, 80],
] as const;

type Props = {
  goal: Goal;
  progress: Progress;
  isParent: boolean;
  due: DueStatus;
  today: IsoDate;
  left: string;
  top: string;
  titleZoom: number; // the zoom from which there is room for the title
  girth: number;
  arrival: number; // ms before the last change of a sub-goal gets here
  turn: Turn | undefined;
  feed: Feed | undefined;
  reach: number | undefined; // when the light of a feast gets here, ms after the change
  isAccomplished: boolean; // nothing left to do in its whole constellation
  isFresh: boolean;
  isGhost: boolean; // out of the galaxy on screen
  isOpen: boolean;
  blur: number; // 0 to 2: how far it is from the goal in focus
  steps: number; // links between it and that goal
  isOrigin: boolean;
  onSelect: (id: GoalId) => void;
};

export function Star({ goal, progress, isParent, due, today, left, top, titleZoom, girth, arrival, turn, feed, reach, isAccomplished, isFresh, isGhost, isOpen, blur, steps, isOrigin, onSelect }: Props) {
  const ratio = isParent ? progress.done / progress.total : 0;
  // Dimmer than a done star, even with all its satellites lit: only its own check lights a star.
  const light = goal.done ? 1 : goal.failed ? 0 : ratio * 0.5;
  const isSynced = isParent && goal.synced;
  const [firstTurn] = useState(turn); // back on screen, it does not die again
  const isDying = goal.failed && turn && turn !== firstTurn;
  const [isBorn, setBorn] = useState(false); // what comes later, such as a badge, must not wait for the dust
  const classes = [
    "star",
    goal.parentIds.length === 0 && "main",
    isParent && "parent",
    goal.done && "achieved",
    goal.done && turn && "ignite",
    goal.failed && "failed",
    isDying && "dying",
    isAccomplished && "accomplished",
    reach !== undefined && "chosen",
    isFresh && !isBorn && "fresh",
    isGhost && "ghost",
    isOpen && "open",
    isOrigin && "origin",
  ];

  return (
    <button
      type="button"
      className={classes.filter(Boolean).join(" ")}
      style={{ left, top, "--from": titleZoom, "--girth": girth, "--light": light, "--arrival": `${arrival}ms`, "--turn": `${turn?.time ?? 0}ms`, "--reach": `${reach ?? 0}ms`, "--steps": Math.min(steps, 4) } as CSSProperties}
      data-goal={goal.id}
      data-blur={blur || undefined}
      aria-expanded={isOpen}
      aria-label={starName(goal, progress, isParent, due, today) + (isGhost ? t("star.outside") : "")}
      onClick={() => onSelect(goal.id)}
      onAnimationEnd={(event) => event.animationName === "kindle" && setBorn(true)}
    >
      <span className="glyph">
        <span className="halo" />
        {feed && <span key={feed.count} className="burst" style={{ "--turn": `${feed.time}ms` } as CSSProperties} />}
        <svg viewBox="-18 -18 36 36" aria-hidden="true">
          {isParent && <Orbits id={goal.id} progress={progress} side="far" />}
          {isSynced ? (
            <rect className="core" x={-6} y={-6} width={12} height={12} rx={1.5} transform="rotate(45)" />
          ) : (
            <circle className="core" r={isParent ? 7 : 5.5} />
          )}
          <g className="spark">
            <path className="sparkle" d={SPARKLE} transform={isParent ? undefined : "scale(.92)"} />
          </g>
          {goal.failed && (
            <g className="death">
              {isDying && (
                <>
                  <circle className="breath" r={24} fill="url(#red-light)" />
                  <circle className="giant" r={isParent ? 7 : 5.5} fill="url(#red-giant)" />
                  <circle className="envelope" r={isParent ? 7 : 5.5} />
                </>
              )}
              <circle className="relic" r={isParent ? 3.8 : 3.3} />
            </g>
          )}
          {isParent && <Orbits id={goal.id} progress={progress} side="near" />}
          {goal.done && turn && (
            <g className="explosion">
              <circle className="shock" r={15} />
              {SHARDS.map(([angle, reach, late]) => (
                <g key={angle} transform={`rotate(${angle})`}>
                  <line className="shard" x2={7} style={{ "--reach": `${reach}px`, "--late": `${late}ms` } as CSSProperties} />
                </g>
              ))}
            </g>
          )}
        </svg>
        {isParent && <Satellites id={goal.id} progress={progress} />}
      </span>
      {due !== "none" && <span className={`badge ${due}`}>{dueBadge(goal.due!, today)}</span>}
      <span className="title">{goal.title}</span>
    </button>
  );
}
