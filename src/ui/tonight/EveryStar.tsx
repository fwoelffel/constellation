// Every star in writing, and the galaxies.
import { useEffect, useRef, useState } from "react";
import type { SkyFormat } from "@/application/ports";
import type { Galaxy } from "@/domain/galaxy";
import type { Goal, GoalId } from "@/domain/goal";
import { shortDate, stateText } from "../wording";
import type { Plan } from "./layout";
import { withUndo, type PageProps } from "./pages";
import { Ink, Mark, Path, Say, Word, Wrong } from "./sentence";
import { Trouble } from "./Trouble";
import { low, plural, statusLine, UNDO } from "./words";

type EveryStarProps = PageProps & {
  file: SkyFormat;
  plan: Plan;
  at: GoalId | null;
  isHeld: boolean;
  onHold(held: boolean): void;
  onClose(): void;
};
/** The whole sky in writing: what helps a goal is written under it, and nothing is hidden. */
export function EveryStar({ plan, file, at, isHeld, onHold, onClose, ...page }: EveryStarProps) {
  const { state, hands } = page;
  const { sky, today } = state;
  useEffect(() => {
    const star = document.getElementById(`tn-row-${at}`);
    star?.scrollIntoView({ block: "center" });
    (star || document.querySelector<HTMLElement>(".tn-index .tn-path"))?.focus({ preventScroll: true });
  }, [at]);
  const row = (goal: Goal, parentId: GoalId | null, trail: readonly GoalId[]) => {
    const kids = sky.filter((g) => g.parentIds.includes(goal.id) && !trail.includes(g.id));
    const also = sky.filter((g) => goal.parentIds.includes(g.id) && g.id !== parentId);
    const words = [
      goal.done && goal.doneOn ? `lit, ${shortDate(goal.doneOn)}` : goal.done ? "lit" : stateText(goal),
      !goal.failed && statusLine(goal, today).replace(/^[A-Z]/, (first) => first.toLowerCase()),
      also.length > 0 && `also serves ${also.map((g) => g.title).join(", ")}`,
    ]
      .filter(Boolean)
      .join(", ");
    return (
      <li key={goal.id}>
        <button
          type="button"
          id={parentId === (goal.parentIds[0] ?? null) ? `tn-row-${goal.id}` : undefined}
          onClick={() => hands.onOpen(goal.id)}
          data-done={goal.done || undefined}
        >
          <Mark of={goal.failed ? "ember" : goal.done ? "star" : "ring"} />
          <span>
            {goal.title}
            <small>{words}</small>
          </span>
        </button>
        {kids.length > 0 && <ul>{kids.map((kid) => row(kid, goal.id, [...trail, goal.id]))}</ul>}
      </li>
    );
  };
  const done = sky.filter((g) => g.done).length;
  return (
    <section className="tn-index" role="dialog" aria-modal="true" aria-labelledby="tn-index-title">
      <div className="tn-index-top">
        <h2 id="tn-index-title" className="tn-say">
          Every star, {done} of {sky.length} lit
        </h2>
        <Path to="back" onPress={onClose}>
          Back to the sky
        </Path>
      </div>
      <Trouble state={state} file={file} />
      <ul className="tn-index-list">{plan.stops.map(({ root }) => row(root, null, []))}</ul>
      <Galaxies {...page} />
      <button type="button" className="tn-do" onClick={() => onHold(!isHeld)}>
        {isHeld ? "Let the lake move" : "Hold the lake still"}
      </button>
    </section>
  );
}

/** Each galaxy in a sentence: its name can be changed, and it can be let go without its stars. */
function Galaxies({ session, state: { sky, galaxies }, hands, change, draftRef, answer, wrong, onWrong }: PageProps) {
  const [named, setNamed] = useState<Galaxy | null>(null); // as it was when its name was opened
  if (named && !galaxies.some((g) => g.id === named.id)) setNamed(null); // gone in another tab, with its field
  const [name, setName] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const focusOn = (place: string) => requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(place)?.focus());
  const stop = () => {
    setNamed(null);
    onWrong(null);
    focusOn(`[data-word="${named?.id}"]`);
  };
  const keep = () => {
    if (!named || name === named.name) return true;
    const outcome = change(
      null,
      () => session.renameGalaxy(named.id, name),
      () => [`“${named.name}” is now “${name.trim()}”. `, UNDO, "."],
    );
    if (outcome.ok) return true;
    focusOn(".tn-ink");
    return false;
  };
  useEffect(() => {
    draftRef.current = named
      ? {
          keep,
          drop: () => {
            stop();
            return true;
          },
        }
      : null;
  });
  useEffect(
    () => () => {
      draftRef.current = null;
    },
    [draftRef],
  );
  if (galaxies.length === 0 && !answer) return null;
  return (
    <div className="tn-galaxies" ref={box}>
      {galaxies.map((g) => {
        const count = sky.filter((goal) => goal.galaxyIds?.includes(g.id)).length;
        const stars = `${low(count)} ${plural(count, "star")}`;
        return (
          <p className="tn-more" key={g.id}>
            {named?.id === g.id ? (
              <>
                “
                <Ink
                  name="Name of the galaxy"
                  value={g.name}
                  isWrong={wrong !== null}
                  onChange={(written) => {
                    setName(written);
                    onWrong(null);
                  }}
                  onKeep={() => {
                    if (keep()) stop();
                  }}
                />
                ”
              </>
            ) : (
              <Word
                kind="value"
                id={g.id}
                onPress={() => {
                  if (!keep()) return;
                  setNamed(g);
                  setName(g.name);
                  onWrong(null);
                }}
              >
                {g.name}
              </Word>
            )}
            {` is a galaxy of ${stars}. `}
            <Word
              kind="deed"
              about={g.name}
              onPress={() => {
                if (!keep()) return;
                setNamed(null);
                const { name: gone } = session.getState().galaxies.find(({ id }) => id === g.id)!; // it may just have changed
                if (
                  change(
                    null,
                    () => session.removeGalaxy(g.id),
                    () => [
                      `“${gone}” is gone. ${count === 0 ? "" : count === 1 ? "Its star stays. " : `Its ${stars} stay. `}`,
                      UNDO,
                      ".",
                    ],
                  ).ok
                )
                  focusOn("[data-answer]");
              }}
            >
              <Mark of="cross" />
              Let it go
            </Word>
            .
          </p>
        );
      })}
      <Wrong said={wrong} hands={hands} onDrop={named !== null && stop} />
      <p className="tn-more tn-after" role="status" data-answer tabIndex={-1}>
        {answer && <Say said={withUndo(answer)} hands={hands} />}
      </p>
    </div>
  );
}
