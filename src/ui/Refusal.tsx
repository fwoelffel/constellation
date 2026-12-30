import type { SessionError } from "@/application/sky-session";
import { errorText } from "./wording";

type Props = { id: string; error: SessionError | null | undefined };

/** Says why something was refused. Its field takes `faulty` with the same id. */
export const Refusal = ({ id, error }: Props) => error && <p role="alert" id={id}>{errorText(error)}</p>;

/** What ties a field to its refusal, for those who listen. */
export const faulty = (id: string, error: SessionError | null | undefined) =>
  error ? { "aria-invalid": true, "aria-describedby": id } : {};
