import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { FlagStore, SkyFormat, StoredSky } from "@/application/ports";
import type { SessionError, SkySession } from "@/application/sky-session";
import { scopeOf } from "@/domain/galaxy";
import { dueStatusOf, type GoalId } from "@/domain/goal";
import { Card, type Editor } from "./Card";
import { ConfirmDialog } from "./ConfirmDialog";
import { GalaxiesCard } from "./GalaxiesCard";
import { GoalCard } from "./GoalCard";
import { GoalSheet } from "./GoalSheet";
import { Icon } from "./Icon";
import { t } from "./language";
import { Nebula } from "./Nebula";
import { NewGoalCard } from "./NewGoalCard";
import { Notebook } from "./Notebook";
import { Voyage } from "./Voyage";
import { Sky } from "./Sky";
import { starElement } from "./Star";
import { isTouch } from "./touch";
import { bulkText, droppedText, linkErrorText, offlineText } from "./wording";
import "./styles.css";

// What is open: a card, or the mode that picks a sub-goal for the star `id`.
type Open =
  | { kind: "new"; draft: number }
  | { kind: "galaxies" }
  | { kind: "goal"; id: GoalId; isNew?: boolean; linked?: GoalId }
  | { kind: "link"; id: GoalId; refused?: { target: GoalId; error: SessionError } }
  | null;

type Props = {
  session: SkySession;
  pauseStore: FlagStore;
  file: SkyFormat;
  isShared: boolean; // the sky comes from the address of the page: nothing here is kept
  isSwitched: boolean; // the next interface was just left for this one
  onSwitch(): void;
  onLanguage(): void; // the other one
};

const wantsReadOnly = () => (new URLSearchParams(location.search).get("readonly") ?? "false") !== "false";

