import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { accomplishedGoals, constellationOf, lineageOf, type Scope } from "@/domain/galaxy";
import { dueStatusOf, isLeaf, progressOf, type GoalId, type IsoDate, type Sky as Goals } from "@/domain/goal";
import { girthsOf, skySize } from "@/domain/layout";
import { createCamera, type Camera } from "./camera";
import { chance, seedOf } from "./chance";
import { createElastic, type Elastic } from "./elastic";
import { Icon } from "./Icon";
import { titleZooms } from "./labels";
import { t } from "./language";
import { linkKey, useSkyMotion, VAST, type Feast } from "./motion";
import { Nova } from "./Nova";
import { Star, starElement } from "./Star";
import { accomplishedText } from "./wording";

type Props = {
  sky: Goals;
  scope: Scope;
  today: IsoDate;
  openId: GoalId | null;
  linkingFrom: GoalId | null;
  onSelect: (id: GoalId) => void;
};

// Positions are percentages of the logical sky: a larger window stretches them, not the stars.
export function Sky({ sky, scope: { shown, ghosts }, today, openId, linkingFrom, onSelect }: Props) {
  const girths = girthsOf(sky); // the same in every galaxy
  const size = skySize(shown.map((goal) => ({ ...goal, girth: girths.get(goal.id) })));
  const motion = useSkyMotion(sky);
  const scroll = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>(null);
  const elastic = useRef<Elastic>(null);
  useLayoutEffect(() => {
    const springs = (elastic.current = createElastic(scroll.current!.querySelector<HTMLElement>(".sky")!));
    const view = (camera.current = createCamera(scroll.current!, springs));
    return () => {
      view.dispose();
      springs.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    const star = openId === null ? null : starElement(openId);
    if (star) camera.current!.show(star);
    else camera.current!.leave();
  }, [openId]);
  useLayoutEffect(() => {
    elastic.current!.commit(new Map([...motion.turns].filter(([id]) => shown.some((goal) => goal.id === id && goal.done))));
  });
  const [over, setOver] = useState<Feast | null>(null);
  const { feast } = motion;
  const isFeasting = feast !== null && feast !== over;
  // It is a reward, not a wait: any gesture ends it.
  useEffect(() => {
    if (!isFeasting) return;
    const end = () => setOver(feast);
    const timer = setTimeout(end, feast.end);
    const listeners = new AbortController();
    for (const type of ["pointerdown", "keydown"]) {
      window.addEventListener(type, end, { capture: true, signal: listeners.signal });
    }
    return () => {
      clearTimeout(timer);
      listeners.abort();
    };
  }, [feast, isFeasting]);
  // It may be out of the galaxy on screen: nothing to dim the others for.
  const isSeen = isFeasting && shown.some(({ id }) => feast.reaches.has(id));
  const accomplished = accomplishedGoals(sky);
  // What the open goal serves and what serves it is in focus.
  // All of them are to choose a goal to link, or when the open one is out of the galaxy on screen.
  const isFocused = openId !== null && linkingFrom === null && shown.some(({ id }) => id === openId);
  const lineage = isFocused ? lineageOf(sky, openId) : null;
  const relatives = isFocused ? constellationOf(sky, openId) : null;
  const blurOf = (id: GoalId) => (!lineage || lineage.has(id) ? 0 : relatives!.has(id) ? 1 : 2);
  const zooms = titleZooms(shown, girths);
  const stars = shown.map((goal) => ({
    goal,
    progress: progressOf(sky, goal.id),
    isParent: !isLeaf(sky, goal.id),
    due: ghosts.has(goal.id) ? ("none" as const) : dueStatusOf(sky, goal.id, today),
    left: `${(goal.x / size.width) * 100}%`,
    top: `${(goal.y / size.height) * 100}%`,
    titleZoom: zooms.get(goal.id)!,
    girth: girths.get(goal.id)!,
  }));
  const byId = new Map(stars.map((star) => [star.goal.id, star]));

  return (
    <>
      <div className="sky-scroll" ref={scroll}>
        <div className="space" style={{ "--width": `${size.width}px`, "--height": `${size.height}px` } as CSSProperties}>
          <div
            className={["sky", linkingFrom !== null && "linking", isFocused && "focused", shown.length > VAST && "vast", feast && "feasted"].filter(Boolean).join(" ")}
            data-feast={isSeen ? feast.count : undefined}
            style={feast ? ({ "--start": `${feast.start}ms`, "--step": `${feast.step}ms`, "--chord": `${feast.chord}ms` } as CSSProperties) : undefined}
          >
            <svg className="links" aria-hidden="true">
              {/* From centre to centre: the stars are drawn over them. */}
              {stars.flatMap((child) =>
                child.goal.parentIds.map((parentId) => {
                  const parent = byId.get(parentId);
                  if (!parent) return null;
                  const key = linkKey(parentId, child.goal.id);
                  const turn = motion.turns.get(child.goal.id);
                  const state = child.goal.done ? "lit" : child.goal.failed ? "cut" : "out";
                  const upwards = { pathLength: 1, x1: child.left, y1: child.top, x2: parent.left, y2: parent.top };
                  const downwards = {
                    pathLength: 1, x1: parent.left, y1: parent.top, x2: child.left, y2: child.top, "data-down": "",
                  };
                  const [fromParent, fromChild] = [feast?.reaches.get(parentId), feast?.reaches.get(child.goal.id)];
                  const isChosen = fromParent !== undefined && fromChild !== undefined;
                  const onwards = isChosen && fromParent < fromChild ? downwards : upwards;
                  const classes = [
                    motion.fresh.has(key) && "fresh",
                    motion.born.has(key) && "born",
                    (parentId === openId || child.goal.id === openId) && "near",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <g
                      key={key}
                      className={[
                        (ghosts.has(parentId) || ghosts.has(child.goal.id)) && "far",
                        accomplished.has(child.goal.id) && "accomplished",
                        isChosen && "chosen",
                      ].filter(Boolean).join(" ")}
                      style={isChosen ? ({ "--at": `${Math.min(fromParent, fromChild)}ms` } as CSSProperties) : undefined}
                      data-parent={parentId}
                      data-child={child.goal.id}
                      data-blur={Math.max(blurOf(parentId), blurOf(child.goal.id)) || undefined}
                    >
                      {accomplished.has(child.goal.id) && <line className="aura" {...onwards} />}
                      {(motion.fresh.has(key) || motion.born.has(key)) && <line className={`trace ${classes}`} {...downwards} />}
                      {/* From the child to its parent, the way the light goes. */}
                      <line
                        className={`light ${state} ${turn ? "turned" : ""} ${classes}`}
                        style={{ "--turn": `${turn?.time ?? 0}ms` } as CSSProperties}
                        {...upwards}
                      />
                      {turn && child.goal.done && (
                        <g className="pulse" style={{ "--turn": `${turn.time}ms` } as CSSProperties}>
                          <line className="glow" {...upwards} />
                          <line className="heart" {...upwards} />
                        </g>
                      )}
                      {isSeen && isChosen && fromParent !== fromChild && (
                        <g className="wave">
                          <line className="glow" {...onwards} />
                          <line className="heart" {...onwards} />
                        </g>
                      )}
                    </g>
                  );
                }),
              )}
            </svg>
            {/* What moves along each link, in the same order. Not in the SVG above: only out of it does the GPU move them. */}
            <div className="flows" aria-hidden="true">
              {stars.flatMap(({ goal: { id, done, failed, parentIds }, left, top }) =>
                parentIds.filter((parentId) => byId.has(parentId)).map((parentId) => {
                  const turn = motion.turns.get(id);
                  const key = linkKey(parentId, id);
                  const reaches = [feast?.reaches.get(parentId), feast?.reaches.get(id)];
                  return (
                    <span
                      key={key}
                      className={["flow", (ghosts.has(parentId) || ghosts.has(id)) && "far", turn && "turned", !reaches.includes(undefined) && "chosen"].filter(Boolean).join(" ")}
                      style={{ left, top, "--seed": chance(seedOf(key)), "--turn": `${turn?.time ?? 0}ms` } as CSSProperties}
                      data-blur={Math.max(blurOf(parentId), blurOf(id)) || undefined}
                    >
                      <span
                        className={[
                          "dots",
                          done ? "lit" : failed ? "cut" : "out",
                          motion.fresh.has(key) && "fresh",
                          motion.born.has(key) && "born",
                          (parentId === openId || id === openId) && "near",
                        ].filter(Boolean).join(" ")}
                      />
                      {done ? (
                        <svg key="swell" className="swell" viewBox="-40 -3 80 6">
                          <path d="M-40 0C-14 0-12-2.4 0-2.4S14 0 40 0C14 0 12 2.4 0 2.4S-14 0-40 0Z" />
                        </svg>
                      ) : !failed && (
                        <svg key="messenger" className="messenger" viewBox="-40 -3 80 6">
                          <path d="M0-2.2A2.2 2.2 0 0 1 0 2.2L-40 0Z" fill="url(#comet)" />
                        </svg>
                      )}
                    </span>
                  );
                }),
              )}
            </div>
            {/* An SVG, whose overflow is painted but never scrolled to. */}
            <svg className="novas" aria-hidden="true">
              <radialGradient id="nova-flash">
                <stop offset="0.12" stopColor="#fff" />
                <stop offset="0.4" stopColor="#fff" stopOpacity="0.45" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
              {/* For the satellites of every star. */}
              <linearGradient id="wake" x1="1" x2="0">
                <stop stopColor="#fff0c8" />
                <stop offset="1" style={{ stopColor: "var(--gold)" }} stopOpacity="0" />
              </linearGradient>
              {/* For what runs along the links. */}
              <linearGradient id="comet" x1="1" x2="0">
                <stop offset="0.12" stopColor="#fff" />
                <stop offset="1" style={{ stopColor: "var(--beam)" }} stopOpacity="0" />
              </linearGradient>
              {/* For the stars that die. */}
              <radialGradient id="red-light">
                <stop stopColor="#d8452f" stopOpacity="0.7" />
                <stop offset="1" stopColor="#a3291c" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="red-giant">
                <stop stopColor="#e2775c" />
                <stop offset="0.45" stopColor="#b5321f" />
                <stop offset="1" stopColor="#6b1510" />
              </radialGradient>
              {[...motion.gone].map(([id, gone]) => <Nova key={id} id={id} gone={gone} />)}
            </svg>
            {stars.map(({ goal, ...star }) => (
              <Star
                key={goal.id}
                goal={goal}
                {...star}
                today={today}
                arrival={motion.arrivals.get(goal.id) ?? 0}
                turn={motion.turns.get(goal.id)}
                feed={motion.feeds.get(goal.id)}
                reach={feast?.reaches.get(goal.id)}
                isAccomplished={accomplished.has(goal.id)}
                isGhost={ghosts.has(goal.id)}
                isFresh={motion.fresh.has(goal.id)}
                isOpen={goal.id === openId}
                blur={blurOf(goal.id)}
                steps={lineage?.get(goal.id) ?? 0}
                isOrigin={goal.id === linkingFrom}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>
      </div>
      <p className="unseen" aria-live="polite">
        {feast && accomplishedText(feast.main)}
      </p>
      {shown.length > 0 && (
        <div className="zoom" role="group" aria-label="Zoom">
          <button type="button" aria-label={t("sky.zoomOut")} onClick={() => camera.current!.zoomBy(1 / 1.4)}>
            <Icon name="minus" />
          </button>
          <button type="button" aria-label={t("sky.zoomIn")} onClick={() => camera.current!.zoomBy(1.4)}>
            <Icon name="plus" />
          </button>
          <button type="button" onClick={() => camera.current!.showAll()}>
            <Icon name="fit" />
            {t("sky.showAll")}
          </button>
        </div>
      )}
    </>
  );
}
