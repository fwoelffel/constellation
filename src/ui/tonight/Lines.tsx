// Stars in a list, wherever they are listed: a line each, and one to write the next.
import { useEffect, useRef, useState, type RefObject } from "react";
import type { SkySession, SkyState } from "@/application/sky-session";
import { dueStatusOf, progressOf, type Goal, type GoalId, type Sky } from "@/domain/goal";
import { t } from "../language";
import type { Change, Draft, WritingProps } from "./pages";
import { sayAdded, sayDay, statusLine } from "./words";
import { readLine } from "./written";

/** The star of a line: a press lights it, or puts it out. A failed one is tried again on its page. */
function Check({ sky, goal, onMark }: { sky: Sky; goal: Goal; onMark(goal: Goal): void }) {
  const isMain = goal.parentIds.length === 0;
  const { done, total } = progressOf(sky, goal.id);
  const star = (
    <svg viewBox="-22 -22 44 44" aria-hidden="true">
      {goal.failed ? (
        <circle r="5" className="tn-ember" />
      ) : goal.done ? (
        <path
          transform={isMain ? "scale(1.5)" : undefined}
          d="M0-11.500Q1.100-1.100 9.200 0Q1.100 1.100 0 11.500Q-1.100 1.100-9.200 0Q-1.100-1.100 0-11.500z"
        />
      ) : (
        <>
          <circle r={isMain ? 8 : 6.4} className="tn-ring" />
          {isMain && <circle r="12" className="tn-ring tn-ring-main" />}
          {done > 0 && <circle r={isMain ? 5 : 4} className="tn-dawn" opacity={0.25 + (done / total) * 0.4} />}
        </>
      )}
    </svg>
  );
  if (goal.failed) return <span className="tn-check">{star}</span>;
  return (
    <button
      type="button"
      role="checkbox"
      className="tn-check"
      aria-checked={goal.done}
      aria-label={goal.title}
      onClick={(event) => {
        event.currentTarget.focus(); // Safari does not give it to what is clicked
        onMark(goal);
      }}
    >
      {star}
    </button>
  );
}

type LineProps = {
  state: SkyState;
  goal: Goal;
  note?: string | undefined; // what it helps
  id?: string | undefined;
  open: GoalId | null;
  onOpen(id: GoalId): void;
  onMark(goal: Goal): void;
};
/** Its star, its title, and only the date that matters. */
export function Line({ state: { sky, today }, goal, note, id, open, onOpen, onMark }: LineProps) {
  const when = statusLine(goal, today);
  return (
    <div className="tn-line" data-done={goal.done || undefined} data-open={open === goal.id || undefined}>
      <Check sky={sky} goal={goal} onMark={onMark} />
      <button
        type="button"
        id={id}
        data-word={`line ${goal.id}`}
        aria-current={open === goal.id || undefined}
        onClick={(event) => {
          event.currentTarget.focus();
          onOpen(goal.id);
        }}
      >
        <span>{goal.title}</span> {when && <small data-status={dueStatusOf(sky, goal.id, today)}>{when}</small>}{" "}
        {note && <small>{note}</small>}
      </button>
    </div>
  );
}

type WriteProps = Pick<WritingProps, "onWritten"> & {
  session: SkySession;
  state: SkyState;
  change: Change;
  draftRef: RefObject<Draft | null>;
  isWrong: boolean;
  onWrong(said: null): void;
};
/** Star after star, in one line: "Learn to sail by 20 August", then Enter. */
export function WriteLine({ session, state: { today }, change, draftRef, isWrong, onWrong, onWritten }: WriteProps) {
  const [text, setText] = useState("");
  const [isRefused, setRefused] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const { title, due } = readLine(text, today);
  const put = () => {
    if (title === "") return true;
    const outcome = change(
      null,
      () => session.addGoal({ title, due, parentId: null }),
      (before, after, id) => sayAdded(before, after, after.find((g) => g.id === id)!),
    );
    setRefused(!outcome.ok);
    if (!outcome.ok) {
      field.current!.focus();
      return false;
    }
    onWritten({ id: outcome.value, title, due: due ?? "", serves: "" });
    setText("");
    return true;
  };
  const drop = () => {
    if (text === "" || document.activeElement !== field.current) return false;
    setText("");
    onWrong(null);
    return true;
  };
  useEffect(() => {
    draftRef.current = { keep: put, drop };
  });
  useEffect(
    () => () => {
      draftRef.current = null;
    },
    [draftRef],
  );
  const isInvalid = isWrong && isRefused;
  return (
    <form
      className="tn-line"
      onSubmit={(event) => {
        event.preventDefault();
        put();
      }}
    >
      <svg className="tn-check" viewBox="-22 -22 44 44" aria-hidden="true">
        <circle r="8" className="tn-open" />
      </svg>
      <input
        ref={field}
        value={text}
        aria-label={t("tonight.wish.title")}
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? "tn-wrong" : undefined}
        placeholder={t("tonight.index.write")}
        enterKeyHint="done"
        onChange={(event) => {
          setText(event.target.value);
          onWrong(null);
        }}
      />
      {due && <small role="status">{sayDay(due, today)}</small>}
      {title && (
        <button type="submit" className="tn-do">
          {t("common.add")}
        </button>
      )}
    </form>
  );
}
