// New stars, written one after the other.
import { useEffect, useRef, useState } from "react";
import { isDay, type Goal } from "@/domain/goal";
import { DayLine, isWholeDay } from "./DayLine";
import { withUndo, type PageProps, type WritingProps, type Written } from "./pages";
import { Ink, Mark, Path, Pick, Say, Word, Wrong, type Hands } from "./sentence";
import { sayAdded, sayDay, sayRefusal, UNDO } from "./words";

type WishProps = PageProps & WritingProps & { isFirst: boolean; lost: readonly Written[]; onClose(): void };
/** Star after star, over the whole sky: each one joins it, and the field is ready for the next. */
export function Wish({
  session,
  state: { sky, today },
  hands,
  change,
  draftRef,
  answer,
  wrong,
  onWrong,
  isFirst,
  lost,
  setLost,
  onWritten,
  onClose,
}: WishProps) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [wanted, setServes] = useState("");
  const serves = sky.find((g) => g.id === wanted); // it may have left since
  const [inks, setInks] = useState(0);
  const [wantedDay, setDating] = useState<Goal | "new" | null>(null); // whose calendar is open
  const dating = wantedDay === "new" || sky.some((g) => g.id === wantedDay?.id) ? wantedDay : null;
  const [date, setDate] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const day = useRef<HTMLInputElement>(null);
  const focusOn = (place: string) =>
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(place)?.focus({ preventScroll: true }));
  /** What is refused stays where it is written. */
  const stay = (place: string) => {
    focusOn(place);
    return false;
  };
  const write = (words: string, on: string, parent: string) => {
    setTitle(words);
    setDue(on);
    setServes(parent);
    setInks((n) => n + 1);
  };
  const empty = () => write("", "", "");
  /** The first of the lost stars, back in the sentence once it is free. */
  const [restored, setRestored] = useState<Written | null>(null);
  if (restored && !lost.includes(restored)) {
    setRestored(null); // it was in the sky after all
    if (title === restored.title && due === restored.due && wanted === restored.serves) empty();
  } else if (!restored && lost[0] && title === "") {
    setRestored(lost[0]);
    write(lost[0].title, lost[0].due, lost[0].serves);
  }
  /** Written again, or given up. */
  const settle = () => {
    empty();
    setRestored(null);
    setLost((stars) => stars.filter((star) => star !== restored));
  };

  const put = (on = due): boolean => {
    const outcome = change(
      null,
      () => session.addGoal({ title, due: on || null, parentId: serves?.id ?? null }),
      (before, after, id) =>
        sayAdded(
          before,
          after,
          after.find((g) => g.id === id)!,
        ),
    );
    if (!outcome.ok) return stay(".tn-ink");
    settle();
    onWritten({ id: outcome.value, title, due: on, serves: wanted });
    return true;
  };
  const closeDay = () => {
    setDating(null);
    onWrong(null);
    focusOn(dating === "new" ? "[data-word=day]" : ".tn-ink");
  };
  /** The day of the calendar that is open; a refused one stays there. */
  const keepDay = (written = date): boolean => {
    if (!isWholeDay(day.current, written)) {
      onWrong(sayRefusal("DUE_INVALID", sky, today));
      return stay("input");
    }
    if (dating === "new") setDue(written);
    else if (dating && written !== (dating.due ?? "")) {
      const outcome = change(
        dating.id,
        () => session.editGoal(dating.id, { due: written || null }),
        (_, after) => [
          after.find((g) => g.id === dating.id)!,
          written ? ` is for ${sayDay(written, today)}. ` : " has no date. ",
          UNDO,
          ".",
        ],
      );
      if (!outcome.ok) return stay("input");
    }
    setDating(null);
    onWrong(null);
    return true;
  };
  const finishDay = (written?: string) => {
    if (keepDay(written)) closeDay();
  };
  const openDay = (whose: Goal | "new") => {
    const isSame = dating === "new" || whose === "new" ? dating === whose : dating?.id === whose.id;
    if (isSame) return day.current?.focus({ preventScroll: true });
    if (dating && !keepDay()) return;
    setDating(whose);
    setDate(whose === "new" ? due : (whose.due ?? ""));
  };
  /** The star, with the day still in the calendar if it is its own. */
  const putAll = () => (!dating || keepDay()) && put(dating === "new" ? date : due);
  const drop = () => {
    if (dating) closeDay();
    else if (title.trim() !== "") {
      settle();
      onWrong(null);
      focusOn(".tn-ink");
    } else return false;
    return true;
  };
  useEffect(() => {
    draftRef.current = {
      keep: () => (title.trim() === "" ? !dating || keepDay() : putAll()),
      drop,
      star: !restored && title.trim() !== "" && { id: null, title, due, serves: wanted },
    };
  });
  useEffect(
    () => () => {
      const star = draftRef.current?.star;
      if (star) setLost((stars) => [...stars, star]);
      draftRef.current = null;
    },
    [draftRef, setLost],
  );

  const mine: Hands = {
    ...hands,
    onSet: (blank) => {
      if (blank.set !== "due") return hands.onSet(blank);
      openDay(blank.goal);
    },
  };
  const shown = dating === "new" && isDay(date) ? date : due;
  const isWrong = wrong !== null;
  return (
    <div className="tn-story" role="group" aria-label="New star" ref={box}>
      <p className="tn-more tn-after" role="status">
        {answer && <Say said={withUndo(answer)} hands={mine} />}
      </p>
      <p className="tn-say">
        {sky.length === 0 && "This is your sky, and it is still dark. Each star in it will be something you want to do. "}
        {sky.length === 0 ? "A first star: " : answer?.canUndo ? "And then? " : "A new star: "}
        “
        <Ink
          key={inks}
          name="New star"
          value={title}
          hint={answer?.canUndo ? "another star" : "what you want to do"}
          isWrong={isWrong && !dating}
          onChange={(written) => {
            setTitle(written);
            onWrong(null);
          }}
          onKeep={putAll}
        />
        ”, for{" "}
        <Word kind="value" id="day" isHeld={dating === "new"} onPress={() => openDay("new")}>
          {shown ? sayDay(shown, today) : "some day"}
        </Word>
        {sky.length > 0 && (
          <>
            , serving{" "}
            <Pick
              value={serves?.id ?? ""}
              words={serves ? `“${serves.title}”` : "no other star"}
              options={[["", "no other star"], ...sky.map((g) => [g.id, g.title] as const)]}
              onPick={setServes}
            />
          </>
        )}
        .
      </p>
      <Wrong
        said={wrong}
        hands={mine}
        onDrop={(dating !== null || title.trim() !== "") && drop}
        drop={dating ? undefined : "Give it up"}
      />
      {dating ? (
        <DayLine
          key={dating === "new" ? "new" : dating.id}
          field={day}
          name={dating === "new" ? "Its day" : `The day of ${dating.title}`}
          value={date}
          none="No date"
          isWrong={isWrong}
          onChange={(written) => {
            setDate(written);
            onWrong(null);
          }}
          onKeep={() => finishDay()}
          onNone={() => finishDay("")}
        />
      ) : (
        <div className="tn-acts">
          <button type="button" className="tn-light" onClick={() => put()}>
            <Mark of="ring" />
            Put it in the sky
          </button>
          {sky.length > 0 && (
            <Path to={isFirst ? "on" : "back"} onPress={onClose}>
              {isFirst ? "That is all for tonight" : "Back to the sky"}
            </Path>
          )}
        </div>
      )}
    </div>
  );
}
