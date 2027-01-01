// The style that is on the page, its season and its light, and the way to others.
import { useEffect, useRef, useState } from "react";
import type { ChoiceStore } from "@/application/ports";
import { SEASONS, type Look } from "./season";
import { loadStyle, type Loaded, type Style, type StyleName } from "./styles";

export type Dressing = Readonly<{
  dressed: Loaded;
  /** The one that was asked for, perhaps still on its way. */
  chosen: StyleName;
  /** It could not be downloaded: the one before stays. */
  hasFailed: boolean;
  choose(name: StyleName): void;
  /** Downloads the other seasons, then the other light, one after the other: the menu is open, and one of them may be chosen. */
  prepare(): void;
}>;

/** The style on the page stays until the next one is there. Only the last one asked for counts. */
export function useDressing(opening: Loaded, store: ChoiceStore, look: Look): Dressing {
  const [dressed, setDressed] = useState(opening);
  const [awaited, setAwaited] = useState<StyleName | null>(null);
  const [hasFailed, setFailed] = useState(false);
  const last = useRef(0);
  const choose = async (name: StyleName) => {
    const turn = ++last.current;
    setAwaited(name);
    setFailed(false);
    const next = await loadStyle(name).catch(() => null);
    await next?.style.ready?.(look);
    if (turn !== last.current) return;
    setAwaited(null);
    if (!next) return setFailed(true);
    setDressed(next);
    store.save(name);
  };
  const prepare = async () => {
    const { time, light } = look;
    const others: readonly Look[] = [...SEASONS.map((_, season) => ({ time: season, light })), { time, light: light === "day" ? "night" : "day" }];
    for (const other of others) await dressed.style.ready?.(other);
  };
  return { dressed, chosen: awaited ?? dressed.name, hasFailed, choose: (name) => void choose(name), prepare: () => void prepare() };
}

/** The season and the light that are on the page: those before stay until the style has what it needs for the next ones. */
export function useShown(look: Look, { ready }: Style): Look {
  const [shown, show] = useState(look);
  useEffect(() => {
    let isLast = true;
    void Promise.resolve(ready?.(look)).then(() => isLast && show(look));
    return () => void (isLast = false);
  }, [look, ready]);
  return ready ? shown : look;
}
