// The style that is on the page, and the way to another one.
import { useRef, useState } from "react";
import type { ChoiceStore } from "@/application/ports";
import { loadStyle, type Loaded, type StyleName } from "./styles";

export type Dressing = Readonly<{
  dressed: Loaded;
  /** The one that was asked for, perhaps still on its way. */
  chosen: StyleName;
  /** It could not be downloaded: the one before stays. */
  hasFailed: boolean;
  choose(name: StyleName): void;
}>;

/** The style on the page stays until the next one is there. Only the last one asked for counts. */
export function useDressing(opening: Loaded, store: ChoiceStore): Dressing {
  const [dressed, setDressed] = useState(opening);
  const [awaited, setAwaited] = useState<StyleName | null>(null);
  const [hasFailed, setFailed] = useState(false);
  const last = useRef(0);
  const choose = async (name: StyleName) => {
    const turn = ++last.current;
    setAwaited(name);
    setFailed(false);
    const next = await loadStyle(name).catch(() => null);
    if (turn !== last.current) return;
    setAwaited(null);
    if (!next) return setFailed(true);
    setDressed(next);
    store.save(name);
  };
  return { dressed, chosen: awaited ?? dressed.name, hasFailed, choose: (name) => void choose(name) };
}
