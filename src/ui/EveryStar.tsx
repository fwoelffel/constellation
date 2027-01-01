// Every star in writing, and the galaxies.
import { useEffect, useRef, useState, type RefObject } from "react";
import type { SkyFormat } from "@/application/ports";
import type { Galaxy, GalaxyId } from "@/domain/galaxy";
import type { Goal, GoalId, Sky } from "@/domain/goal";
import { t } from "./language";
import type { Plan } from "./layout";
import { Line, WriteLine } from "./Lines";
import { useOnceShown, type Draft, type PageProps, type WritingProps } from "./pages";
import { Ink, Mark, Path, Say, Word, Wrong } from "./sentence";
import { Trouble } from "./Trouble";
import { sayRefusal, stars, tell, type Told } from "./words";

type EveryStarProps = Omit<PageProps, "draftRef"> &
  Pick<WritingProps, "onWritten"> & {
    drafts: Readonly<Record<"name" | "line", RefObject<Draft | null>>>;
    file: SkyFormat;
    plan: Plan;
    shown: Sky; // all of it, or the one of a galaxy
    galaxy: Galaxy | null;
    onGalaxy(id: GalaxyId | null): void;
    isBeside: boolean; // the sky stays in view, and answers there
    open: GoalId | null;
    at: Readonly<{ id: GoalId | null }> | null; // the line to go to; null when nobody asked for the page
    isHeld: boolean;
    onHold(held: boolean): void;
    onMark(goal: Goal): void;
    onSpeak(): void;
    onClose(): void;
  };
