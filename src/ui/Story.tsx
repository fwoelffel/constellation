// One star, told in sentences whose underlined words can be changed where they stand.
import { Fragment, useEffect, useRef, useState } from "react";
import type { Galaxy, GalaxyId } from "@/domain/galaxy";
import { isDay, type Goal, type GoalId } from "@/domain/goal";
import { quote, t } from "./language";
import { DayLine, isUnasked, isWholeDay } from "./DayLine";
import { lightOn, useOnceShown, withDraft, type PageProps, type WritingProps } from "./pages";
import { Ink, Mark, Path, Pick, Say, Word, Wrong, type Hands } from "./sentence";
import {
  isAlone,
  low,
  markFailed,
  others,
  sayCould,
  sayDay,
  sayHelping,
  sayLinkRefusal,
  sayLinks,
  sayRefusal,
  sayStar,
  sayTurned,
  sayUnlinked,
  starOf,
  tell,
  type Edit,
  type Told,
} from "./words";

type StoryProps = PageProps &
  WritingProps & {
    goal: Goal;
    start: Edit | null;
    back: string;
    galaxy: Galaxy | null; // the one on screen; null: the whole sky
    onGalaxy(id: GalaxyId | null): void;
    foundOf(goal: Goal): string; // what it brings to the valley on screen
    onClose(): void;
  };
