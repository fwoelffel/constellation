import type { ComponentProps } from "react";
import type { SessionError } from "@/application/sky-session";
import { Icon } from "./Icon";
import { t } from "./language";
import { faulty, Refusal } from "./Refusal";

type Props = ComponentProps<"input"> & {
  label: string;
  errorId: string;
  error?: SessionError | null;
  action?: string; // the name of the button
  onAdd?: () => void; // inside another form; without it, the button submits its own
};

/** A field and its button, to add to a list. Goes in a `form` or a `div` with the class `add-field`. */
export const AddField = ({ label, errorId, error, action = t("common.add"), onAdd, ...input }: Props) => (
  <>
    <label>
      {label}
      <input autoComplete="off" {...faulty(errorId, error)} {...input} />
    </label>
    <button type={onAdd ? "button" : "submit"} aria-label={action} title={action} onClick={onAdd}>
      <Icon name="plus" />
    </button>
    <Refusal id={errorId} error={error} />
  </>
);
