import { useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import type { SessionError, SkySession } from "@/application/sky-session";
import type { Galaxy, GalaxyId } from "@/domain/galaxy";
import { AddField } from "./AddField";
import { t } from "./language";

/** Adds the galaxy being typed, if any, and gives what is selected. null: refused, the picker says why. */
export type Picker = { flush: () => readonly GalaxyId[] | null };

type Props = {
  ref: Ref<Picker>;
  session: SkySession;
  galaxies: readonly Galaxy[];
  selected: readonly GalaxyId[];
  onChange: (ids: readonly GalaxyId[]) => void;
  children?: ReactNode;
};

export function GalaxyPicker({ ref, session, galaxies, selected, onChange, children }: Props) {
  const [error, setError] = useState<SessionError | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const names = galaxies.filter(({ id }) => selected.includes(id)).map(({ name }) => name);

  function flush() {
    const input = field.current!;
    if (input.value.trim() === "") return selected;
    const outcome = session.addGalaxy(input.value);
    if (!outcome.ok) {
      setError(outcome.error);
      input.closest("details")!.open = true;
      input.focus();
      return null;
    }
    input.value = "";
    const ids = [...selected, outcome.value];
    onChange(ids);
    return ids;
  }
  useImperativeHandle(ref, () => ({ flush }));

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault(); // not the form around it
      flush();
    }
    if (event.key === "Escape" && field.current!.value !== "") {
      event.stopPropagation(); // gives up the typing first, then the card
      field.current!.value = "";
      setError(null);
    }
  }

  return (
    <details className="galaxies">
      <summary>
        Galaxies <strong>{names.join(", ") || t("galaxy.none")}</strong>
      </summary>
      {galaxies.map(({ id, name }) => (
        <label key={id} className="choice">
          <input
            type="checkbox"
            checked={selected.includes(id)}
            onChange={(e) => onChange(e.target.checked ? [...selected, id] : selected.filter((other) => other !== id))}
          />
          {name}
        </label>
      ))}
      <div className="add-field">
        <AddField
          label={t("galaxy.new")}
          action={t("galaxy.add")}
          onAdd={flush}
          errorId="picker-error"
          error={error}
          ref={field}
          onInput={() => setError(null)}
          onKeyDown={onKeyDown}
        />
      </div>
      {children}
    </details>
  );
}
