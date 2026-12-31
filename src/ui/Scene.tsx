// The stars: drawn behind the land, so that a late one sinks into it, and named in front of it.
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { dueStatusOf, isLeaf, progressOf, type Goal, type GoalId, type IsoDate, type Sky } from "@/domain/goal";
import { chance, seedOf } from "./chance";
import { starName } from "./wording";
import {
  hasRoom,
  heightOf,
  isPhone,
  outOfView,
  placeNames,
  type Label,
  type Named,
  type Plan,
  type Spot,
} from "./layout";
import { quote, t } from "./language";
import { Fallen, Lit, raysOf, Unlit } from "./Light";
import { BEND, countFor, DRAWINGS, grainsOf, paintAhead, pieceFor, type Hue } from "./milk";
import type { Light, Look, Reveal } from "./season";
import type { Loaded, Style } from "./styles";
import { drawTrails, facing, held, paceOf, recounted, seenAt, towards, turnOf, type Grip, type Moment, type Perch, type Wheel } from "./turn";
import { dayAfter, sayDay, sayNumber, statusLine } from "./words";

/** What a check sets off: when each star lights up, and the light that runs along the links, in ms from the check. */
export type Wave = Readonly<{
  key: number;
  delays: ReadonlyMap<GoalId, number>;
  runs: readonly { from: GoalId; to: GoalId; delay: number }[];
}>;
/** How long the light takes from one star to the next, in ms. */
export const RUN = 900;
export const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** By goal, or by the key of its double. */
type Spots = ReadonlyMap<string, Perch>;
const spotsOf = (plan: Plan, sky: Sky, day: number, today: IsoDate): Spots => {
  const hillOf = (stop: number) => (plan.whole ? 0 : plan.stops[stop]!.hill);
  return new Map([
    ...sky.map(
      (goal) =>
        [
          goal.id,
          { x: plan.xs.get(goal.id)!, y: heightOf(plan, goal, day, today), hill: hillOf(plan.stopOf.get(goal.id)!) },
        ] as const,
    ),
    ...plan.guests.map(
      ({ key, goal, x, stop }) =>
        [key, { x, y: heightOf(plan, goal, day, today) + (goal.due ? 0 : 26), hill: hillOf(stop) }] as const,
    ),
  ]);
};
/** On the way from where stars were to where they go. */
const between = (from: Spots, to: Spots, n: number): Spots =>
  new Map(
    [...to].map(([key, goal]) => {
      const a = from.get(key) ?? goal;
      return [key, n === 1 ? goal : { ...goal, x: a.x + (goal.x - a.x) * n, y: a.y + (goal.y - a.y) * n }];
    }),
  );

const AWAY = { x: -9999, y: 0 };
const placed = new WeakMap<Element, string>();
/** Notes where an element goes, and says if it was elsewhere: Firefox paints again all that is written, even the same. */
const isMoved = (el: Element, where: string) => placed.get(el) !== where && Boolean(placed.set(el, where));

