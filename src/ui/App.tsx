// The size of the page, its typeface, and the evening.
import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { FlagStore, ChoiceStore, SkyFormat, Visits, VisitStore } from "@/application/ports";
import type { SkySession } from "@/application/sky-session";
import { skyOf, type GalaxyId } from "@/domain/galaxy";
import { Air } from "./Air";
import { useDressing, useShown } from "./dressing";
import { useEvening, useSky } from "./evening";
import { planSky, sheetOf, type Size } from "./layout";
import type { Written } from "./pages";
import { isStill } from "./Scene";
import { LIGHTS, nameOf, REVEALS, SEASONS, SECRETS, timeIn, type Light } from "./season";
import type { Loaded } from "./styles";
import { Visit } from "./Visit";
import "./style.css";

type Props = {
  /** The style it opens in, already downloaded. */
  opening: Loaded;
  styleStore: ChoiceStore;
  session: SkySession;
  visits: Visits;
  visitStore: VisitStore;
  pauseStore: FlagStore;
  seasonStore: ChoiceStore;
  accentStore: ChoiceStore;
  ambienceStore: ChoiceStore;
  valleyStore: ChoiceStore;
  goalsStore: ChoiceStore;
  listStore: FlagStore; // every star, beside the sky
  file: SkyFormat;
  isShared: boolean; // the sky comes from the address of the page: nothing here is kept
  onLanguage(): void; // the other one
};

function useChoice<T extends string>(all: readonly T[], store: ChoiceStore) {
  const [chosen, setChosen] = useState(() => all.find((one) => one === store.load()) ?? null);
  const choose = (one: T | null) => {
    setChosen(one);
    store.save(one);
  };
  return [chosen, choose] as const;
}
const darkTheme = matchMedia("(prefers-color-scheme: dark)");
const onTheme = (onChange: () => void) => {
  darkTheme.addEventListener("change", onChange);
  return () => darkTheme.removeEventListener("change", onChange);
};
/** Night with the dark theme of the system, day with the light one. It may change while the page is open. */
const useTheme = () => useSyncExternalStore(onTheme, (): Light => (darkTheme.matches ? "night" : "day"));

