import type { Galaxy } from "@/domain/galaxy";
import { isSynced, progressOf, type Goal, type GoalId, type Sky } from "@/domain/goal";
import { Card } from "./Card";
import { quote, t } from "./language";
import { longDate, progressText } from "./wording";

type Props = {
  galaxies: readonly Galaxy[];
  sky: Sky;
  goal: Goal;
  onClose: () => void;
  onOpen: (id: GoalId) => void;
};

/** The card of a goal in read-only mode. */
export function GoalSheet({ galaxies, sky, goal, onClose, onOpen }: Props) {
  const parents = sky.filter((other) => goal.parentIds.includes(other.id));
  const children = sky.filter((other) => other.parentIds.includes(goal.id));
  const names = galaxies.filter(({ id }) => goal.galaxyIds?.includes(id)).map(({ name }) => name);

  const section = (heading: string, goals: Sky) =>
    goals.length > 0 && (
      <div className="links-section">
        <h3>
          {heading} ({goals.length})
        </h3>
        <ul>
          {goals.map(({ id, title, done, failed }) => (
            <li key={id}>
              <input type="checkbox" aria-label={title} checked={done} disabled />
              <button type="button" className="name" aria-label={`${t("common.open")} ${quote(title)}`} onClick={() => onOpen(id)}>
                {title}
              </button>
              {failed && <small>{t("goal.failed")}</small>}
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <Card label={`${t("goal.goal")} ${quote(goal.title)}`} heading={goal.title} onClose={onClose}>
      <p>
        {goal.done ? t("goal.done") : goal.failed ? t("goal.failed") : t("goal.toDo")}
        {(goal.done || goal.failed) && goal.doneOn && ` ${t("goal.on", { day: longDate(goal.doneOn) })}`}
      </p>
      {goal.checkOn && <p className="more">{t("goal.checkedOn", { day: longDate(goal.checkOn) })}</p>}
      {goal.due && <p className="more">{t("goal.dueOn", { day: longDate(goal.due) })}</p>}
      {children.length > 0 && (
        <p className="more">
          {t("goal.progressIs", { progress: progressText(progressOf(sky, goal.id)) })}
          {isSynced(sky, goal.id) && t("goal.alsoSynced")}
        </p>
      )}
      {names.length > 0 && <p className="more">{t("goal.galaxies", { names: names.join(", ") })}</p>}
      {section(t("goal.parents"), parents)}
      {section(t("goal.children"), children)}
    </Card>
  );
}