export function Story({
  session,
  state: { sky, today, galaxies },
  hands,
  change,
  draftRef,
  answer,
  wrong,
  onWrong,
  setLost,
  onWritten,
  goal,
  start,
  back,
  galaxy,
  onGalaxy,
  foundOf,
  onClose,
}: StoryProps) {
  const { id } = goal;
  const toLookAt = galaxies.filter((g) => goal.galaxyIds?.includes(g.id) && g.id !== galaxy?.id);
  const isDark = !goal.done && !goal.failed;
  // A dark star may still have the day it was once lit: it does not say when it will light up.
  const valueOf = (what: Edit | "leaving" | null) =>
    (what === "title"
      ? goal.title
      : what === "due"
        ? goal.due
        : what === "on"
          ? (goal.checkOn ?? (isDark ? "" : goal.doneOn))
          : "") ?? "";
  const [editing, setEditing] = useState<Edit | "leaving" | null>(start);
  const [value, setValue] = useState(() => valueOf(start));
  const [found, setFound] = useState(value); // what was there when it was opened: another tab may change it meanwhile
  const [inks, setInks] = useState(0); // each star added opens a new field
  const [isNamingGalaxy, setNamingGalaxy] = useState(galaxies.length === 0);
  const [isUnfolded, setUnfolded] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const day = useRef<HTMLInputElement>(null);
  const onceShown = useOnceShown();
  const focusOn = (...places: string[]) =>
    onceShown(() =>
      places
        .map((place) => box.current?.querySelector<HTMLElement>(place))
        .find(Boolean)
        ?.focus({ preventScroll: true }),
    );
  useEffect(() => {
    if (!start) box.current!.querySelector("h2")!.focus({ preventScroll: true });
  }, [start]);

  /** The focus goes back to the word that was opened. */
  const stop = () => {
    setEditing(null);
    onWrong(null);
    focusOn(`[data-word="${editing}"]`, "h2");
  };
  const parents = sky.filter((g) => goal.parentIds.includes(g.id));
  const children = sky.filter((g) => g.parentIds.includes(id));

  /** What is refused stays where it is written. */
  const stay = () => {
    focusOn("input, .tn-ink", "h2");
    return false;
  };
  const isDate = editing === "due" || editing === "on";
  /** Keeps what is written, if anything is new. */
  const keep = (written = value): boolean => {
    if (isDate && !isWholeDay(day.current, written)) {
      onWrong(sayRefusal("DUE_INVALID", sky, today));
      return stay();
    }
    if (written === found || (!isDate && editing !== "title" && !written.trim())) return true;
    const outcome =
      editing === "helpers"
        ? change(
            null,
            () => session.addGoal({ title: written, due: null, parentId: id }),
            (before, after, added) => {
              onWritten({ id: added, title: written, due: "", serves: id });
              return sayHelping(
                before,
                after,
                after.find((g) => g.id === added)!,
              );
            },
          )
        : editing === "galaxies"
          ? change(
              id,
              () => {
                const added = session.addGalaxy(written);
                return added.ok ? session.setGalaxies(id, [...(goal.galaxyIds ?? []), added.value]) : added;
              },
              () => [],
            )
          : change(
              id,
              () =>
                editing === "title"
                  ? session.editGoal(id, { title: written })
                  : editing === "due"
                    ? session.editGoal(id, { due: written || null })
                    : written && written <= today && !goal.done && !goal.failed
                      ? lightOn(session, goal, written)
                      : session.setDoneOn(id, written || null),
              (before, after) => sayTurned(before, after, id),
            );
    return outcome.ok || stay();
  };
  /** The same, on the way elsewhere. */
  const keepOnLeaving = () => keep(isDate && isUnasked(found, value, today) ? found : value);
  const finish = (written?: string) => {
    if (keep(written)) stop();
  };
  /** Star after star, in the same sentence; nothing written ends the series. */
  const next = () => {
    if (!value.trim()) return stop();
    if (!keep()) return;
    setValue("");
    setInks(inks + 1);
  };
  useEffect(() => {
    draftRef.current = editing && {
      keep: () => {
        if (!keepOnLeaving()) return false;
        setEditing(null);
        return true;
      },
      drop: () => {
        stop();
        return true;
      },
      star: editing === "helpers" && value.trim() !== "" && { id: null, title: value, due: "", serves: id },
    };
  });
  useEffect(
    () => () => {
      const draft = draftRef.current;
      setLost((stars) => withDraft(stars, draft));
      draftRef.current = null;
    },
    [draftRef, setLost],
  );
  // A phone may close a hidden page for good: the title is kept, and its field stays open.
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden" && editing === "title" && keep()) setFound(value);
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => document.removeEventListener("visibilitychange", onHidden);
  });
  const edit = (what: Edit | "leaving") => {
    if (editing === what || (editing && !keepOnLeaving())) return;
    setEditing(what);
    setValue(valueOf(what));
    setFound(valueOf(what));
    setNamingGalaxy(galaxies.length === 0);
    onWrong(null);
    if (what === "serves" || what === "galaxies") focusOn(".tn-ink, select");
    if (what === "leaving") focusOn(".tn-path"); // the safe answer
  };
  const mine: Hands = {
    ...hands,
    onSet: (blank) => (blank.goal.id === id ? edit(blank.set) : hands.onSet(blank)),
  };
  /** The words of a refusal repair what a day ran into: that day is given up, or it would be refused again. */
  const giveUp = () => {
    if (!isDate) return;
    setEditing(null);
    draftRef.current = null;
  };
  const repair: Hands = {
    ...hands,
    onOpen: (at) => {
      giveUp();
      hands.onOpen(at);
    },
    onSet: (blank) => {
      giveUp();
      hands.onSet(blank);
    },
    onDeed: (deed) => {
      giveUp();
      hands.onDeed(deed);
    },
  };
  const onWrite = (written: string) => {
    setValue(written);
    onWrong(null);
  };
  const isWrong = wrong !== null;
  const onlyWithAll = t("page.onlyWithAll");
  const onceTheyDo = t("page.onceTheyDo");
  const mistake = <Wrong said={wrong} hands={repair} onDrop={editing !== null && stop} />;

  if (editing === "leaving") {
    const kept = parents.length + children.length;
    return (
      <div className="tn-story" ref={box}>
        <h2 className="tn-say" tabIndex={-1}>
          {t("takeOut.ask", { title: goal.title })}
        </h2>
        <p className="tn-more">
          {kept > 0 &&
            `${t("takeOut.kept", { count: kept, number: low(kept), star: quote([...parents, ...children][0]!.title) })} `}
          {!goal.failed && !goal.done && <Say said={tell("takeOut.instead", { fail: markFailed(goal) })} hands={mine} />}
        </p>
        <div className="tn-acts">
          <Path to="back" onPress={stop}>
            {t("takeOut.keep")}
          </Path>
          <Word kind="deed" about={goal.title} onPress={() => hands.onDeed({ do: "out", goal, words: "" })}>
            <Mark of="cross" />
            {t("deed.out")}
          </Word>
        </div>
      </div>
    );
  }

  // While a link is chosen, only its own sentence is left.
  if (editing === "serves" || editing === "helpers" || editing === "galaxies") {
    const within = galaxies.filter((g) => goal.galaxyIds?.includes(g.id));
    const linked = editing === "serves" ? parents : children;
    const link = (other: GoalId) => {
      const [parentId, childId] = editing === "serves" ? [other, id] : [id, other];
      const starAt = (at: GoalId) => sky.find((g) => g.id === at)!;
      const outcome = change(
        id,
        () => session.linkGoals(parentId, childId),
        (before, after) => sayTurned(before, after, id),
      );
      if (outcome.ok) focusOn("h2");
      else onWrong(sayLinkRefusal(outcome.error, sky, today, starAt(parentId), starAt(childId)));
    };
    const putIn = (galaxyIds: readonly string[]) => {
      change(
        id,
        () => session.setGalaxies(id, galaxyIds),
        () => [],
      );
      focusOn("h2");
    };
    const strangers = sky.filter((g) => g.id !== id && !linked.includes(g)).map((g) => [g.id, g.title] as const);
    const elsewhere = galaxies.filter((g) => !within.includes(g)).map((g) => [g.id, g.name] as const);
    // Of a long list, the last ones: the others are unlinked from their own page.
    const [hidden, shown] = [linked.slice(0, -4), linked.slice(-4)];
    const cut = (other: Goal) => {
      const [child, parent] = editing === "serves" ? [goal, other] : [other, goal];
      change(
        null,
        () => session.unlinkGoals(parent.id, child.id),
        (before, after) => sayUnlinked(before, after, child, parent),
      );
      focusOn("h2");
    };
    const ink = (name: string, hint: string) => (
      <>
        {t("quotes.open")}
        <Ink
          key={inks}
          name={name}
          hint={hint}
          isWrong={isWrong}
          onChange={onWrite}
          onKeep={editing === "helpers" ? next : () => finish()}
        />
        {t("quotes.close")}
      </>
    );
    return (
      <div className="tn-story" ref={box}>
        <h2 className="tn-say" tabIndex={-1}>
          {quote(goal.title)}{" "}
          {t(
            editing === "serves"
              ? "links.serves"
              : editing === "helpers"
                ? "links.helped"
                : "links.belongs",
          )}{" "}
          {editing === "galaxies" ? (
            within.map((g) => (
              <span key={g.id}>
                {g.name}{" "}
                <span className="tn-whole">
                  (
                  <Word
                    kind="deed"
                    about={g.name}
                    onPress={() => putIn(within.filter((other) => other !== g).map((other) => other.id))}
                  >
                    <Mark of="cross" />
                    {t("links.leave")}
                  </Word>
                  ),
                </span>{" "}
              </span>
            ))
          ) : (
            <>
              {hidden.length > 0 && (
                <>
                  <Say
                    said={[{ fold: others(hidden.length), goals: hidden }]}
                    hands={hands}
                  />
                  ,{" "}
                </>
              )}
              {shown.map((other) => (
                <span key={other.id}>
                  <Say said={[other]} hands={hands} />{" "}
                  <span className="tn-whole">
                    (
                    <Word kind="deed" about={other.title} onPress={() => cut(other)}>
                      <Mark of="cross" />
                      {t("links.unlink")}
                    </Word>
                    ),
                  </span>{" "}
                </span>
              ))}
            </>
          )}
          {(editing === "galaxies" ? within : linked).length > 0 && `${t("common.and")} `}
          {editing === "helpers" ? (
            ink(t("links.helperName"), t("blank.newStar"))
          ) : editing === "serves" ? (
            <Pick
              words={linked.length > 0 ? t("blank.anotherStar") : t("blank.starToChoose")}
              options={strangers} onPick={link} />
          ) : isNamingGalaxy ? (
            ink(t("galaxy.name"), t("blank.newGalaxy"))
          ) : (
            <Pick
              words={
                within.length > 0 ? t("blank.anotherGalaxy") : t("blank.galaxyToChoose")
              }
              options={[...elsewhere, ["", t("blank.newOne")]]}
              value="?"
              onPick={(other) => (other ? putIn([...within.map((g) => g.id), other]) : setNamingGalaxy(true))}
            />
          )}
          .
        </h2>
        {mistake}
        {editing === "helpers" && strangers.length > 0 && (
          <p className="tn-more">
            {t("links.enter")}{" "}
            <Pick words={t("blank.starThere")} options={strangers} onPick={link} />.
          </p>
        )}
        <p className="tn-more tn-after" role="status">
          {answer && <Say said={answer.said} hands={hands} />}
        </p>
        <div className="tn-acts">
          <Path to="back" onPress={() => finish()}>
            {t("page.done")}
          </Path>
        </div>
      </div>
    );
  }

  const isDated = (due: string | null) => due !== null && isDay(due);
  const dayWord = (due: string | null) =>
    ({ set: "due", goal, words: due && isDay(due) ? sayDay(due, today) : t("blank.undated") }) as const;
  // The sentence already says the day being chosen.
  const heading = ((): Told => {
    if (editing === "due") {
      if (!isDark || goal.checkOn)
        return tell(
          isDark
            ? isDated(value) ? "page.is" : "page.isUndated"
            : isDated(value) ? "page.was" : "page.wasUndated",
          { star: goal, day: dayWord(value) },
        );
      return sayStar(sky, { ...goal, due: isDay(value) ? value : null }, today, foundOf, true);
    }
    if (editing === "on") {
      if (goal.failed || (goal.done && !(value > today)))
        return sayStar(sky, { ...goal, doneOn: isDay(value) ? value : undefined } as Goal, today, foundOf, true);
      if (value && value <= today) return sayStar(sky, { ...goal, done: true, doneOn: value }, today, foundOf, true);
      return tell("itself", {
        star: goal,
        day: { set: "on", goal, words: isDay(value) ? sayDay(value, today) : t("blank.dayToChoose") },
      });
    }
    if (editing) return sayStar(sky, goal, today, foundOf, true);
    if (answer?.about !== id) return sayStar(sky, goal, today, foundOf);
    // An answer that leaves the star out only tells what turned with it.
    return answer.said.some((part) => starOf(part)?.id === id) ? answer.said : [...sayStar(sky, goal, today, foundOf), " ", ...answer.said];
  })();
  // About another star, the answer takes the place of what was said of it.
  const aside = answer && answer.about !== id ? answer.said : null;

  return (
    <div className="tn-story" ref={box}>
      <h2 className="tn-say" tabIndex={-1} data-answer={(!editing && answer?.about === id) || undefined}>
        <Say
          said={heading}
          hands={mine}
          self={id}
          held={editing}
          title={
            editing === "title" ? (
              <Ink
                name={t("goal.title")}
                hint={t("blank.title")}
                value={goal.title}
                isWrong={isWrong}
                onChange={onWrite}
                onKeep={() => finish()}
              />
            ) : undefined
          }
        />
      </h2>
      {mistake}
      {editing === "title" ? (
        <div className="tn-acts">
          <button type="button" className="tn-do" onClick={() => finish()}>
            {t("page.title")}
          </button>
        </div>
      ) : editing ? (
        <DayLine
          key={editing}
          field={day}
          name={
            editing === "due"
              ? t("page.day")
              : goal.failed
                ? t("page.dayFailed")
                : t("page.dayLit")
          }
          value={value}
          max={goal.failed ? today : undefined}
          none={editing === "on" ? t("page.noDay") : t("page.noDateButton")}
          isWrong={isWrong}
          onChange={onWrite}
          onKeep={() => finish()}
          onNone={() => finish("")}
        />
      ) : (
        <>
          {aside && (
            <p className="tn-more tn-after" data-answer tabIndex={-1}>
              <Say said={aside} hands={mine} self={id} />
            </p>
          )}
          <p className="tn-more">
            <Say said={sayLinks(sky, goal, galaxies, today)} hands={mine} self={id} />
            {toLookAt.map((g, i) => (
              <Fragment key={g.id}>
                {i === 0 ? " " : i === toLookAt.length - 1 ? ` ${t("or")} ` : ", "}
                <Word kind="deed" about={g.name} onPress={() => onGalaxy(g.id)}>
                  {i === 0 ? t("galaxy.only", { name: g.name }) : g.name}
                </Word>
                {i === toLookAt.length - 1 && "."}
              </Fragment>
            ))}
            {galaxy && (
              <>
                {" "}
                <Word kind="deed" about={galaxy.name} onPress={() => onGalaxy(null)}>
                  {t("galaxy.leave")}
                </Word>
                .
              </>
            )}
          </p>
          {isUnfolded && (
            <p className="tn-more" data-rest tabIndex={-1}>
              <Say
                hands={mine}
                self={id}
                said={
                  isDark && !goal.checkOn
                    ? tell("page.canLightItself", { day: { set: "on", goal, words: t("blank.dayToCome") } })
                    : goal.due || goal.checkOn
                      ? tell(
                          isDark
                            ? isDated(goal.due) ? "page.itIs" : "page.itIsUndated"
                            : isDated(goal.due) ? "page.itWas" : "page.itWasUndated",
                          { day: dayWord(goal.due) },
                        )
                      : []
                }
              />{" "}
              {!isAlone(sky, goal) && (
                <>
                  <Say said={sayCould(sky, goal)} hands={mine} self={id} />{" "}
                </>
              )}
              {children.length > 0 && (
                <>
                  {t("page.lightsUp")}{" "}
                  <Pick
                    words={goal.synced ? onlyWithAll : onceTheyDo}
                    value={goal.synced ? "synced" : "free"}
                    options={[
                      ["free", onceTheyDo],
                      ["synced", onlyWithAll],
                    ]}
                    onPick={(type) => {
                      change(
                        id,
                        () => session.setSynced(id, type === "synced"),
                        (before, after) => sayTurned(before, after, id),
                      );
                    }}
                  />
                  .{" "}
                </>
              )}
              <Word kind="deed" id="leaving" about={goal.title} onPress={() => edit("leaving")}>
                <Mark of="cross" />
                {t("deed.out")}
              </Word>
              .
            </p>
          )}
          <div className="tn-acts">
            <Path to="back" onPress={onClose}>
              {back}
            </Path>
            {!isUnfolded && (
              <Path
                to="down"
                onPress={() => {
                  setUnfolded(true);
                  onceShown(() => {
                    const rest = box.current?.querySelector<HTMLElement>("[data-rest]"); // gone, if its page was closed at once
                    rest?.focus({ preventScroll: true });
                    rest?.scrollIntoView({ block: "nearest" });
                  });
                }}
              >
                {t("page.more")}
              </Path>
            )}
          </div>
        </>
      )}
    </div>
  );
}
