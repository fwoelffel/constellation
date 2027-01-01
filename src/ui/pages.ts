// What the pages share: a star, a new one, the list of them all.
import { useEffect, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { Written } from "@/application/ports";
import type { Outcome, SkySession, SkyState } from "@/application/sky-session";
import type { Goal, GoalId, IsoDate, Sky } from "@/domain/goal";
import type { Hands } from "./sentence";
import { UNDO, type Told } from "./words";

/** Lights a star, on another day if one is given. A day it was to light itself gives way. */
export function lightOn(session: SkySession, goal: Goal, day?: IsoDate): Outcome<void> {
  if (goal.checkOn) session.setDoneOn(goal.id, null);
  const lit = session.setDone(goal.id, true);
  return lit.ok && day ? session.setDoneOn(goal.id, day) : lit;
}

/** The words of a star that could not join the sky go back to where new stars are written. */
export type WritingProps = { onWritten(star: Written): void; setLost: Dispatch<SetStateAction<readonly Written[]>> };

/** What is being written. Going elsewhere keeps it, or stays there if it is refused; Escape gives it up, if there is anything to give up. `star`: what is lost if its page goes first, in place of `was` if it had been lost already. */
export type Draft = Readonly<{ keep(): boolean; drop(): boolean; star?: Written | false; was?: Written | null }>;
/** The stars to write again, with the one being written. */
export const withDraft = (lost: readonly Written[], draft: Draft | null): readonly Written[] => {
  const { star, was } = draft ?? {};
  if (!star) return lost;
  return was ? lost.map((one) => (one === was ? star : one)) : [...lost, star];
};
/** What the last change says, for as long as nobody looks elsewhere. `canUndo`: false once it is undone. */
export type Answer = Readonly<{ said: Told; about: GoalId | null; canUndo: boolean }>;
/** Makes a change, and answers it with what `tell` says. */
export type Change = <T>(
  about: GoalId | null,
  run: () => Outcome<T>,
  tell: (before: Sky, after: Sky, value: T) => Told,
) => Outcome<T>;

export type PageProps = {
  session: SkySession;
  state: SkyState;
  hands: Hands;
  change: Change;
  draftRef: RefObject<Draft | null>;
  answer: Answer | null;
  wrong: Told | null;
  onWrong(said: Told | null): void;
};
/** The words of an answer, and the way to take it back if they do not hold it. */
export const withUndo = ({ said, canUndo }: Answer): Told =>
  !canUndo || said.includes(UNDO) ? said : [...said, said.length > 0 ? " " : "", UNDO, "."];

/** Moves the focus once what was just changed is on the page: with it, not at the next frame, or a key pressed meanwhile would be lost. */
export function useOnceShown() {
  const [then, setThen] = useState<{ run(): void } | null>(null);
  useEffect(() => then?.run(), [then]);
  return (run: () => void) => setThen({ run });
}
