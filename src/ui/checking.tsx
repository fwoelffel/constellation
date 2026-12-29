import { useState } from "react";
import type { SkySession } from "@/application/sky-session";
import { failedBelow, plannedAhead, type GoalId, type Sky } from "@/domain/goal";
import { failedText, plannedText } from "./wording";

const bringIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });

/** Which goal is in the way of a check of `id`, and how to go on. */
export function refusalText(sky: Sky, id: GoalId): string | undefined {
  const [planned, failed] = [plannedAhead(sky, id), failedBelow(sky, id)];
  return planned ? plannedText(planned) : failed && failedText(failed);
}

/** Checks goals, and says why one could not be. The message goes with the next change of the sky. */
export function useChecking(session: SkySession, sky: Sky) {
  const [refused, setRefused] = useState<{ id: GoalId; sky: Sky } | null>(null);
  const reason = refused?.sky === sky ? refusalText(sky, refused.id) : undefined;
  return {
    check(id: GoalId, done: boolean) {
      const outcome = session.setDone(id, done);
      setRefused(outcome.ok ? null : { id, sky: session.getState().sky });
    },
    refusedId: reason && refused!.id,
    refusal: reason && (
      <p role="alert" ref={bringIntoView}>
        {reason}
      </p>
    ),
  };
}
