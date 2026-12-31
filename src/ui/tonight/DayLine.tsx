import { useEffect, useState, type RefObject } from "react";
import { isDay } from "@/domain/goal";
import { t } from "../language";

/** A day is only kept once it is whole: while its year is typed, it is one of the first century. */
export const isWholeDay = (field: HTMLInputElement | null, day: string) =>
  day ? isDay(day) && day > "1900" : !field?.validity.badInput;

/** Safari on an iPhone writes today in an empty field as soon as its calendar opens (WebKit bug 223465): nobody chose it. Only the browsers of an iPhone or an iPad know this property. */
export const isUnasked = (found: string, day: string, today: string) =>
  found === "" && day === today && CSS.supports("-webkit-touch-callout", "none");

type DayLineProps = {
  field: RefObject<HTMLInputElement | null>;
  value: string;
  name: string;
  max?: string | undefined;
  none: string;
  isWrong: boolean;
  onChange(value: string): void;
  onKeep(): void;
  onNone(): void;
};
/** The calendar opens under the sentence, which already says the day being chosen. */
export function DayLine({ field, value, name, max, none, isWrong, onChange, onKeep, onNone }: DayLineProps) {
  const [first] = useState(value); // left to the browser from then on: Firefox drops a half-typed date that React writes back
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    if (field.current?.closest("[data-keys]")) return; // the calendar would take the figures that are typed
    try {
      field.current?.showPicker();
    } catch {
      /* some browsers only open it from the field itself */
    }
  }, [field]);
  return (
    <form
      className="tn-acts"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onKeep();
      }}
    >
      <input
        ref={field}
        type="date"
        aria-label={name}
        aria-invalid={isWrong}
        aria-describedby={isWrong ? "tn-wrong" : undefined}
        defaultValue={first}
        max={max}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="submit" className="tn-do">
        {t("tonight.page.keepDay")}
      </button>
      <button type="button" className="tn-do" onClick={onNone}>
        {none}
      </button>
    </form>
  );
}