/** The whole sky on one page: what helps a goal is written under it, at the end of a link, and nothing is hidden. */
export function EveryStar({
  plan,
  shown: sky,
  galaxy,
  onGalaxy,
  file,
  isBeside,
  open,
  at,
  isHeld,
  onHold,
  onMark,
  onSpeak,
  onClose,
  onWritten,
  drafts,
  ...page
}: EveryStarProps) {
  const { session, state, hands, change, answer, wrong, onWrong } = page;
  useEffect(() => {
    if (!at) return;
    const star = document.getElementById(`tn-row-${at.id}`);
    star?.scrollIntoView({ block: "center" });
    (star || document.querySelector<HTMLElement>(".tn-index .tn-path"))?.focus({ preventScroll: true });
  }, [at]);
  useEffect(() => {
    if (open) document.getElementById(`tn-row-${open}`)?.scrollIntoView({ block: "nearest" });
  }, [open]);
  const branch = (goal: Goal, parentId: GoalId | null, trail: readonly GoalId[]) => {
    const kids = sky.filter((g) => g.parentIds.includes(goal.id) && !trail.includes(g.id));
    const parentIds = state.sky.find(({ id }) => id === goal.id)?.parentIds ?? [];
    const also = state.sky.filter((g) => parentIds.includes(g.id) && g.id !== parentId);
    return (
      <>
        <div className="tn-node" data-kids={kids.length === 0 ? undefined : kids.some((g) => g.done) ? "lit" : "dark"}>
          <Line
            state={state}
            goal={goal}
            id={parentId === (goal.parentIds[0] ?? null) ? `tn-row-${goal.id}` : undefined}
            note={also.length > 0 ? t("index.alsoServes", { titles: also.map((g) => g.title).join(", ") }) : undefined}
            open={open}
            onOpen={hands.onOpen}
            onMark={onMark}
          />
        </div>
        {kids.length > 0 && (
          <ul>
            {kids.map((kid, i) => (
              // The light runs along the trunk as far down as a lit star.
              <li
                key={kid.id}
                data-lit={kid.done || undefined}
                data-trunk={kids.slice(i).some((g) => g.done) || undefined}
                data-on={kids.slice(i + 1).some((g) => g.done) || undefined}
              >
                {branch(kid, goal.id, [...trail, goal.id])}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  };
  const done = sky.filter((g) => g.done).length;
  return (
    <section
      className="tn-index"
      {...(!isBeside && { role: "dialog", "aria-modal": true })}
      aria-labelledby="tn-index-title"
    >
      <div className="tn-index-top">
        <h2 id="tn-index-title">
          {galaxy
            ? t("galaxy.title", { name: galaxy.name, count: done, total: sky.length })
            : t("index.title", { count: done, total: sky.length })}
        </h2>
        <Path to="back" onPress={onClose}>
          {t("visit.backToSky")}
        </Path>
      </div>
      {!isBeside && <Trouble state={state} file={file} />}
      <ul className="tn-index-list">
        {plan.stops.map(({ root }) => (
          <li key={root.id}>{branch(root, null, [])}</li>
        ))}
        <li>
          <WriteLine
            session={session}
            state={state}
            change={change}
            draftRef={drafts.line}
            isWrong={wrong !== null}
            onWrong={onWrong}
            onWritten={onWritten}
          />
        </li>
      </ul>
      <Galaxies {...page} galaxy={galaxy} onGalaxy={onGalaxy} draftRef={drafts.name} onSpeak={onSpeak} />
      <button type="button" className="tn-do" onClick={() => onHold(!isHeld)}>
        {t(isHeld ? "index.letMove" : "index.holdStill")}
      </button>
      {!isBeside && (
        <div className="tn-index-said">
          <p role="status" data-answer={answer !== null || undefined} tabIndex={-1}>
            {answer && <Say said={answer.said} hands={hands} />}
          </p>
          <Wrong said={wrong} hands={hands} />
        </div>
      )}
    </section>
  );
}

/** Each galaxy in a sentence: it can be looked at alone. Once its name is pressed, it can be renamed or, once asked twice, let go without its stars. */
function Galaxies({
  session,
  state,
  hands,
  change,
  draftRef,
  onWrong,
  onSpeak,
  galaxy,
  onGalaxy,
}: PageProps & Pick<EveryStarProps, "galaxy" | "onGalaxy" | "onSpeak">) {
  const { sky, today, galaxies } = state;
  const [named, setNamed] = useState<Galaxy | null>(null); // as it was when its name was opened
  if (named && !galaxies.some((g) => g.id === named.id)) setNamed(null); // gone in another tab, with its field
  const [name, setName] = useState("");
  const [isLeaving, setLeaving] = useState(false); // asked whether to delete it, in place of its name
  const [refusal, setRefusal] = useState<Told | null>(null); // of this name: said here, not over the sky
  const box = useRef<HTMLDivElement>(null);
  const onceShown = useOnceShown();
  const focusOn = (place: string) => onceShown(() => box.current?.querySelector<HTMLElement>(place)?.focus());
  const stop = () => {
    setNamed(null);
    setRefusal(null);
    focusOn(`[data-word="${named?.id}"]`);
  };
  const keep = () => {
    if (!named || name === named.name) return true;
    const outcome = change(
      null,
      () => session.renameGalaxy(named.id, name),
      () => tell("index.renamed", { from: named.name, to: name.trim() }),
    );
    if (outcome.ok) return true;
    onWrong(null);
    setRefusal(sayRefusal(outcome.error, sky, today));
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
  if (galaxies.length === 0) return null;
  return (
    <div className="tn-galaxies" ref={box}>
      {galaxies.map((g) => {
        const count = sky.filter((goal) => goal.galaxyIds?.includes(g.id)).length;
        const words = { count, stars: stars(count) };
        if (isLeaving && named?.id === g.id)
          return (
            <div key={g.id} role="group" aria-labelledby="tn-let-go">
              <p className="tn-more" id="tn-let-go">
                {t("index.ask", { ...words, name: g.name })}
              </p>
              <div className="tn-acts">
                <Path to="back" onPress={stop}>
                  {t("takeOut.keep")}
                </Path>
                <Word
                  kind="deed"
                  about={g.name}
                  onPress={() => {
                    const outcome = change(
                      null,
                      () => session.removeGalaxy(g.id),
                      () => tell("index.gone", { ...words, name: g.name }),
                    );
                    if (outcome.ok) onSpeak();
                  }}
                >
                  <Mark of="cross" />
                  {t("index.letGo")}
                </Word>
              </div>
            </div>
          );
        return (
          <p className="tn-more" key={g.id}>
            {named?.id === g.id ? (
              <>
                {t("quotes.open")}
                <Ink
                  name={t("galaxy.name")}
                  value={g.name}
                  isWrong={refusal !== null}
                  onChange={(written) => {
                    setName(written);
                    setRefusal(null);
                  }}
                  onKeep={() => {
                    if (keep()) stop();
                  }}
                />
                {t("quotes.close")}
              </>
            ) : (
              <Word
                kind="value"
                id={g.id}
                onPress={() => {
                  if (!keep()) return;
                  setNamed(g);
                  setName(g.name);
                  setLeaving(false);
                  setRefusal(null);
                }}
              >
                {g.name}
              </Word>
            )}
            {` ${t("index.galaxyOf", words)} `}
            {/* Apart from the way to look at it, which is pressed more often. */}
            {named?.id === g.id || count === 0 ? (
              <Word
                kind="deed"
                about={g.name}
                onPress={() => {
                  if (!keep()) return;
                  const kept = session.getState().galaxies.find(({ id }) => id === g.id)!; // its name may just have changed
                  setNamed(kept);
                  setName(kept.name);
                  setLeaving(true);
                  setRefusal(null);
                  focusOn(".tn-path"); // the safe answer
                }}
              >
                <Mark of="cross" />
                {t("index.letGo")}
              </Word>
            ) : (
              <Word kind="deed" about={g.name} onPress={() => onGalaxy(galaxy?.id === g.id ? null : g.id)}>
                {t(galaxy?.id === g.id ? "galaxy.leave" : "galaxy.lookAt")}
              </Word>
            )}
            .
          </p>
        );
      })}
      <Wrong said={named && refusal} hands={hands} onDrop={stop} />
    </div>
  );
}
