// The Back button of the browser: it closes what is open, and only then leaves the app.
import { useEffect } from "react";

/** How many things were open at this step of the history. */
const stepOf = () => (history.state as { open?: number } | null)?.open ?? 0;
/** The app went back by itself, and the browser has not followed yet. There is one history, whichever evening it is. */
let isGoing = false;

/** `open`: how many things are, one over the other. `close`: closes the last one, unless what is written there is refused. */
export function useBack(open: number, close: () => void) {
  useEffect(() => {
    /** One step for each thing that is open: also after a refusal, or a page that was loaded again. */
    const follow = () => {
      if (isGoing) return;
      for (let step = stepOf() + 1; step <= open; step++) history.pushState({ open: step }, "");
      if (stepOf() === open) return;
      isGoing = true;
      history.go(open - stepOf());
    };
    const onPop = () => {
      const isOwn = isGoing;
      isGoing = false;
      if (!isOwn && stepOf() < open) close();
      else follow(); // the button that goes forward opens nothing again
    };
    follow();
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  });
}
