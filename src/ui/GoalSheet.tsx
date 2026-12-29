import type { Galaxy } from "@/domain/galaxy";
import { isSynced, progressOf, type Goal, type GoalId, type Sky } from "@/domain/goal";
import { Card } from "./Card";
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
              <button type="button" className="name" aria-label={`Open “${title}”`} onClick={() => onOpen(id)}>
                {title}
              </button>
              {failed && <small>Failed</small>}
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <Card label={`Goal “${goal.title}”`} heading={goal.title} onClose={onClose}>
      <p>
        {goal.done ? "Done" : goal.failed ? "Failed" : "To do"}
        {(goal.done || goal.failed) && goal.doneOn && ` on ${longDate(goal.doneOn)}`}
      </p>
      {goal.checkOn && <p className="more">Will be checked on {longDate(goal.checkOn)}.</p>}
      {goal.due && <p className="more">Due: {longDate(goal.due)}</p>}
      {children.length > 0 && (
        <p className="more">
          Progress: {progressText(progressOf(sky, goal.id))}
          {isSynced(sky, goal.id) && ", synced"}
        </p>
      )}
      {names.length > 0 && <p className="more">Galaxies : {names.join(", ")}</p>}
      {section("Parent goals", parents)}
      {section("Sub-goals", children)}
    </Card>
  );
}
