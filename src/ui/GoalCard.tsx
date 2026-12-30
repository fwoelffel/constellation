import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { flushSync } from "react-dom";
import type { SessionError, SkySession } from "@/application/sky-session";
import { constellationOf, type Galaxy } from "@/domain/galaxy";
import { isLeaf, progressOf, type Goal, type GoalId, type Sky } from "@/domain/goal";
import { AddField } from "./AddField";
import { Card, type Editor } from "./Card";
import { refusalText, useChecking } from "./checking";
import { ConfirmDialog } from "./ConfirmDialog";
import { GalaxyPicker, type Picker } from "./GalaxyPicker";
import { GoalFields, readGoalFields, StoredInput } from "./GoalFields";
import { Icon } from "./Icon";
import { quote, t } from "./language";
import { starElement } from "./Star";
import { isIOS, isTouch } from "./touch";
import { doneTodayText, errorText, longDate, progressText, removalQuestion, shortDate, typesText } from "./wording";

type Props = {
  ref: Ref<Editor>;
  linked: GoalId | undefined; // a sub-goal just linked, to show in the list
  startWithChild: boolean; // a goal just created: the next thing to type is its first sub-goal
  isFrozen: boolean; // nothing can be changed for now
  session: SkySession;
  galaxies: readonly Galaxy[];
  sky: Sky;
  goal: Goal;
  onClose: () => void;
  onOpen: (id: GoalId) => void;
  onLink: () => void;
  onDeleted: () => void;
};