/** Puts stars, names and links in their place. By hand: drawing the scene again for each frame would make the passing nights stutter. */
function place(scene: HTMLElement, plan: Plan, spots: Spots, wheel: Wheel, milk: Style["milk"]) {
  for (const el of scene.querySelectorAll<HTMLElement>("[data-at]")) {
    const spot = spots.get(el.dataset["at"]!)!;
    const turn = turnOf(wheel, spot.hill);
    const { x, y } = seenAt(plan, wheel, spot, spot.hill) ?? AWAY;
    const where = `translate(${x}px, ${y}px)`;
    // Names are not light: they are gone as the sky begins to turn, and back once it rests.
    const isTurned = Math.abs(turn) >= 0.04;
    if (!isMoved(el, `${where} ${isTurned}`)) continue;
    el.style.transform = where;
    el.toggleAttribute("data-turned", isTurned);
  }
  for (const el of scene.querySelectorAll<SVGGElement>("[data-from]")) {
    const [from, to] = [spots.get(el.dataset["from"]!)!, spots.get(el.dataset["to"]!)!];
    // A shared star and its double are on two sides: the line goes with the one in front, and is out when they change over.
    const [{ hill }] = [from, to].toSorted((a, b) => Math.abs(turnOf(wheel, a.hill)) - Math.abs(turnOf(wheel, b.hill))) as [Perch];
    const turn = turnOf(wheel, hill);
    const [start, end] = [seenAt(plan, wheel, from, hill), seenAt(plan, wheel, to, hill)];
    const light = !start || !end ? 0 : from.hill === to.hill ? 1 : Math.max(0, 1 - 2 * Math.abs(turn));
    if (isMoved(el, `${light}`)) el.style.opacity = light === 1 ? "" : `${light}`;
    if (!start || !end) continue;
    const [a, b] = [start, end];
    const bend = Number(el.dataset["bend"]);
    const via = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
    /** At this distance from the star, on the way to the other one. */
    const off = (star: Spot, gap: number) => {
      const far = gap / (Math.hypot(via.x - star.x, via.y - star.y) || 1);
      return `${star.x + (via.x - star.x) * far} ${star.y + (via.y - star.y) * far}`;
    };
    const way = `M${off(a, Number(el.dataset["gap"]))}Q${via.x} ${via.y} ${off(b, Number(el.dataset["end"]))}`;
    for (const line of el.querySelectorAll(".tn-way")) if (isMoved(line, way)) line.setAttribute("d", way);
    if (el.dataset["runs"]) el.style.setProperty("--tn-way", `path("${way}")`);
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    for (const image of el.querySelectorAll<SVGImageElement>(".tn-milk")) {
      const piece = pieceFor(milk, image.dataset["hue"] as Hue, long, Number(image.dataset["length"]), Number(el.dataset["drawing"]));
      if (image.dataset["piece"] !== piece.key) {
        image.dataset["piece"] = piece.key;
        image.dataset["length"] = `${piece.length}`;
        for (const [name, value] of Object.entries(piece.picture)) image.setAttribute(name, `${value}`);
      }
      // Turned over for the side of the bend, and end for end by chance: each piece makes several.
      const [along, across] = [Math.hypot(dx, dy) / piece.length, Math.sqrt(long / piece.length) * Math.sign(bend)];
      const laid = `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI}) scale(${along * (Math.abs(bend) > BEND ? 1 : -1)} ${across})`;
      if (isMoved(image, laid)) image.setAttribute("transform", laid);
    }
    const count = countFor(long, parseInt(el.dataset["grains"] ?? "0"));
    const isBroken = el.dataset["broken"] !== undefined;
    const grains = `${count} ${isBroken}`;
    if (el.dataset["grains"] === grains) continue;
    el.dataset["grains"] = grains;
    el.style.setProperty("--tn-grains", grainsOf(count, seedOf(el.dataset["from"]!), isBroken));
  }
}

/** Where the stars are drawn now. The turn of the sky and the glide of its stars both move them, without drawing the scene again. */
function createSight(first: Style) {
  let style = first;
  let shown: Spots = new Map();
  let wheel: Wheel = { at: 0, sides: new Map() };
  return {
    spotsNow: () => shown,
    wheelNow: () => wheel,
    dress(next: Style) {
      style = next;
    },
    move(scene: HTMLElement, plan: Plan, spots: Spots) {
      shown = spots;
      place(scene, plan, shown, wheel, style.milk);
    },
    /** Without a scene, it was never drawn. */
    turn(scene: HTMLElement | null, plan: Plan, next: Wheel) {
      const moved = next.at - wheel.at;
      wheel = next;
      if (!scene) return;
      place(scene, plan, shown, wheel, style.milk);
      if (!plan.whole) drawTrails(scene.parentElement!, plan, wheel, shown.values(), moved, style.dust);
    },
  };
}
type Sight = ReturnType<typeof createSight>;

/** Lets stars travel to a new place instead of jumping there. */
function useGlide(
  scene: RefObject<HTMLDivElement | null>,
  { spotsNow, move }: Sight,
  plan: Plan,
  target: Spots,
  isLive: boolean,
) {
  const width = useRef(plan.size.w);
  useLayoutEffect(() => {
    const isResized = width.current !== plan.size.w; // the whole land is elsewhere: there is no way from one to the other
    width.current = plan.size.w;
    // After each drawing: a star or a link that has just come has no place yet.
    move(scene.current!, plan, between(spotsNow(), target, isLive || isResized || isStill() ? 1 : 0));
  });
  useEffect(() => {
    const from = spotsNow();
    if (isLive || isStill() || [...target].every(([key, { x, y }]) => from.get(key)?.x === x && from.get(key)?.y === y)) return;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 1100);
      const ease = 1 - (1 - t) ** 4;
      move(scene.current!, plan, between(from, target, ease));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [scene, spotsNow, move, plan, target, isLive]);
}

