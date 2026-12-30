import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { SessionError, SkySession } from "@/application/sky-session";
import type { Galaxy, GalaxyId } from "@/domain/galaxy";
import type { Sky } from "@/domain/goal";
import { AddField } from "./AddField";
import { Card } from "./Card";
import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { quote, t } from "./language";
import { faulty, Refusal } from "./Refusal";
import { isTouch } from "./touch";
import { countText } from "./wording";

type Props = {
  session: SkySession;
  isFrozen: boolean; // nothing can be changed for now
  galaxies: readonly Galaxy[];
  sky: Sky;
  onClose: () => void;
};

/** Creates, renames and deletes galaxies. */
export function GalaxiesCard({ session, isFrozen, galaxies, sky, onClose }: Props) {
  const [refused, setRefused] = useState<{ error: SessionError; id?: GalaxyId } | null>(null); // without an id: the new one
  const [deleting, setDeleting] = useState<Galaxy | null>(null);
  const field = useRef<HTMLInputElement>(null);
  if (deleting && isFrozen) setDeleting(null);

  function add(event: FormEvent) {
    event.preventDefault();
    const outcome = session.addGalaxy(field.current!.value);
    setRefused(outcome.ok ? null : { error: outcome.error });
    if (outcome.ok) field.current!.value = "";
    else field.current!.focus();
  }

  function rename({ id, name }: Galaxy, input: HTMLInputElement) {
    if (input.value.trim() === name) return setRefused(null);
    const outcome = session.renameGalaxy(id, input.value);
    setRefused(outcome.ok ? null : { error: outcome.error, id });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, galaxy: Galaxy) {
    const input = event.currentTarget;
    if (event.key === "Enter") rename(galaxy, input);
    if (event.key === "Escape" && input.value !== galaxy.name) {
      event.stopPropagation(); // gives up the typing first, then the card
      input.value = galaxy.name;
      setRefused(null);
    }
  }

  const fault = (id?: GalaxyId) => faulty("galaxy-error", refused?.id === id ? refused?.error : null);

  return (
    <Card label="Galaxies" heading="Galaxies" onClose={onClose}>
      <p className="more">{t("galaxy.help")}</p>
      <div className="links-section">
        <ul>
          {galaxies.map((galaxy) => (
            <li key={galaxy.id}>
              <div className="row">
                <input
                  key={galaxy.name}
                  aria-label={`${t("galaxy.name")} ${quote(galaxy.name)}`}
                  defaultValue={galaxy.name}
                  autoComplete="off"
                  onBlur={(event) => rename(galaxy, event.currentTarget)}
                  onKeyDown={(event) => onKeyDown(event, galaxy)}
                  {...fault(galaxy.id)}
                />
                <small>{countText(sky.filter((goal) => goal.galaxyIds?.includes(galaxy.id)).length)}</small>
              </div>
              <button
                type="button"
                aria-label={`${t("galaxy.delete")} ${quote(galaxy.name)}`}
                title={t("galaxy.delete")}
                onClick={() => setDeleting(galaxy)}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
        <form className="add-field" onSubmit={add} noValidate>
          <AddField label={t("galaxy.new")} errorId="galaxy-error" ref={field} autoFocus={!isTouch()} {...fault()} />
        </form>
        {/* Last, so that it moves nothing when it appears. */}
        <Refusal id="galaxy-error" error={refused?.error} />
      </div>
      {deleting && (
        <ConfirmDialog
          message={t("galaxy.confirmDelete", { name: deleting.name })}
          confirmLabel={t("galaxy.delete")}
          onConfirm={() => {
            session.removeGalaxy(deleting.id);
            setDeleting(null);
            field.current!.focus();
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </Card>
  );
}