export function App({ session, pauseStore, file, isShared, isSwitched, onSwitch, onLanguage }: Props) {
  const { sky, galaxies, view, today, storage, notice, canUndoTidy, bulk } = useSyncExternalStore(
    session.subscribe,
    session.getState,
  );
  const [requested, setOpen] = useState<Open>(null);
  const [startingOver, setStartingOver] = useState(false);
  const [notebook, setNotebook] = useState(true);
  const [isPaused, setPaused] = useState(() => pauseStore.load());
  const [isLocked, setLocked] = useState(wantsReadOnly);
  const [imported, setImported] = useState<StoredSky | null>(null); // waits for a confirmation
  const [imports, setImports] = useState(0);
  const [refusedOver, setRefusedOver] = useState<typeof sky | null>(null); // a wrong file, told until the sky changes
  const filePicker = useRef<HTMLInputElement>(null);
  const editor = useRef<Editor>(null);
  const galaxiesButton = useRef<HTMLButtonElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const unreadable = storage === "unreadable";
  const isOffline = storage === "offline";
  const readOnly = isLocked || isOffline;
  // Never shown as an empty sky: the server may have a full one.
  const isUnknown = isOffline && sky.length === 0 && galaxies.length === 0;

  // The card open when the server stops answering stays, with what is being typed, until it is back.
  const [frozen, setFrozen] = useState<Open>(null);
  const [wasOffline, setWasOffline] = useState(isOffline);
  if (isOffline !== wasOffline) {
    setWasOffline(isOffline);
    setStartingOver(false);
    setImported(null);
    // Nothing is typed while a link is being made.
    const card: Open = requested?.kind === "link" ? { kind: "goal", id: requested.id } : requested;
    setOpen(card);
    setFrozen(isOffline && requested?.kind !== "link" ? card : null);
  }
  const isFrozen = !isLocked && frozen !== null && frozen === requested;

  const goalId = requested && "id" in requested ? requested.id : null;
  const goal = sky.find((other) => other.id === goalId);
  // Another tab may have deleted the star this is about, or broken the whole sky.
  const isStale = unreadable || (goalId !== null && !goal);
  const open = isStale ? null : requested;
  const [dropped, setDropped] = useState(0);
  // Forgotten for good, so that it does not come back with the star or the sky.
  if ((isStale && requested !== null) || (startingOver && !unreadable)) {
    setOpen(null);
    setStartingOver(false);
    setDropped(dropped + 1);
  }
  const startOverButton = useRef<HTMLButtonElement>(null);
  const openId = open?.kind === "goal" ? open.id : null;
  const scope = scopeOf(sky, view);
  const members = scope.shown.filter(({ id }) => !scope.ghosts.has(id));
  const showsNotebook = notebook && !open && members.length > 0;
  const overdue = members.filter((other) => dueStatusOf(sky, other.id, today) === "overdue").length;

  /** Saves what is being typed. False if it was refused: the card stays, with the reason. */
  const leave = () => editor.current?.flush() ?? true;

  function createNew() {
    if (leave()) setOpen({ kind: "new", draft: open?.kind === "new" ? open.draft + 1 : 0 });
  }
  const refused = open?.kind === "link" ? open.refused : undefined;

  function close(focusId: GoalId | null = goalId) {
    // On a phone, the menu holds "Galaxies".
    const galaxiesOpener = galaxiesButton.current?.checkVisibility() ? galaxiesButton : menuButton;
    const opener = open?.kind === "galaxies" ? galaxiesOpener : newButton;
    flushSync(() => setOpen(null));
    const target = focusId === null ? null : starElement(focusId);
    (target ?? opener.current)?.focus({ preventScroll: openId !== null }); // the camera goes back to what was in view
    target?.closest(".night")?.scrollIntoView({ block: "nearest" }); // in a low window the page may be further down
  }

  function select(id: GoalId) {
    if (open?.kind !== "link") {
      if (leave()) setOpen({ kind: "goal", id });
      return;
    }
    const outcome = session.linkGoals(open.id, id);
    // A finger may have picked a star whose name was hidden: the card tells which, and can undo it.
    if (outcome.ok && isTouch()) setOpen({ kind: "goal", id: open.id, linked: id });
    else if (outcome.ok) close();
    else setOpen({ ...open, refused: { target: id, error: outcome.error } });
  }

  function changeView(id: string) {
    if (!leave()) return;
    setOpen(null);
    session.setView(id || null);
  }

  function tidy() {
    if (!leave()) return;
    setOpen(null);
    session.tidy();
  }

  function undoTidy() {
    session.undoTidy();
    menuButton.current?.focus();
  }

  function undoBulk() {
    flushSync(session.undoBulk);
    starElement(bulk!.id)?.focus();
  }

  function toggleNotebook() {
    if (!open) return setNotebook(!notebook);
    if (!leave()) return;
    setOpen(null);
    setNotebook(true);
  }

  function togglePause() {
    setPaused(!isPaused);
    pauseStore.save(!isPaused);
  }

  function startOver() {
    flushSync(() => {
      session.startOver();
      setStartingOver(false);
    });
    newButton.current?.focus();
  }

  function toggleReadOnly() {
    if (!leave()) return;
    if (open?.kind !== "goal") setOpen(null);
    // In the address too, to share it or reload it as it is.
    const url = new URL(location.href);
    if (isLocked) url.searchParams.delete("readonly");
    else url.searchParams.set("readonly", "true");
    history.replaceState(null, "", url);
    setLocked(!isLocked);
  }

  function exportSky() {
    if (!leave()) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([file.format(session.getState())], { type: "application/json" }));
    link.download = `constellation-${today}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000); // Safari reads it after the click
  }

  async function readFile(picker: HTMLInputElement) {
    const picked = picker.files![0];
    if (!picked) return;
    const stored = file.parse(await picked.text().catch(() => ""));
    picker.value = ""; // or the same file could not be picked again
    const current = session.getState();
    setRefusedOver(stored ? null : current.sky);
    if (!stored) return;
    const isEmpty = current.storage !== "unreadable" && current.sky.length === 0 && current.galaxies.length === 0;
    if (isEmpty) importSky(stored);
    else setImported(stored);
  }

  function importSky(stored: StoredSky) {
    setImported(null);
    setOpen(null);
    setImports((count) => count + 1);
    session.importSky(stored);
  }

  // Between two gestures, so that a galaxy opens without a wait.
  useEffect(() => {
    let timer = setTimeout(function prepare() {
      if (session.prepareViews()) timer = setTimeout(prepare, 20);
    }, 400);
    return () => clearTimeout(timer);
  }, [session, sky, galaxies]);

  useEffect(() => {
    const refresh = () => session.refreshDay();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [session]);

  // Firefox leaves the focus in a frozen card, where Escape would still give up the typing.
  useEffect(() => {
    if (isFrozen) document.querySelector<HTMLElement>(".panel :focus")?.blur();
  }, [isFrozen]);

  // A field would raise the keyboard of a phone over a card that is only being read: its heading gets the focus.
  // Before the effects of the card, which look for a lost focus.
  useLayoutEffect(() => {
    const panel = document.querySelector(".panel");
    if (!isTouch() || (openId === null && open?.kind !== "galaxies") || !panel || panel.contains(document.activeElement)) return;
    panel.querySelector("h2")!.focus({ preventScroll: true });
    if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView(); // when the whole page scrolls
  }, [openId, open?.kind]);

  // Safari and Firefox leave the field of a new card half out of a low window.
  useEffect(() => {
    document.querySelector(".panel :focus")?.scrollIntoView({ block: "nearest" });
  }, [openId, open?.kind]);

  // The key that was pressed went away with the next interface.
  useEffect(() => {
    if (isSwitched) menuButton.current?.focus();
  }, [isSwitched]);

  // What was dropped may have held the focus. "New goal" is disabled on an unreadable sky.
  useEffect(() => {
    if (dropped && document.activeElement === document.body) (startOverButton.current ?? newButton.current)?.focus();
  }, [dropped]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      // An open dialog or menu takes Escape for itself.
      if (event.key === "Escape" && !isFrozen && !document.querySelector("dialog[open], :popover-open")) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const galaxiesKey = (className: string, ref?: RefObject<HTMLButtonElement | null>) =>
    !readOnly && (
      <button
        ref={ref}
        type="button"
        className={className}
        onClick={() => leave() && setOpen({ kind: "galaxies" })}
        disabled={unreadable}
        title="Galaxies"
      >
        <Icon name="galaxy" />
        <span className="label">Galaxies</span>
      </button>
    );

  return (
    <>
      <header className="top-bar">
        <h1>Constellation</h1>
        {galaxies.length > 0 && (
          <select aria-label={t("galaxy.shown")} value={view ?? ""} onChange={(e) => changeView(e.target.value)}>
            <option value="">{t("sky.whole")}</option>
            {galaxies.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
        {galaxiesKey("unfolded", galaxiesButton)}
        {/* Notices live in the top bar, where they cannot cover a star. */}
        <div className="notices">
          <p role="status">
            {isOffline
              ? !isUnknown && offlineText(notice !== undefined)
              : notice
                ? droppedText(notice)
                : !readOnly &&
                  (storage === "unsaved"
                    ? t("sky.unsaved")
                    : bulk
                      ? bulkText(bulk)
                      : canUndoTidy && t("sky.tidied"))}
          </p>
          {refusedOver === sky && (
            <p role="alert">
              {t("sky.notASky")}
            </p>
          )}
          {readOnly ? null : bulk ? (
            <button type="button" onClick={undoBulk}>
              {t("common.undo")}
            </button>
          ) : (
            canUndoTidy && (
              <button type="button" onClick={undoTidy}>
                {t("sky.putBack")}
              </button>
            )
          )}
        </div>
        {members.length > 0 && (
          <button type="button" aria-expanded={showsNotebook} onClick={toggleNotebook} title={t("notebook.title")}>
            <Icon name="notebook" />
            <span className="label">{t("notebook.title")}</span>
            {overdue > 0 && (
              <span className="count">
                {overdue}
                <span className="label"> {t("notebook.late")}</span>
              </span>
            )}
          </button>
        )}
        {!readOnly && (
          <button ref={newButton} type="button" className="primary" onClick={createNew} disabled={unreadable}>
            <Icon name="newStar" />
            {t("goal.new")}
          </button>
        )}
        {/* What is not needed every time. */}
        <button ref={menuButton} type="button" popoverTarget="tools" aria-label="Menu" title="Menu">
          <Icon name="menu" />
        </button>
        <div id="tools" className="tools" popover="auto" onClick={(event) => event.currentTarget.hidePopover()}>
          {galaxiesKey("folded")}
          {!readOnly && (
            <button type="button" onClick={tidy} disabled={scope.shown.length === 0}>
              <Icon name="tidy" />
              {t("sky.tidy")}
            </button>
          )}
          {!readOnly && !isShared && (
            <>
              <button type="button" onClick={() => leave() && filePicker.current!.click()}>
                <Icon name="import" />
                {t("common.import")}
              </button>
              <input ref={filePicker} type="file" accept=".json,application/json" hidden onChange={(e) => void readFile(e.currentTarget)} />
            </>
          )}
          <button type="button" onClick={exportSky} disabled={unreadable || isUnknown}>
            <Icon name="export" />
            {t("common.export")}
          </button>
          <button type="button" aria-pressed={isLocked} onClick={toggleReadOnly}>
            <Icon name={isLocked ? "locked" : "unlocked"} />
            {t("sky.readOnly")}
          </button>
          <button type="button" lang={t("language.other")} onClick={() => leave() && onLanguage()}>
            <Icon name="language" />
            {t("language.otherName")}
          </button>
          {/* The next interface has no read-only mode yet. */}
          {!isLocked && (
            <button type="button" onClick={() => leave() && onSwitch()}>
              <Icon name="moon" />
              {t("sky.tonightView")}
            </button>
          )}
        </div>
      </header>
      <div className="workspace">
        <main className={isPaused ? "night paused" : "night"}>
          <Sky
            key={unreadable ? "unreadable" : `${imports} ${view}`} // nothing was deleted: no star may explode
            sky={sky}
            scope={scope}
            today={today}
            openId={openId}
            linkingFrom={open?.kind === "link" ? open.id : null}
            onSelect={select}
          />
          <Nebula />
          <Voyage view={view} scope={scope} />
          {unreadable ? (
            <div className="empty-sky">
              <p>
                {isShared
                  ? t("sky.unopened")
                  : t("sky.unreadable")}
              </p>
              {!isShared && !readOnly && (
                <button ref={startOverButton} type="button" onClick={() => setStartingOver(true)}>
                  {t("sky.startEmpty")}
                </button>
              )}
            </div>
          ) : isUnknown ? (
            <div className="empty-sky">
              <p>
                {t("sky.serverUnread")}
              </p>
            </div>
          ) : (
            scope.shown.length === 0 &&
            !open && (
              <div className="empty-sky">
                <p>
                  {view !== null
                    ? t("sky.emptyGalaxy")
                    : readOnly
                      ? t("sky.emptyShared")
                      : t("sky.empty")}
                </p>
                {!readOnly && (
                  <button type="button" className="primary" onClick={createNew}>
                    {sky.length === 0
                      ? t("sky.firstGoal")
                      : t("sky.goalHere")}
                  </button>
                )}
              </div>
            )
          )}
          <div className="zoom pause">
            <button
              type="button"
              aria-label={
                isPaused
                  ? t("sky.resumeLong")
                  : t("sky.pauseLong")
              }
              title={isPaused ? t("sky.resume") : t("sky.pause")}
              onClick={togglePause}
            >
              <Icon name={isPaused ? "play" : "pause"} />
            </button>
          </div>
        </main>
        {(open || showsNotebook) && (
          // Another card starts at its top: Safari may leave it where the last one was scrolled to.
          <aside className="panel" key={openId ?? open?.kind} inert={isFrozen}>
            {showsNotebook && (
              <Notebook
                session={session}
                readOnly={readOnly}
                sky={sky}
                members={members}
                today={today}
                onOpen={select}
                onClose={() => setNotebook(false)}
              />
            )}
            {open?.kind === "new" && (
              <NewGoalCard
                key={open.draft}
                ref={editor}
                session={session}
                galaxies={galaxies}
                view={view}
                onCreated={(id) => setOpen({ kind: "goal", id, isNew: true })}
                onCancel={() => close()}
              />
            )}
            {open?.kind === "galaxies" && (
              <GalaxiesCard session={session} isFrozen={isFrozen} galaxies={galaxies} sky={sky} onClose={() => close()} />
            )}
            {open?.kind === "goal" && goal && readOnly && !isFrozen && (
              <GoalSheet galaxies={galaxies} sky={sky} goal={goal} onClose={() => close()} onOpen={select} />
            )}
            {open?.kind === "goal" && goal && (!readOnly || isFrozen) && (
              <GoalCard
                key={goal.id}
                ref={editor}
                startWithChild={open.isNew ?? false}
                linked={open.linked}
                isFrozen={isFrozen}
                session={session}
                galaxies={galaxies}
                sky={sky}
                goal={goal}
                onClose={() => close()}
                onOpen={select}
                onLink={() => {
                  if (!leave()) return;
                  flushSync(() => setOpen({ kind: "link", id: goal.id }));
                  starElement(goal.id)?.focus();
                }}
                onDeleted={() => close(null)}
              />
            )}
            {open?.kind === "link" && goal && (
              <Card label={t("link.title")} heading={t("link.title")} onClose={() => close()}>
                <p>{t("link.choose", { title: goal.title })}</p>
                <p className="more">{t("link.hint")}</p>
                {refused && (
                  <p role="alert">
                    {linkErrorText(refused.error, sky.find((g) => g.id === refused.target)?.title ?? "", goal.title)}
                  </p>
                )}
                <button type="button" onClick={() => close()}>
                  <Icon name="close" />
                  {t("common.cancel")}
                </button>
              </Card>
            )}
          </aside>
        )}
      </div>
      {imported && (
        <ConfirmDialog
          message={t("sky.replacedByFile")}
          confirmLabel={t("common.import")}
          onConfirm={() => importSky(imported)}
          onCancel={() => setImported(null)}
        />
      )}
      {unreadable && startingOver && (
        <ConfirmDialog
          message={t("sky.replaced")}
          confirmLabel={t("sky.startEmpty")}
          onConfirm={startOver}
          onCancel={() => setStartingOver(false)}
        />
      )}
    </>
  );
}