/** As long as the land takes to go by, in style.css. */
const TURN = { duration: 1700, easing: "cubic-bezier(0.45, 0.02, 0.15, 1)", fill: "both" } as const;
/** What a hand lets go of keeps its speed, then slows down. `pace`: that speed, 1 being the one that ends the way in time. */
const easingAt = (pace: number) => {
  if (!(pace > 0.05)) return TURN.easing;
  const x = Math.min(0.45, 1 / pace);
  return `cubic-bezier(${x}, ${x * pace}, 0.15, 1)`;
};
/** Turns the sky towards another constellation, or with the hand that holds it. */
function useTurn(
  scene: RefObject<HTMLDivElement | null>,
  { wheelNow, turn }: Sight,
  plan: Plan,
  cam: number,
  isShown: boolean,
  grip: Grip | null,
  momentsRef: RefObject<Moment[]>,
) {
  const last = useRef({ plan, isShown: false, grip, start: wheelNow() });
  useLayoutEffect(() => {
    const { plan: was, isShown: wasShown, grip: before, start: taken } = last.current;
    const recount = (wheel: Wheel) => (was === plan ? wheel : recounted(wheel, was, plan));
    const wheel = recount(wheelNow());
    const start = grip && grip === before ? recount(taken) : wheel;
    last.current = { plan, isShown, grip, start };
    const el = scene.current;
    if (grip) {
      const next = held(start, plan, grip, cam);
      momentsRef.current = [...(grip === before ? momentsRef.current.slice(-5) : []), { time: performance.now(), land: landAt(plan, cam, grip), at: next.at }];
      return turn(el, plan, next);
    }
    const thrown = momentsRef.current;
    momentsRef.current = [];
    // Hidden on the way, it goes on while it fades; shown again, it is already there.
    if (!el || (isShown && !wasShown) || was.size.w !== plan.size.w || isStill()) return turn(el, plan, facing(wheel, plan, cam));
    const way = towards(wheel, plan, cam);
    const goal = way(1);
    if (wheel.at === goal.at && [...goal.sides].every(([hill, { cam: to }]) => wheel.sides.get(hill)?.cam === to)) return turn(el, plan, goal);
    const easing = easingAt(paceOf(thrown, "at", goal.at, TURN.duration, performance.now()));
    const clock = new Animation(new KeyframeEffect(null, null, { ...TURN, easing }));
    clock.play();
    let frame = 0;
    const step = () => {
      const progress = clock.effect!.getComputedTiming().progress ?? 0;
      turn(el, plan, way(progress));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    step();
    return () => {
      cancelAnimationFrame(frame);
      clock.cancel();
    };
  }, [scene, wheelNow, turn, plan, cam, isShown, grip, momentsRef]);
}
/** Where the land is centred: taken on its way, it goes on from there. It stops at its ends, even when a finger pulls the sky past them. */
const landAt = ({ width, size: { w: W } }: Plan, cam: number, grip: Grip | null) =>
  Math.min(Math.max(grip ? grip.land + cam - grip.from : cam, W / 2), width - W / 2);

/** Only what is in view moves: hundreds of animations at once make a slow device stutter, even out of sight. The reflections also wait for the sky to rest. */
function useMoves(scene: RefObject<HTMLDivElement | null>, { plan, sky, today, look, reveal, dressed }: Pick<SceneProps, "plan" | "sky" | "today" | "look" | "reveal" | "dressed">, land: number, isShown: boolean, isHeld: boolean) {
  useLayoutEffect(() => {
    const all = [...(scene.current?.querySelectorAll<SVGGElement>("[data-x]") ?? [])];
    /** `data-reach`: how far it goes from its middle, in px. */
    const isSeen = ({ dataset }: SVGGElement) =>
      isShown && Math.abs(Number(dataset["x"]) - land) < plan.size.w / 2 + Number(dataset["reach"]);
    // Those that leave keep their shape until they are gone, and those that come already have theirs.
    for (const one of all) if (one.dataset["moves"] !== undefined || isSeen(one)) one.dataset["moves"] = "turning";
    scene.current?.removeAttribute("data-rests");
    if (isHeld) return;
    const rest = setTimeout(() => {
      for (const one of all) {
        if (isSeen(one)) one.dataset["moves"] = "resting";
        else delete one.dataset["moves"];
      }
      if (isShown) scene.current?.setAttribute("data-rests", "");
    }, TURN.duration);
    return () => clearTimeout(rest);
  }, [scene, plan, land, isShown, isHeld, sky, today, look, reveal, dressed]); // each of them can draw some again
}

function Glyph({
  goal,
  r,
  share,
  fresh,
  delay,
  dawn,
}: {
  goal: Goal;
  r: number;
  share: number;
  fresh: boolean;
  delay: number;
  dawn: number;
}) {
  if (goal.failed) return <Fallen r={r * 1.2} seed={seedOf(goal.id)} />;
  const isMain = goal.parentIds.length === 0;
  const unlit = <Unlit r={r} isMain={isMain} share={share} delay={dawn} />;
  if (!goal.done) return unlit;
  return (
    <>
      {/* The ember waits for the light, and only goes when it is there. */}
      {fresh && (
        <g className="tn-was" style={{ "--tn-delay": `${delay}ms` } as CSSProperties}>
          {unlit}
        </g>
      )}
      <g
        className="tn-shine"
        data-fresh={fresh || undefined}
        data-main={isMain || undefined}
        style={{ "--tn-delay": `${delay}ms` } as CSSProperties}
      >
        {fresh && <circle r={r * (isMain ? 9 : 4)} className="tn-wavefront" />}
        <Lit r={r} isMain={isMain} seed={seedOf(goal.id)} />
      </g>
    </>
  );
}

/** How far from the star its satellites turn. */
const orbitOf = (goal: Goal, r: number) => (goal.done ? r * 2 + 9 : r + 14);

/** From one dot to the next, on the circle around the open star. */
const DOT = 5;
/** Around the open star, one satellite for each star that helps it, as it is in the sky. */
function Satellites({ kids, orbit }: { kids: readonly Goal[]; orbit: number }) {
  const small = Math.min(1, 14 / kids.length);
  // The dots of the circle stop before each satellite: they would blur its shape.
  const part = (2 * Math.PI * orbit) / kids.length;
  const dots = Math.max(0, Math.floor((part - 18 * small) / DOT));
  const gap = part - dots * DOT;
  return (
    <g className="tn-turning">
      <circle
        r={orbit}
        className="tn-open"
        transform={`rotate(${(180 * gap) / (Math.PI * orbit) / 2 - 60})`}
        style={{ strokeDasharray: `${`0.1 ${DOT - 0.1} `.repeat(dots)}0.1 ${gap - 0.1}` }}
      />
      {(["done", "todo", "failed"] as const)
        .flatMap((state) =>
          kids.filter((kid) => (kid.failed ? "failed" : kid.done ? "done" : "todo") === state).map((kid) => ({ kid, state })),
        )
        .map(({ kid, state }, i) => (
          <g key={kid.id} transform={`rotate(${(360 * i) / kids.length - 60}) translate(${orbit}) scale(${small})`}>
            {state === "done" ? (
              <path d={raysOf(8, 2.4)} className="tn-core" />
            ) : state === "todo" ? (
              <circle r="2.3" className="tn-cold" />
            ) : (
              <Fallen r={5} seed={seedOf(kid.id)} grains={6} />
            )}
          </g>
        ))}
    </g>
  );
}

type Link = Readonly<{ goal: Goal; from: string; to: GoalId }>;
type StarsProps = {
  plan: Plan;
  sky: Sky;
  links: readonly Link[];
  open: GoalId | null;
  wave: Wave | null;
  delays: ReadonlyMap<GoalId, number>;
  light: Light;
  dressed: Loaded;
};
/** Drawn when the sky changes, never because a star moves. */
const Stars = memo(function Stars({ plan, sky, links, open, wave, delays, light, dressed: { name, style: { milk } } }: StarsProps) {
  const { size, radii } = plan;
  useEffect(() => (light === "night" ? paintAhead(milk) : undefined), [light, milk]);
  const first = wave && sky.find((g) => g.parentIds.length === 0 && wave.delays.has(g.id) && g.done);
  const landing = (id: GoalId) => Math.max(0, ...(wave?.runs.filter((run) => run.to === id).map((run) => run.delay + RUN) ?? []));
  return (
    <svg className="tn-layer" width={size.w} height={size.h} aria-hidden="true">
      {/* A main star lights up: for a moment, the whole sky does. */}
      {first && (
        <g key={wave.key} data-at={first.id}>
          <ellipse
            className="tn-daybreak"
            rx={size.w * 0.8}
            ry={size.h * 0.62}
            fill="url(#tn-break)"
            style={{ "--tn-delay": `${wave.delays.get(first.id)}ms` } as CSSProperties}
          />
        </g>
      )}
      {plan.guests.map(({ key, goal }) => (
        <g key={key} data-from={key} data-to={goal.id} data-gap="0" data-end="0" data-bend="0">
          <path className="tn-way tn-same" />
        </g>
      ))}
      {links.map(({ goal, from, to }) => {
        const run = goal.done ? wave?.runs.find((r) => r.from === goal.id && r.to === to) : undefined;
        const seed = seedOf(from + to);
        const bend = (seed % 2 ? 1 : -1) * BEND * (0.7 + 0.6 * chance(seed));
        // In turn, for two rivers into the same star to be different.
        const drawing = (seedOf(to) + links.filter((link) => link.to === to).findIndex((link) => link.from === from)) % DRAWINGS;
        return (
          <g
            key={`${from} ${to}`}
            data-from={from}
            data-to={to}
            data-gap={radii.get(goal.id)! + (goal.failed ? 10 : 5)}
            data-end={radii.get(to)! + (plan.stops.some(({ root }) => root.id === to) ? 9 : 5)}
            data-bend={bend}
            data-drawing={drawing}
            data-broken={goal.failed || undefined}
            data-runs={run && true}
            style={{ "--tn-delay": `${run?.delay ?? 0}ms` } as CSSProperties}
          >
            {light === "night" && !goal.failed && (
              <g className="tn-milky" key={name}>
                {(!goal.done || run) && <image className={run ? "tn-milk tn-cools" : "tn-milk"} data-hue="cold" />}
                {goal.done && <image className="tn-milk" data-hue="warm" data-run={run && true} />}
              </g>
            )}
            {run && (
              <path
                key={`was ${wave!.key}`}
                className="tn-way tn-link tn-was"
                pathLength={1}
                data-state="todo"
                style={{ "--tn-delay": `${run.delay + RUN * 0.7}ms` } as CSSProperties}
              />
            )}
            <path
              key={run ? wave!.key : 0}
              className="tn-way tn-link"
              pathLength={1}
              data-state={goal.done ? "done" : "todo"}
              data-run={run && true}
            />
            {run && (
              <g key={`run ${wave!.key}`}>
                <path pathLength={1} className="tn-way tn-trail" />
                <g className="tn-run">
                  <circle r="16" fill="url(#tn-halo)" />
                  <circle r="3" className="tn-core" />
                </g>
              </g>
            )}
          </g>
        );
      })}
      {[...sky.map((goal) => ({ key: goal.id, goal })), ...plan.guests].map(({ key, goal }) => {
        const { done, total } = progressOf(sky, goal.id);
        const fresh = delays.has(goal.id) && goal.done;
        const r = radii.get(goal.id)!;
        const arrival = landing(goal.id);
        const orbit = total > 0 ? orbitOf(goal, r) : r + 12;
        return (
          <g key={key} data-at={key}>
            {open === goal.id && total === 0 && <circle r={orbit} className="tn-open" />}
            {key !== goal.id && (
              <g className="tn-double">
                <circle r={r + 6} />
                <circle r="1.9" cx={(r + 6) * 0.8} cy={(r + 6) * -0.6} className="tn-cold" />
              </g>
            )}
            {arrival > 0 && !fresh && (
              <circle key={wave!.key} r={r * 3} className="tn-ripple" style={{ "--tn-delay": `${arrival}ms` } as CSSProperties} />
            )}
            <g key={fresh ? wave!.key : 0}>
              <Glyph
                goal={goal}
                r={r}
                share={total ? done / total : 0}
                fresh={fresh}
                delay={delays.get(goal.id) ?? 0}
                dawn={arrival}
              />
            </g>
            {open === goal.id && total > 0 && (
              <Satellites kids={sky.filter((g) => g.parentIds.includes(goal.id))} orbit={orbit} />
            )}
          </g>
        );
      })}
    </svg>
  );
});

type StarProps = {
  at: string;
  elementId: string;
  name: Label;
  hit: number;
  note: string;
  status: string;
  words: string;
  isNamed: boolean;
  isAway: boolean;
  isMain: boolean;
  isDone: boolean;
  isOpen: boolean;
  isEntry: boolean;
};
/** Its name and the place to press. */
const Star = memo(function Star({
  at,
  elementId,
  name: { dx, dy, w, lines, align, lead },
  hit,
  note,
  status,
  words,
  isNamed,
  isAway,
  isMain,
  isDone,
  isOpen,
  isEntry,
}: StarProps) {
  return (
    <button
      type="button"
      className="tn-star"
      id={elementId}
      data-at={at}
      tabIndex={isEntry ? 0 : -1}
      aria-label={words}
      data-away={isAway || undefined}
      data-quiet={!isNamed || undefined}
      data-main={isMain || undefined}
      data-done={isDone || undefined}
      data-open={isOpen || undefined}
      style={{ "--tn-room": `${hit}px` } as CSSProperties}
    >
      {lead && isNamed && <i className="tn-lead" style={{ marginTop: lead[0], height: lead[1] }} />}
      <span className="tn-label" style={{ left: dx, top: dy, width: w, textAlign: align }}>
        {lines.map((text, i) => (
          <span key={i}>{text}</span>
        ))}
        {note && <small data-status={status}>{note}</small>}
      </span>
    </button>
  );
});

type Side = "left" | "right";
/** A constellation wider than the view says how much of it is left on that side, and leads there. */
function Beyond({ side, count, top, onTurn }: { side: Side; count: number; top: number; onTurn(side: Side): void }) {
  const arrow = (
    <svg
      className="tn-arrow"
      viewBox="0 0 34 14"
      aria-hidden="true"
      style={side === "left" ? { transform: "scaleX(-1)" } : undefined}
    >
      <path
        d="M1 7.5Q16 5.5 32 7M26 1.5Q28.5 5.5 32 7Q28.5 8.5 26.5 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
  return (
    <button type="button" className="tn-turn tn-beyond" data-side={side} style={{ top }} onClick={() => onTurn(side)}>
      {side === "left" && arrow}
      <span>{t("scene.more", { count, number: sayNumber(count) })}</span>
      {side === "right" && arrow}
    </button>
  );
}

/** How long a change of the valley takes to fade in, in ms. */
const FADE = 1400;
/** Something slow to paint, such as the valley, painted once for each value of `of`: the one that goes stays in front of the new one until it has faded. */
export function Turning<T>({ of, fade = FADE, children }: { of: T; fade?: number; children(of: T, turn: number): ReactNode }) {
  const [turns, setTurns] = useState([{ of, key: 0 }]);
  const now = turns.at(-1)!;
  if (now.of !== of) setTurns([...(isStill() ? [] : turns.slice(-2)), { of, key: now.key + 1 }]);
  useEffect(() => {
    if (turns.length < 2) return;
    const faded = setTimeout(() => setTurns((all) => all.slice(-1)), fade);
    return () => clearTimeout(faded);
  }, [turns, fade]);
  return turns.toReversed().map((turn, i) => (
    <div key={turn.key} className="tn-season" data-gone={i > 0 || undefined} style={{ animationDuration: `${fade}ms` }}>
      {children(turn.of, turn.key)}
    </div>
  ));
}

type SceneProps = {
  plan: Plan;
  sky: Sky;
  today: IsoDate;
  look: Look;
  /** What the valley shows without waiting for its stars. */
  reveal: Reveal | null;
  /** The style everything is drawn in. */
  dressed: Loaded;
  /** Without a name on any star, even for a screen reader, nor a way to open it. */
  isSecret: boolean;
  /** Counted from today, and a fraction while the days go by. */
  day: number;
  isLive: boolean;
  isShown: boolean;
  /** The constellation the visit is at; null when it is at none. */
  stop: number | null;
  open: GoalId | null;
  wave: Wave | null;
  tonight: ReadonlyMap<GoalId, number> | null;
  spoken: ReadonlySet<GoalId>;
  /** Where the view is centred in the land; without it, in the middle. */
  cam?: number;
  grip?: Grip | null; // the hand that turns the sky
  onOpen(id: GoalId): void;
  onReach?(id: GoalId): void;
};

/** Drawn the first time it is shown, then left as it is while the other view is in front. */
export function Scene({ cam: given, grip = null, onOpen, onReach, ...shown }: SceneProps) {
  const { plan, isShown, wave } = shown;
  const canDraw = isShown && hasRoom(plan.size);
  const [isDrawn, setDrawn] = useState(canDraw);
  if (canDraw && !isDrawn) setDrawn(true);
  // A light seen in the other view is not played again in this one.
  const [old, setOld] = useState(wave);
  if (!isShown && wave !== old) setOld(wave);

  // Turning the view moves the land as one block: layers that slide each by itself drift apart, and bridges would leave their river, by far in Chromium when the page is zoomed. By hand: a CSS variable would style every star and tree again.
  const half = plan.size.w / 2;
  const cam = given ?? half;
  const scene = useRef<HTMLDivElement>(null);
  const moments = useRef<Moment[]>([]);
  useLayoutEffect(() => {
    if (!scene.current) return;
    const land = landAt(plan, cam, grip);
    const easing = grip ? "" : easingAt(paceOf(moments.current, "land", land, TURN.duration, performance.now()));
    const block = scene.current.querySelector<HTMLElement>("[data-land]")!;
    block.style.transitionTimingFunction = easing;
    // On a whole pixel, or the strips of the ground would show a seam.
    block.style.transform = `translate3d(${Math.round(half - land)}px, 0, 0)`;
    if (given !== undefined) scene.current.parentElement!.querySelector<HTMLElement>(".tn-hills")!.style.transitionTimingFunction = easing;
  }, [isDrawn, plan, half, cam, given, grip]);
  useMoves(scene, shown, landAt(plan, cam, grip), isShown && isDrawn, grip !== null);
  const [sight] = useState(() => createSight(shown.dressed.style));
  useTurn(scene, sight, plan, cam, isShown && isDrawn, grip, moments);

  // What the view calls stays the same from one frame to the next, or a drag would draw it again.
  const [left, right] = outOfView(plan, cam);
  const turn = (side: Side) => {
    const hidden = side === "left" ? left : right;
    onReach?.((hidden.findLast(({ x }) => Math.abs(x - cam) < half * 1.6) ?? hidden[0]!).id);
  };
  const latest = useRef({ onOpen, onReach, onTurn: turn });
  useLayoutEffect(() => {
    latest.current = { onOpen, onReach, onTurn: turn };
  });
  const [handlers] = useState(() => ({
    onOpen: (id: GoalId) => latest.current.onOpen(id),
    onReach: (id: GoalId) => latest.current.onReach?.(id),
    onTurn: (side: Side) => latest.current.onTurn(side),
  }));

  return (
    isDrawn && (
      <View
        {...shown}
        {...handlers}
        scene={scene}
        sight={sight}
        wave={wave === old ? null : wave}
        left={pack(left.map(({ key }) => key))}
        right={pack(right.map(({ key }) => key))}
      />
    )
  );
}

/** Lists of stars go as one string, so that what depends on them only changes with what they say. */
const pack = (keys: readonly string[]) => JSON.stringify(keys);
const unpack = (keys: string) => JSON.parse(keys) as string[];

type ViewProps = Omit<SceneProps, "cam" | "grip" | "onReach"> & {
  scene: RefObject<HTMLDivElement | null>;
  sight: Sight;
  /** The stars out of view on each side, in one string. */
  left: string;
  right: string;
  onReach(id: GoalId): void;
  onTurn(side: Side): void;
};
const View = memo(
  function View({
    scene,
    sight,
    plan,
    sky,
    today,
    look,
    reveal,
    dressed,
    isSecret,
    day,
    isLive,
    isShown,
    stop,
    open,
    wave,
    tonight,
    spoken,
    left,
    right,
    onOpen,
    onReach,
    onTurn,
  }: ViewProps) {
    const { size, whole } = plan;
    const phone = isPhone(size);
    const target = useMemo(() => spotsOf(plan, sky, day, today), [plan, sky, day, today]);
    const { Land } = dressed.style;
    useLayoutEffect(() => sight.dress(dressed.style), [sight, dressed]); // before anything is put in its place
    useGlide(scene, sight, plan, target, isLive);
    const delays = useMemo(() => wave?.delays ?? new Map<GoalId, number>(), [wave]);

    // While the days go by, names keep the side they had: they are placed again once the stars rest.
    const [rested, setRested] = useState(day);
    useEffect(() => {
      const rest = setTimeout(() => setRested(day), isLive ? 150 : 0);
      return () => clearTimeout(rest);
    }, [day, isLive]);
    const restDay = isLive ? rested : day;

    // A shared star is linked to its other constellation through its double.
    const links = useMemo(
      () =>
        sky.flatMap((goal) =>
          goal.parentIds.map((parentId): Link => {
            const guest = plan.guests.find((g) => g.goal === goal && g.parentIds.includes(parentId));
            return { goal, from: guest?.key ?? goal.id, to: parentId };
          }),
        ),
      [sky, plan],
    );

    const viewDay = day === 0 ? today : dayAfter(today, day);
    const restView = restDay === 0 ? today : dayAfter(today, restDay);
    // From afar, only the main stars and those whose day is near keep their name; on a phone, those the guide speaks of.
    const namedOn = (on: IsoDate) =>
      pack(
        sky
          .filter(
            (goal) =>
              (!whole && !phone) ||
              goal.parentIds.length === 0 ||
              goal.id === open ||
              dueStatusOf(sky, goal.id, on) !== "none" ||
              (!whole && spoken.has(goal.id)),
          )
          .map(({ id }) => id),
      );
    const named = namedOn(viewDay);
    const restNamed = namedOn(restView);

    const stars = useMemo(() => {
      const spots = spotsOf(plan, sky, restDay, today);
      const speaks = new Set(unpack(restNamed));
      const itemOf = (key: string, goal: Goal, where: number, note: string): Named => ({
        key,
        goal,
        ...spots.get(key)!,
        stop: where,
        note,
        isNamed: speaks.has(goal.id),
        clear: goal.id === open && !isLeaf(sky, goal.id) ? orbitOf(goal, plan.radii.get(goal.id)!) + 6 : 0,
      });
      const items = [
        ...sky.map((goal) => itemOf(goal.id, goal, plan.stopOf.get(goal.id)!, statusLine(goal, restView))),
        ...plan.guests.map(({ key, goal, stop: where }) =>
          itemOf(key, goal, where, [statusLine(goal, restView), t("scene.shared")].filter(Boolean).join(", ")),
        ),
      ];
      const names = placeNames(
        plan,
        items,
        links.map(({ from, to }) => [spots.get(from)!, spots.get(to)!]),
      );
      return items.map((item) => ({
        ...item,
        name: names.get(item.key)!,
        // Where stars are close, each keeps the place around it, so that a press on one never opens another.
        hit: Math.sqrt(items.reduce((least, other) => (other === item ? least : Math.min(least, (other.x - item.x) ** 2 + (other.y - item.y) ** 2)), 44 ** 2)),
      }));
    }, [plan, sky, today, restDay, restView, restNamed, links, open]);

    const words = useMemo(
      () =>
        new Map(
          stars.map(({ key, goal }) => {
            const status = dueStatusOf(sky, goal.id, viewDay);
            const isGuest = key !== goal.id;
            return [
              key,
              {
                status,
                note: [statusLine(goal, viewDay), isGuest && t("scene.shared")].filter(Boolean).join(", "),
                words:
                  starName(goal, progressOf(sky, goal.id), !isLeaf(sky, goal.id), status, viewDay) +
                  (status === "none" && goal.due && !goal.done && !goal.failed ? t("scene.for", { day: sayDay(goal.due, viewDay) }) : "") +
                  (isGuest ? t("scene.sharedWith", { star: quote(plan.stops[plan.stopOf.get(goal.id)!]!.root.title) }) : ""),
              },
            ];
          }),
        ),
      [stars, sky, plan, viewDay],
    );

    // One stop for the Tab key; the arrows go from star to star.
    const [reached, setReached] = useState<string | null>(null);
    const facing = stop === null ? undefined : plan.stops[stop];
    const isFaced = (where: number) =>
      !facing || Math.abs(plan.stops[where]!.centre - facing.centre) < (plan.stops[where]!.w + facing.w) / 2 - 1; // stars without links share their view
    const speaks = new Set(unpack(named));
    const seen = stars.filter((star) => isFaced(star.stop) || star.key === open);
    const entry =
      seen.find(({ key }) => key === reached) ??
      seen.find(({ key }) => key === open) ??
      seen.find(({ goal, stop: where }) => goal.parentIds.length === 0 && (stop === null || where === stop)) ??
      seen[0];
    const starAt = (target: EventTarget) => {
      const key = (target as Element).closest<HTMLElement>(".tn-star")?.dataset["at"];
      return stars.find((star) => star.key === key);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const way = (
        { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<string, [number, number]>
      )[event.key];
      const here = starAt(event.target);
      if (!way || !here || event.metaKey || event.ctrlKey || event.altKey) return;
      const far = (star: Named) => {
        const [dx, dy] = [star.x - here.x, star.y - here.y];
        const along = dx * way[0] + dy * way[1];
        return along <= 1 ? Infinity : along + 2.2 * Math.abs(dx * way[1] + dy * way[0]);
      };
      const next = seen.reduce((best, star) => (far(star) < far(best) ? star : best), here);
      if (next === here && way[1] === 0) return; // past the last star, the head turns
      event.preventDefault();
      event.stopPropagation();
      scene.current?.querySelector<HTMLElement>(`.tn-star[data-at="${CSS.escape(next.key)}"]`)?.focus({ preventScroll: true });
    };
    const onFocus = (event: FocusEvent) => {
      const star = starAt(event.target);
      if (!star) return;
      setReached(star.key);
      if (event.target.matches(":focus-visible") && star.key === star.goal.id) onReach(star.goal.id);
    };
    const onClick = (event: MouseEvent) => {
      const star = starAt(event.target);
      if (star) onOpen(star.goal.id);
    };

    const [before, after] = [unpack(left), unpack(right)];
    const hidden = new Set([...before, ...after]);

    return (
      <div className="tn-scene" ref={scene} data-whole={whole || undefined} data-off={!isShown || undefined} inert={!isShown}>
        <Stars plan={plan} sky={sky} links={links} open={open} wave={wave} delays={delays} light={look.light} dressed={dressed} />
        <div className="tn-land" data-land>
          <Turning of={look}>
            {(of, turn) => (
              <Land plan={plan} sky={sky} delays={delays} tonight={tonight} today={today} look={of} reveal={reveal} hasTurned={turn > 0} />
            )}
          </Turning>
        </div>
        {!isSecret && (
          <div
            className="tn-layer tn-names"
            role="group"
            aria-label={t("scene.label")}
            onKeyDown={onKeyDown}
            onFocus={onFocus}
            onClick={onClick}
            style={{ width: size.w }}
          >
            {stars.map(({ key, goal, stop: where, name, hit }) => (
              <Star
                key={key}
                at={key}
                elementId={`tn-star-${whole ? "w" : "n"}-${key}`}
                name={name}
                hit={hit}
                {...words.get(key)!}
                isNamed={speaks.has(goal.id) && !name.isCrowded && !hidden.has(key)} // without room for it, a name waits until its star is reached
                isAway={!isFaced(where) && open !== key}
                isMain={goal.parentIds.length === 0}
                isDone={goal.done}
                isOpen={open === goal.id}
                isEntry={key === entry?.key}
              />
            ))}
          </div>
        )}
        {/* On the lake, where no star has its name. */}
        {before.length > 0 && <Beyond side="left" count={before.length} top={plan.horizon + 2} onTurn={onTurn} />}
        {after.length > 0 && <Beyond side="right" count={after.length} top={plan.horizon + 2} onTurn={onTurn} />}
      </div>
    );
  },
  // Not drawn again while hidden, nor in a window without a size: what was there stays, but for a style that is left, which would keep its memory.
  (a, b) =>
    (!a.isShown && !b.isShown && a.dressed === b.dressed) ||
    !hasRoom(b.plan.size) ||
    (Object.keys(b) as (keyof ViewProps)[]).every((key) => a[key] === b[key]),
);
