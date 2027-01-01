// On a phone, one constellation per screen: the sky on top, and under it what is left to light.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { SkyState } from "@/application/sky-session";
import { withDescendants, type Goal } from "@/domain/goal";
import { t } from "./language";
import { isLone, type Size, type Stop } from "./layout";
import { Line } from "./Lines";
import { isStill } from "./Scene";
import { Arrow, Say, type Hands } from "./sentence";
import { sayOthers } from "./words";

const byDay = (a: Goal, b: Goal) => (a.due ?? "9").localeCompare(b.due ?? "9");
const isDark = (goal: Goal) => !goal.done && !goal.failed;

type ScreenProps = {
  state: SkyState;
  root: Goal;
  hands: Hands;
  onMark(goal: Goal): void;
  children: ReactNode; // what the guide says, and asks
  write: ReactNode; // where the next star without links is written
};
/** A constellation and what is still dark in it; the main stars without links share one screen. */
export function Screen({ state, root, hands, onMark, children, write }: ScreenProps) {
  const { sky } = state;
  const isAlone = isLone(sky, root);
  const goals = useMemo(() => {
    if (isAlone) return sky.filter((g) => g.parentIds.length === 0 && isLone(sky, g));
    const ids = withDescendants(sky, root.id);
    return sky.filter((g) => ids.has(g.id) && g.id !== root.id);
  }, [sky, root, isAlone]);
  // What is lit here stays in its place until you look elsewhere.
  const [listed] = useState(() => new Set(goals.filter(isDark).map((g) => g.id)));
  const isRow = (goal: Goal) => isDark(goal) || listed.has(goal.id);
  const helped = (goal: Goal) => goals.find((g) => goal.parentIds.includes(g.id));
  const line = (goal: Goal, note?: string) => (
    <Line state={state} goal={goal} note={note} open={null} onOpen={hands.onOpen} onMark={onMark} />
  );
  const others = sayOthers(goals.filter((g) => !isRow(g)));
  return (
    <>
      {isAlone ? <h2 tabIndex={-1}>{t("visit.alone")}</h2> : <h2 tabIndex={-1}>{line(root)}</h2>}
      {children}
      <ul>
        {goals
          .filter(isRow)
          .toSorted(byDay)
          .map((goal) => {
            const parent = helped(goal);
            return <li key={goal.id}>{line(goal, parent && t("index.for", { title: parent.title }))}</li>;
          })}
        {isAlone && <li>{write}</li>}
      </ul>
      {others.length > 0 && (
        <p className="tn-more">
          <Say said={others} hands={hands} />
        </p>
      )}
      {!isAlone && isDark(root) && (
        <button type="button" className="tn-do" onClick={() => hands.onSet({ set: "helpers", goal: root, words: "" })}>
          {t("visit.addHere")}
        </button>
      )}
    </>
  );
}

/** The edge of the drawer: the list slides up over the sky with the finger, or with a press here. Only when something is left under it. */
export function Handle() {
  const edge = useRef<HTMLDivElement>(null);
  const press = useRef(0);
  const [isLong, setLong] = useState(false);
  const [isUp, setUp] = useState(false);
  useEffect(() => {
    const words = edge.current!.closest<HTMLElement>(".tn-voice")!;
    const look = () => {
      setLong(words.scrollHeight - words.clientHeight > 8);
      setUp(words.scrollTop > 8);
    };
    const watcher = new ResizeObserver(look);
    watcher.observe(edge.current!.parentElement!);
    words.addEventListener("scroll", look, { passive: true });
    return () => {
      watcher.disconnect();
      words.removeEventListener("scroll", look);
    };
  }, []);
  // Not with the smooth scrolling of the browser, which would go on over the next constellation.
  const slide = () => {
    const words = edge.current!.closest(".tn-voice")!;
    const to = isUp ? 0 : words.clientHeight * 0.6;
    if (isStill()) return words.scrollTo(0, to);
    let [from, at, start] = [0, 0, 0];
    const mine = ++press.current;
    const step = (now: number) => {
      if (!start) [from, at, start] = [words.scrollTop, words.scrollTop, now];
      if (press.current !== mine || Math.abs(words.scrollTop - at) > 1) return; // another press, a finger or the next constellation has taken over
      const t = Math.min(1, (now - start) / 350);
      words.scrollTop = from + (to - from) * (1 - (1 - t) ** 3);
      at = words.scrollTop;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  return (
    <div className="tn-handle" ref={edge}>
      {isLong && <button type="button" aria-expanded={isUp} aria-label={t("visit.drawer")} onClick={slide} />}
    </div>
  );
}

type DotsProps = {
  size: Size;
  stops: readonly Stop[];
  aloneAt: number; // the first star without links, or -1
  at: number | null; // null: over the whole sky
  isSecret: boolean; // they are numbered, instead of named after their main star
  whole: string; // the name of the whole sky, or galaxy
  onGo(at: number | null): void;
  onBack: (() => void) | false; // false: nothing is before
};
/** Where you are among the constellations, and the way to each. */
export function Dots({ size, stops, aloneAt, at, isSecret, whole, onGo, onBack }: DotsProps) {
  const total = aloneAt < 0 ? stops.length : aloneAt;
  const screens: { at: number | null; title: string; kind: string; isDone?: boolean }[] = [
    { at: null, title: whole, kind: "whole" },
    ...stops
      .slice(0, total)
      .map(({ root }, i) => ({ at: i, title: isSecret ? t("goals.stop", { number: i + 1, total }) : root.title, kind: "stop", isDone: root.done })),
    ...(aloneAt < 0 ? [] : [{ at: aloneAt, title: t("visit.alone"), kind: "alone" }]),
  ];
  const here = screens.findLastIndex((screen) => at === screen.at || (at !== null && screen.at !== null && screen.at <= at));
  // Too many to press one: “Every star” leads to each, and only the way back is left here. 198: the words beside them, with Undo.
  if (screens.length > (size.w - 198) / 24) {
    if (!onBack) return <strong className="tn-count">Constellation</strong>;
    return (
      <nav className="tn-count" aria-label={t("visit.stops")}>
        <button type="button" className="tn-path" aria-label={t("visit.turnBack")} onClick={onBack}>
          <Arrow to="back" />
        </button>
        {here > 0 && <strong>{`${here} / ${screens.length - 1}`}</strong>}
      </nav>
    );
  }
  return (
    <nav className="tn-dots" aria-label={t("visit.stops")}>
      {screens.map((screen, i) => (
        <button
          key={screen.at}
          type="button"
          aria-label={screen.title}
          aria-current={i === here || undefined}
          data-kind={screen.kind}
          data-done={screen.isDone || undefined}
          onClick={() => onGo(screen.at)}
        >
          <i />
        </button>
      ))}
    </nav>
  );
}