export function App({ opening, styleStore, session, visits, visitStore, seasonStore, accentStore, ambienceStore, valleyStore, goalsStore, listStore, ...given }: Props) {
  const { sky, galaxies, notice, today } = useSky(session);
  const [chosenGalaxy, setGalaxy] = useState<GalaxyId | null>(null); // never kept: the app opens on the whole sky
  const shown = useMemo(() => (chosenGalaxy ? skyOf(sky, chosenGalaxy) : sky), [sky, chosenGalaxy]);
  const galaxy = galaxies.find(({ id }) => id === chosenGalaxy) ?? null;
  if (chosenGalaxy && (!galaxy || shown.length === 0)) setGalaxy(null); // deleted, or without a star left to look at
  const [chosen, choose] = useChoice(SEASONS, seasonStore);
  const [accent, chooseAccent] = useChoice(SEASONS, accentStore);
  const [ambience, chooseAmbience] = useChoice(LIGHTS, ambienceStore);
  const [reveal, chooseReveal] = useChoice(REVEALS, valleyStore);
  const [secret, chooseSecret] = useChoice(SECRETS, goalsStore);
  const ofSystem = useTheme();
  const asked = ambience ?? ofSystem;
  const wanted = useMemo(() => ({ time: timeIn(chosen, today), light: asked }), [chosen, today, asked]);
  const dressing = useDressing(opening, styleStore, wanted);
  const { time, light } = useShown(wanted, dressing.dressed.style);
  const { css, skyIn, themeIn, glow } = dressing.dressed.style;
  const [evening, begin] = useEvening(session, visits);

  // Both outlive the evening, which may end before the server answers.
  const [written, setWritten] = useState<readonly Written[]>([]);
  const [lost, setLost] = useState<readonly Written[]>([]);
  const isIn = ({ id }: Written) => sky.some((g) => g.id === id);
  if (written.length > 0 && (notice || !written.every(isIn))) {
    // Without a notice, a star that is missing was taken out on purpose.
    if (notice) setLost([...lost, ...written.filter((star) => !isIn(star))]);
    setWritten(notice ? [] : written.filter(isIn));
  } else if (lost.some(isIn)) setLost(lost.filter((star) => !isIn(star))); // saved after all: only the answer was lost

  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [hasFont, setFont] = useState(false);
  useLayoutEffect(() => {
    const box = root.current!;
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight });
    const watcher = new ResizeObserver(measure);
    watcher.observe(box);
    measure();
    const ready = () => setFont(true);
    // Titles are measured, so they wait for their typeface, but not for long.
    const late = setTimeout(ready, 1500);
    const faces = [300, 400, 700].map((weight) => document.fonts.load(`${weight} 15px "Averia Serif Libre"`));
    void Promise.all(faces).then(ready, ready);
    return () => {
      watcher.disconnect();
      clearTimeout(late);
    };
  }, []);

  const [isListed, setListed] = useState(() => listStore.load());
  const room = size ? sheetOf(size) : 0;
  const sheet = isListed && evening.isKnown && !secret ? room : 0;
  /** Every star slides in beside the sky, or out. The browser moves pictures of them: the valley, slow to draw, is only drawn once, where it will be. */
  const slide = (isOpen: boolean, then?: () => void) => {
    if (!size) return;
    listStore.save(isOpen);
    const draw = () => {
      flushSync(() => setListed(isOpen));
      then?.();
    };
    if (isOpen === isListed || !("startViewTransition" in document) || isStill()) return draw();
    const { style } = document.documentElement;
    style.setProperty("--tn-slide", `${isOpen ? -room : room}px`);
    style.setProperty("--tn-fade", isOpen ? "0.5s" : "0s");
    let isDrawn = false;
    const move = document.startViewTransition(() => {
      removeEventListener("keydown", hurry, true);
      if (!isDrawn) draw();
    });
    /** The browser first takes a picture, up to half a second on a slow device. A key does not wait for it: the page is there at once, without sliding. */
    const hurry = (event: KeyboardEvent) => {
      removeEventListener("keydown", hurry, true);
      isDrawn = true;
      move.skipTransition();
      draw();
      // It was meant for what had the focus: it is sent again to what has it now.
      event.stopImmediatePropagation();
      if (!document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", event))) event.preventDefault();
    };
    addEventListener("keydown", hurry, true);
    move.ready.catch(() => {}); // skipped, another one took its place, or the page is hidden: it is drawn all the same
  };
  // `hasFont` counts: the widths of the titles depend on it.
  const plans = useMemo(() => {
    if (!size || !hasFont) return null;
    const view = { w: size.w - sheet, h: size.h };
    return { near: planSky(shown, view, false), whole: planSky(shown, view, true) };
  }, [shown, size, sheet, hasFont]);
  return (
    <div className="tn-app" data-light={light} data-season={nameOf(time)} style={{ background: skyIn({ time, light }, today) }} ref={root}>
      <style>{css}</style>
      <meta name="theme-color" content={themeIn({ time, light }, today)} />
      <Air color={glow} />
      {plans && (
        <Visit
          key={evening.n}
          session={session}
          evening={evening}
          shown={shown}
          galaxy={galaxy}
          onGalaxy={setGalaxy}
          chosen={chosen}
          onSeason={choose}
          accent={accent}
          onAccent={chooseAccent}
          ambience={ambience}
          onAmbience={chooseAmbience}
          reveal={reveal}
          onReveal={chooseReveal}
          secret={secret}
          onSecret={chooseSecret}
          light={light}
          dressing={dressing}
          plans={plans}
          sheet={sheet}
          onList={room > 0 && slide}
          onNewDay={(today) => begin(today, visitStore.open(today))}
          lost={lost}
          setLost={setLost}
          onWritten={(star) => setWritten((stars) => [...stars, star])}
          {...given}
        />
      )}
    </div>
  );
}
