import { useImperativeHandle, useRef, useState, type FormEvent, type Ref } from "react";
import type { SessionError, SkySession } from "@/application/sky-session";
import type { Galaxy, GalaxyId, View } from "@/domain/galaxy";
import type { GoalId } from "@/domain/goal";
import { Card, type Editor } from "./Card";
import { GalaxyPicker, type Picker } from "./GalaxyPicker";
import { faultyField, GoalFields, readGoalFields } from "./GoalFields";
import { Icon } from "./Icon";
import { t } from "./language";

type Props = {
  ref: Ref<Editor>;
  session: SkySession;
  galaxies: readonly Galaxy[];
  view: View;
  onCreated: (id: GoalId) => void;
  onCancel: () => void;
};

export function NewGoalCard({ ref, session, galaxies, view, onCreated, onCancel }: Props) {
  const [error, setError] = useState<SessionError | null>(null);
  const [selected, setSelected] = useState<readonly GalaxyId[]>(view === null ? [] : [view]);
  const picker = useRef<Picker>(null);

  const form = useRef<HTMLFormElement>(null);

  function create(): GoalId | null {
    const fields = readGoalFields(form.current!);
    const galaxyIds = picker.current!.flush();
    if (!galaxyIds) return null;
    const outcome = fields
      ? session.addGoal({ ...fields, parentId: null, galaxyIds })
      : ({ ok: false, error: "DUE_INVALID" } as const);
    if (outcome.ok) return outcome.value;
    setError(outcome.error);
    (form.current!.elements.namedItem(faultyField(outcome.error)) as HTMLInputElement).focus();
    return null;
  }

  // Only a goal with a title is worth keeping.
  useImperativeHandle(ref, () => ({
    flush: () => (form.current!.elements.namedItem("title") as HTMLInputElement).value.trim() === "" || create() !== null,
  }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = create();
    if (id !== null) onCreated(id);
  }

  return (
    <Card label={t("goal.new")} heading={t("goal.new")} onClose={onCancel}>
      <form ref={form} onSubmit={submit} noValidate>
        <GoalFields error={error} />
        <GalaxyPicker ref={picker} session={session} galaxies={galaxies} selected={selected} onChange={setSelected} />
        <div className="actions">
          <button type="submit" className="primary">
            <Icon name="plus" />
            {t("goal.create")}
          </button>
          <button type="button" onClick={onCancel}>
            <Icon name="close" />
            {t("common.cancel")}
          </button>
        </div>
      </form>
    </Card>
  );
}
