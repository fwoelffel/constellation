// On a phone, one constellation per screen: the sky on top, and under it what is left to light.
import { useMemo, useState, type ReactNode } from "react";
import type { SkyState } from "@/application/sky-session";
import { withDescendants, type Goal } from "@/domain/goal";
import { t } from "./language";
import { isLone, type Size, type Stop } from "./layout";
import { Line } from "./Lines";
import { Say, type Hands } from "./sentence";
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

type DotsProps = {
  size: Size;
  stops: readonly Stop[];
  aloneAt: number; // the first star without links, or -1
  at: number | null; // null: over the whole sky
  isSecret: boolean; // they are numbered, instead of named after their main star
  whole: string; // the name of the whole sky, or galaxy
  onGo(at: number | null): void;
};
/** Where you are among the constellations, and the way to each. */
export function Dots({ size, stops, aloneAt, at, isSecret, whole, onGo }: DotsProps) {
  const total = aloneAt < 0 ? stops.length : aloneAt;
  const screens: { at: number | null; title: string; kind: string; isDone?: boolean }[] = [
    { at: null, title: whole, kind: "whole" },
    ...stops
      .slice(0, total)
      .map(({ root }, i) => ({ at: i, title: isSecret ? t("goals.stop", { number: i + 1, total }) : root.title, kind: "stop", isDone: root.done })),
    ...(aloneAt < 0 ? [] : [{ at: aloneAt, title: t("visit.alone"), kind: "alone" }]),
  ];
  const here = screens.findLastIndex((screen) => at === screen.at || (at !== null && screen.at !== null && screen.at <= at));
  // Too many to press one: their page leads to each.
  if (screens.length > (size.w - 190) / 24) return <strong className="tn-count">{here === 0 ? "Constellation" : `${here} / ${screens.length - 1}`}</strong>;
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
