import { useLayoutEffect, useRef, type ComponentProps } from "react";
import type { SessionError } from "@/application/sky-session";
import type { IsoDate } from "@/domain/goal";
import { t } from "./language";
import { faulty, Refusal } from "./Refusal";

type Props = { title?: string; due?: IsoDate | null; autoFocus?: boolean; error: SessionError | null };

/** The field to correct. */
export const faultyField = (error: SessionError) => (error === "DUE_INVALID" ? "due" : "title");

// Uncontrolled and never remounted, so that a change from elsewhere keeps the typing and the focus.
// React leaves a prefilled input behind when its default changes: an untouched one is moved here.
export function StoredInput({ stored, ...props }: ComponentProps<"input"> & { stored: string }) {
  const input = useRef<HTMLInputElement>(null);
  const previous = useRef(stored);
  useLayoutEffect(() => {
    const field = input.current!;
    // A partly typed date reads as "", yet it is not untouched.
    if (field.value === previous.current && !field.validity.badInput) field.value = stored;
    previous.current = stored;
  }, [stored]);
  return <input {...props} ref={input} defaultValue={stored} />;
}

export function GoalFields({ title = "", due = null, autoFocus = true, error }: Props) {
  const fault = (name: string) => faulty("goal-error", error && faultyField(error) === name ? error : null);
  return (
    <>
      <label>
        {t("goal.title")}
        <StoredInput stored={title} name="title" autoFocus={autoFocus} autoComplete="off" {...fault("title")} />
      </label>
      <label>
        <span>
          {t("goal.due")} <small>{t("common.optional")}</small>
        </span>
        <StoredInput stored={due ?? ""} name="due" type="date" {...fault("due")} />
      </label>
      <Refusal id="goal-error" error={error} />
    </>
  );
}

// null = the date is only partly typed, which the input reports as an empty value.
export function readGoalFields(form: HTMLFormElement): { title: string; due: IsoDate | null } | null {
  const title = form.elements.namedItem("title") as HTMLInputElement;
  const due = form.elements.namedItem("due") as HTMLInputElement;
  return due.validity.badInput ? null : { title: title.value, due: due.value || null };
}