export function GoalCard(props: Props) {
  const { ref, linked, startWithChild, isFrozen, session, galaxies, sky, goal, onClose, onOpen, onLink, onDeleted } = props;
  const [error, setError] = useState<SessionError | null>(null);
  const [childError, setChildError] = useState<SessionError | null>(null);
  const [doneOnError, setDoneOnError] = useState<string | null>(null);
  const { check, refusedId, refusal } = useChecking(session, sky);
  const [deleting, setDeleting] = useState(false);
  const [removingId, setRemovingId] = useState<GoalId | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const doneOnForm = useRef<HTMLFormElement>(null);
  const childField = useRef<HTMLInputElement>(null);
  const childList = useRef<HTMLUListElement>(null);
  const linkButton = useRef<HTMLButtonElement>(null);
  const picker = useRef<Picker>(null);
  const constellation = constellationOf(sky, goal.id);
  const galaxyIds = goal.galaxyIds ?? [];
  const isShared = sky.every(
    (other) =>
      !constellation.has(other.id) ||
      ((other.galaxyIds?.length ?? 0) === galaxyIds.length && galaxyIds.every((id) => other.galaxyIds!.includes(id))),
  );
  const parents = sky.filter((other) => goal.parentIds.includes(other.id));
  const children = sky.filter((other) => other.parentIds.includes(goal.id));

  const removing = children.find((child) => child.id === removingId);
  // Removed, here or in another tab: forgotten, so that the question does not come back with the link.
  if (removingId !== null && (!removing || isFrozen)) setRemovingId(null);
  if (deleting && isFrozen) setDeleting(false);

  // The focus was in the row that has just gone.
  useEffect(() => {
    if (removingId === null && document.activeElement === document.body) linkButton.current?.focus();
  }, [removingId]);

  // Not ":active": when a field loses the focus, Firefox has not set it yet.
  const isPressing = useRef(false);
  useEffect(() => {
    const listeners = new AbortController();
    const follow = (event: PointerEvent) => void (isPressing.current = event.type === "pointerdown");
    for (const type of ["pointerdown", "pointerup", "pointercancel"] as const) {
      window.addEventListener(type, follow, { capture: true, signal: listeners.signal });
    }
    return () => listeners.abort();
  }, []);

  /** Saves the title and the date if they changed. */
  function saveFields(): SessionError | null {
    const fields = readGoalFields(form.current!);
    if (!fields) return "DUE_INVALID";
    const patch = {
      ...(fields.title.trim() !== goal.title && { title: fields.title }),
      ...(fields.due !== goal.due && { due: fields.due }),
    };
    const outcome = Object.keys(patch).length > 0 ? session.editGoal(goal.id, patch) : { ok: true as const };
    return outcome.ok ? null : outcome.error;
  }

  const storedDoneOn = goal.doneOn ?? goal.checkOn ?? "";

  /** Saves the day it was done, or failed, if it changed, or says why not. */
  function saveDoneOn(): string | null {
    const field = doneOnForm.current!.elements.namedItem("doneOn") as HTMLInputElement;
    const { value, validity } = field;
    if (validity.badInput) return errorText("DONE_ON_INVALID")!;
    if (value === storedDoneOn) return null;
    // Safari on a phone writes today in an empty field as soon as its calendar opens: only looking must not check
    // the goal. The "Done" box is there for today. https://bugs.webkit.org/show_bug.cgi?id=223465
    if (isIOS() && !goal.done && !goal.failed && storedDoneOn === "" && value === session.getState().today) {
      field.value = "";
      return doneTodayText();
    }
    const outcome = session.setDoneOn(goal.id, value || null);
    if (outcome.ok) return null;
    // Its own planned day is being replaced: only a sub-goal can be in the way.
    const others = sky.map((other) => (other.id === goal.id ? { ...other, checkOn: undefined } : other));
    return errorText(outcome.error) ?? refusalText(others, goal.id)!;
  }

  // Safari brings what gets the focus into view a little later, and gives up when the sky moves meanwhile.
  const showChildField = () => childField.current!.form!.scrollIntoView({ block: "nearest" });
  useEffect(() => {
    if (startWithChild) showChildField();
  }, [startWithChild]);

  function addPendingChild(): SessionError | null {
    const field = childField.current!;
    const outcome = flushSync(() => session.addGoal({ title: field.value, due: null, parentId: goal.id }));
    if (!outcome.ok) return outcome.error;
    field.value = "";
    childList.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
    field.scrollIntoView({ block: "nearest" });
    starElement(outcome.value)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    return null;
  }

  // Nothing typed is lost: only Escape gives it up.
  function flush(): boolean {
    const refused = saveFields();
    const doneOnRefused = saveDoneOn();
    const childRefused = childField.current!.value.trim() === "" ? null : addPendingChild();
    flushSync(() => {
      setError(refused);
      setDoneOnError(doneOnRefused);
      setChildError(childRefused);
    });
    const field = refused ? form.current! : doneOnRefused ? doneOnForm.current! : childRefused ? childField.current! : null;
    const section = field?.closest("details");
    if (section) section.open = true;
    field?.scrollIntoView({ block: "nearest" });
    return field === null && picker.current!.flush() !== null;
  }
  useImperativeHandle(ref, () => ({ flush }));

  const isField = (target: EventTarget) => target instanceof HTMLInputElement;

  function saveOnBlur(event: FocusEvent<HTMLFormElement>) {
    if (!isField(event.target)) return;
    const isDoneOn = event.currentTarget === doneOnForm.current;
    const refused = isDoneOn ? null : saveFields();
    const doneOnRefused = isDoneOn ? saveDoneOn() : null;
    if (!refused && !doneOnRefused) return;
    const show = () => (isDoneOn ? setDoneOnError(doneOnRefused) : setError(refused));
    // A message that appears between press and release would move what is being clicked.
    if (!isPressing.current) show();
    else window.addEventListener("pointerup", () => setTimeout(show), { once: true });
  }

  // Leaving the date field may check the goal between the press and the click: what counts is what was pressed.
  const wanted = useRef<boolean>(null);
  function toggleDone(done: boolean) {
    const next = wanted.current ?? done;
    wanted.current = null;
    if (next !== goal.done) check(goal.id, next);
  }

  function onFieldKey(event: KeyboardEvent<HTMLElement>) {
    if (!isField(event.target)) return;
    const field = event.target as HTMLInputElement;
    if (event.key === "Enter" && field.name !== "child") {
      event.preventDefault();
      if (flush()) onClose();
    }
    if (event.key !== "Escape") return;
    const stored = { title: goal.title, due: goal.due ?? "", doneOn: storedDoneOn }[field.name] ?? "";
    if (field.value === stored && !field.validity.badInput) return;
    // The first Escape gives up the typing, the next one closes the card.
    event.stopPropagation();
    field.value = "";
    field.value = stored;
    if (field.name === "child") setChildError(null);
    else if (field.name === "doneOn") setDoneOnError(null);
    else setError(null);
  }

  function addChild(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const refused = addPendingChild();
    flushSync(() => setChildError(refused));
    childField.current!.focus();
    showChildField();
  }

  // The button disappears with the date, so its focus moves to the date field.
  function removeDue() {
    const field = form.current!.elements.namedItem("due") as HTMLInputElement;
    flushSync(() => void session.editGoal(goal.id, { due: null }));
    // Removing means removing, whatever was typed in the field.
    field.value = "";
    // On a phone, a date field with the focus opens its calendar.
    (isTouch() ? form.current!.closest(".card")!.querySelector("h2")! : field).focus();
  }

  // Same for the row of a removed parent.
  function unlinkParent(parentId: GoalId) {
    flushSync(() => void session.unlinkGoals(parentId, goal.id));
    linkButton.current?.focus();
  }

  function remove() {
    session.removeGoal(goal.id);
    onDeleted();
  }

  return (
    <Card label={`${t("goal.goal")} ${quote(goal.title)}`} heading={t("goal.goal")} onClose={() => flush() && onClose()}>
      <form ref={form} onInput={() => setError(null)} onBlur={saveOnBlur} onKeyDown={onFieldKey} noValidate>
        <GoalFields title={goal.title} due={goal.due} autoFocus={!startWithChild && !isTouch()} error={error} />
        {/* Always takes its room, or saving a date would move what is being clicked. */}
        <button type="button" className="remove-due" hidden={!goal.due} onClick={removeDue}>
          <Icon name="noDate" />
          {t("goal.removeDue")}
        </button>
      </form>
      <div className="progress">
        <div className="outcomes">
          <div className="done-line">
            <label
              className="choice"
              onPointerDown={() => (wanted.current = !goal.done)}
              onKeyDown={() => (wanted.current = null)}
            >
              <input type="checkbox" checked={goal.done} onChange={(e) => toggleDone(e.target.checked)} />
              {t("goal.done")}
            </label>
            {goal.done && goal.doneOn && <span> {t("goal.on", { day: shortDate(goal.doneOn) })}</span>}
          </div>
          <div className="failed-line">
            <label className="choice">
              <input type="checkbox" checked={goal.failed ?? false} onChange={(e) => session.setFailed(goal.id, e.target.checked)} />
              {t("goal.failed")}
            </label>
            {goal.failed && goal.doneOn && <span> {t("goal.on", { day: shortDate(goal.doneOn) })}</span>}
          </div>
        </div>
        {refusedId === goal.id && refusal}
        <form
          ref={doneOnForm}
          className="done-on"
          onInput={() => setDoneOnError(null)}
          onBlur={saveOnBlur}
          onKeyDown={onFieldKey}
          noValidate
        >
          <label>
            <span>
              {goal.failed ? t("goal.failureDate") : t("goal.completionDate")}{" "}
              <small>{t("common.optional")}</small>
            </span>
            <StoredInput
              stored={storedDoneOn}
              name="doneOn"
              type="date"
              {...(doneOnError !== null && { "aria-invalid": true, "aria-describedby": "done-on-error" })}
            />
          </label>
          {goal.checkOn && <p>{t("goal.checkedOn", { day: longDate(goal.checkOn) })}</p>}
          {doneOnError && (
            <p role="alert" id="done-on-error">
              {doneOnError}
            </p>
          )}
        </form>
        {children.length > 0 && (
          <p>
            {t("goal.progress")} <strong>{progressText(progressOf(sky, goal.id))}</strong>
          </p>
        )}
      </div>
      <GalaxyPicker
        ref={picker}
        session={session}
        galaxies={galaxies}
        selected={galaxyIds}
        onChange={(ids) => session.setGalaxies(goal.id, ids)}
      >
        {constellation.size > 1 && (
          <button type="button" disabled={isShared} onClick={() => session.shareGalaxies(goal.id)}>
            {t("goal.wholeConstellation")} ({constellation.size})
          </button>
        )}
      </GalaxyPicker>
      {parents.length > 0 && (
        <div className="links-section">
          <h3>
            {t("goal.parents")} ({parents.length})
          </h3>
          <ul>
            {parents.map((parent) => (
              <LinkRow key={parent.id} goal={parent} onOpen={onOpen} onRemove={unlinkParent} />
            ))}
          </ul>
        </div>
      )}
      <details className="links-section" open>
        <summary>
          <h3>
            {t("goal.children")}
            {children.length > 0 && ` (${children.length})`}
          </h3>
        </summary>
        {children.length > 0 && (
          <ul ref={childList}>
            {children.map((child) => (
              <LinkRow key={child.id} goal={child} onOpen={onOpen} onRemove={setRemovingId}>
                <input
                  type="checkbox"
                  autoFocus={child.id === linked}
                  aria-label={child.title}
                  checked={child.done}
                  onChange={(e) => check(child.id, e.target.checked)}
                />
              </LinkRow>
            ))}
          </ul>
        )}
        {refusedId !== goal.id && refusal}
        <form className="add-field" onSubmit={addChild} onKeyDown={onFieldKey} noValidate>
          <AddField
            label={t("goal.newChild")}
            errorId="child-error"
            error={childError}
            ref={childField}
            name="child"
            autoFocus={startWithChild}
          />
        </form>
        {children.length > 0 && (
          <fieldset className="types">
            <legend>{t("goal.linkType")}</legend>
            {typesText().map(({ synced, name, help }) => (
              <label key={name} className="choice">
                <input
                  type="radio"
                  name="type"
                  aria-label={name}
                  aria-describedby={`type-${synced}`}
                  checked={(goal.synced ?? false) === synced}
                  onChange={() => session.setSynced(goal.id, synced)}
                />
                <span>
                  {name}
                  <small id={`type-${synced}`}>{help}</small>
                </span>
              </label>
            ))}
          </fieldset>
        )}
      </details>
      <div className="progress">
        <button type="button" ref={linkButton} onClick={onLink}>
          <Icon name="link" />
          {t("goal.linkExisting")}
        </button>
        <button type="button" className="danger" onClick={() => setDeleting(true)}>
          <Icon name="trash" />
          {t("common.delete")}
        </button>
      </div>
      {removing && (
        <ConfirmDialog
          message={removalQuestion(
            removing,
            goal,
            sky.filter((other) => other.id !== goal.id && removing.parentIds.includes(other.id)),
            !isLeaf(sky, removing.id),
          )}
          confirmLabel={t("goal.delete")}
          onConfirm={() => session.removeGoal(removing.id)}
          alternative={{
            label: (
              <>
                <Icon name="unlink" />
                {t("goal.unlink")}
              </>
            ),
            onChoose: () => session.unlinkGoals(goal.id, removing.id),
          }}
          onCancel={() => setRemovingId(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          message={t("goal.confirmDelete", { title: goal.title })}
          confirmLabel={t("common.delete")}
          onConfirm={remove}
          onCancel={() => setDeleting(false)}
        />
      )}
    </Card>
  );
}

type LinkRowProps = { goal: Goal; onOpen: (id: GoalId) => void; onRemove: (id: GoalId) => void; children?: ReactNode };

function LinkRow({ goal: { id, title, failed }, onOpen, onRemove, children }: LinkRowProps) {
  return (
    <li>
      {children}
      <button type="button" className="name" aria-label={`${t("common.open")} ${quote(title)}`} onClick={() => onOpen(id)}>
        {title}
      </button>
      {failed && <small>{t("goal.failed")}</small>}
      <button
        type="button"
        aria-label={`${t("goal.unlinkFrom")} ${quote(title)}`}
        title={t("goal.unlink")}
        onClick={(event) => {
          // Safari does not focus a clicked button, and the question gives the focus back to it.
          event.currentTarget.focus();
          onRemove(id);
        }}
      >
        <Icon name="unlink" />
      </button>
    </li>
  );
}
