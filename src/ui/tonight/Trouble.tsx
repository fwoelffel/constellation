// What is said when the sky cannot be read, or not kept.
import { useEffect, useRef, useState } from "react";
import type { SkyFormat } from "@/application/ports";
import type { SkySession, SkyState } from "@/application/sky-session";
import type { Written } from "./pages";
import { Mark, Path, Word } from "./sentence";
import { sayLost, sayTrouble, sayUnread } from "./words";

/** The way out of a page that does not keep anything. */
function saveCopy(state: SkyState, file: SkyFormat) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([file.format(state)], { type: "application/json" }));
  link.download = `constellation-${state.today}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000); // Safari reads it after the click
}

/** Above everything else that is said, for as long as it is true. */
type TroubleProps = { state: SkyState; file: SkyFormat; lost?: readonly Written[] };
export const Trouble = ({ state, file, lost = [] }: TroubleProps) => (
  <p className="tn-more tn-trouble" role="status">
    {[sayTrouble(state), sayLost(lost.map(({ title }) => title.trim()))].filter(Boolean).join(" ")}
    {state.storage === "unsaved" && (
      <>
        {" "}
        <Word kind="value" onPress={() => saveCopy(state, file)}>
          Take a copy
        </Word>
        .
      </>
    )}
  </p>
);

/** A sky that cannot be read is not an empty one, and only leaves if it is asked twice. */
type UnreadProps = { session: SkySession; state: SkyState; isShared: boolean };
export function Unread({ session, state, isShared }: UnreadProps) {
  const [isAsking, setAsking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const isOffline = state.storage === "offline";
  const isAsked = isAsking && !isOffline;
  useEffect(() => {
    box.current!.querySelector<HTMLElement>("p")!.focus({ preventScroll: true });
  }, [isAsking]);
  return (
    <div
      ref={box}
      onKeyDown={(event) => {
        if (event.key === "Escape") setAsking(false);
      }}
    >
      <p className="tn-say" role="status" tabIndex={-1} data-speech>
        {isAsked
          ? "Start from an empty sky? It takes the place of the one that cannot be read, which will be gone for good."
          : sayUnread(isOffline, isShared)}
      </p>
      <div className="tn-acts">
        {isAsked ? (
          <>
            <Path to="back" onPress={() => setAsking(false)}>
              Keep it as it is
            </Path>
            <Word kind="deed" onPress={() => session.startOver()}>
              <Mark of="cross" />
              Start from an empty sky
            </Word>
          </>
        ) : (
          !isOffline && !isShared && <Path onPress={() => setAsking(true)}>Start from an empty sky</Path>
        )}
      </div>
    </div>
  );
}
