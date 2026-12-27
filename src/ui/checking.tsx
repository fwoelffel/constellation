import { useState } from "react";
import type { SkySession } from "@/application/sky-session";
import { plannedAhead, type GoalId, type Sky } from "@/domain/goal";
import { plannedText } from "./wording";

const bringIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });

/** Checks goals, and says why one could not be. The message goes with the next change of the sky. */
export function useChecking(session: SkySession, sky: Sky) {
  const [refused, setRefused] = useState<{ id: GoalId; sky: Sky } | null>(null);
  const planned = refused?.sky === sky ? plannedAhead(sky, refused.id) : undefined;
  return {
    check(id: GoalId, done: boolean) {
      const outcome = session.setDone(id, done);
      setRefused(outcome.ok ? null : { id, sky: session.getState().sky });
    },
    refusedId: planned && refused!.id,
    refusal: planned && (
      <p role="alert" ref={bringIntoView}>
        {plannedText(planned)}
      </p>
    ),
  };
}
