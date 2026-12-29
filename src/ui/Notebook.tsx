import { useState } from "react";
import type { SkySession } from "@/application/sky-session";
import { agendaOf, isSynced, type Goal, type GoalId, type IsoDate, type Sky } from "@/domain/goal";
import { Card } from "./Card";
import { useChecking } from "./checking";
import { dueLine } from "./wording";

const NEXT_SHOWN = 6;

// `members` are the goals of the galaxy on screen; their progress also counts the others.
type Props = { session: SkySession; readOnly: boolean; sky: Sky; members: Sky; today: IsoDate; onOpen: (id: GoalId) => void; onClose: () => void };

export function Notebook({ session, readOnly, sky, members, today, onOpen, onClose }: Props) {
  const [ticked, setTicked] = useState<ReadonlySet<GoalId>>(new Set());
  const { check, refusal } = useChecking(session, sky);
  const agenda = agendaOf(sky, today, ticked);
  const doneCount = members.filter((goal) => goal.done).length;
  const failedCount = members.filter((goal) => goal.failed).length;
  const ids = new Set(members.map((goal) => goal.id));
  const [overdue, soon, next] = [agenda.overdue, agenda.soon, agenda.next].map((goals) => goals.filter(({ id }) => ids.has(id))) as [Goal[], Goal[], Goal[]];

  function tick(id: GoalId, done: boolean) {
    setTicked(new Set(ticked).add(id));
    check(id, done);
  }

  const section = (heading: string, goals: Goal[], className = "") =>
    goals.length > 0 && (
      <div className={`links-section ${className}`}>
        <h3>{heading}</h3>
        <ul>
          {goals.map(({ id, title, due, done }) => (
            <li key={id}>
              <input type="checkbox" aria-label={title} checked={done} disabled={readOnly} onChange={(e) => tick(id, e.target.checked)} />
              <div className="row">
                <button type="button" className="name" aria-label={`Open “${title}”`} onClick={() => onOpen(id)}>
                  {title}
                </button>
                {due && <small>{dueLine(due, today)}</small>}
                {isSynced(sky, id) && <small>Checked with its sub-goals</small>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <Card label="Notebook" heading="Notebook" onClose={onClose}>
      <p className="tally">
        <strong>{doneCount}</strong> of {members.length} done{failedCount > 0 && `, ${failedCount} failed`}
      </p>
      {refusal}
      {section("Overdue", overdue, "overdue")}
      {section("Soon", soon, "soon")}
      {section("Next steps", next.slice(0, NEXT_SHOWN))}
      {next.length > NEXT_SHOWN && <p className="more">and {next.length - NEXT_SHOWN} more in the sky</p>}
      {members.every((goal) => goal.done) && <p className="more">Everything is done. Your whole sky is shining.</p>}
      {failedCount > 0 && doneCount + failedCount === members.length && <p className="more">Nothing left to do.</p>}
    </Card>
  );
}
