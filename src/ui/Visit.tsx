// A visit under the sky: what the nights did, one constellation after the other, then the whole sky.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import type { DraftStore, FlagStore, SkyFormat, StoredSky, Written } from "@/application/ports";
import type { SkySession, SkyState } from "@/application/sky-session";
import { skyOf, type Galaxy, type GalaxyId } from "@/domain/galaxy";
import { daysUntil, type Goal, type GoalId, type IsoDate, type Sky } from "@/domain/goal";
import { t } from "./language";
import { Dust, Snow } from "./Air";
import { useBack } from "./back";
import { useSky, type Evening } from "./evening";
import { EveryStar } from "./EveryStar";
import { foundOf } from "./found";
import { isLone, isPhone, liftOf, voiceTop, type Plan, type Stop } from "./layout";
import { useNights, waveOf } from "./nights";
import { lightOn, useOnceShown, withDraft, withUndo, type Answer, type Change, type Draft, type WritingProps } from "./pages";
import { Scene, Turning, type Wave } from "./Scene";
import { nameOf, timeIn, wholeOf, type Light, type Reveal, type Season, type Secret } from "./season";
import { Hill } from "./diorama/Hill";
import { hillIn, interfaceIn, skyIn } from "./diorama/palette";
import { prepare, useShown } from "./diorama/pictures";
import { Weather } from "./diorama/Weather";
import { WriteLine } from "./Lines";
import { Mark, Path, pressNearest, Say, Wrong, type Hands } from "./sentence";
import { Story } from "./Story";
import { Dots, Handle, Screen } from "./Tour";
import { Menu, Replace } from "./Transfer";
import { saveCopy, Trouble, Unread } from "./Trouble";
import { Wish } from "./Wish";
import { settle, type Grip } from "./turn";
import {
  dayAfter,
  isLongAway,
  kindOfStop,
  litSince,
  sayAgain,
  sayDark,
  sayDay,
  sayEnd,
  sayFailed,
  sayLater,
  sayLit,
  sayRefusal,
  sayRest,
  sayReturn,
  sayStop,
  sayTaken,
  sayUndone,
  sayUnlinked,
  starOf,
  tourOf,
  type Deed,
  type Edit,
  type Told,
} from "./words";

type Mode = "arrival" | "visit" | "rest" | "around" | "end"; // rest: what the visit did not stop at
/** The stars asked about at other stops than this one. */
const askedBefore = (asked: ReadonlyMap<GoalId, GoalId>, stop: GoalId) =>
  new Set([...asked].flatMap(([id, at]) => (at === stop ? [] : [id])));

type VisitProps = WritingProps & {
  session: SkySession;
  evening: Evening;
  /** The sky on screen: all of it, or the one of a galaxy. */
  shown: Sky;
  galaxy: Galaxy | null;
  onGalaxy(id: GalaxyId | null): void;
  /** The season chosen; null: the one of the day that is shown. */
  chosen: Season | null;
  onSeason(season: Season | null): void;
  /** The ambience chosen; null: the one of the system. `light` is the one that is seen. */
  ambience: Light | null;
  onAmbience(ambience: Light | null): void;
  /** What the valley shows without waiting for its stars; null: nothing. */
  reveal: Reveal | null;
  onReveal(reveal: Reveal | null): void;
  /** The goals are hidden: only the sky and the valley are left, to be looked at. */
  secret: Secret | null;
  onSecret(secret: Secret | null): void;
  light: Light;
  plans: { near: Plan; whole: Plan };
  sheet: number; // px taken by every star, on its page beside the sky
  onList: ((isOpen: boolean, then?: () => void) => void) | false; // `then`: once it is there, or gone; false: no room beside the sky, the page covers it
  pauseStore: FlagStore;
  draftStore: DraftStore;
  file: SkyFormat;
  isShared: boolean;
  onNewDay(today: IsoDate): void;
  onLanguage(): void;
  lost: readonly Written[];
};
export function Visit({
  session: all,
  evening,
  shown: sky,
  galaxy,
  onGalaxy,
  chosen,
  onSeason,
  ambience,
  onAmbience,
  reveal,
  onReveal,
  secret,
  onSecret,
  light,
  plans: { near, whole },
  sheet,
  onList,
  pauseStore,
  draftStore,
  file,
  isShared,
  onNewDay,
  onLanguage,
  lost,
  setLost,
  onWritten,
}: VisitProps) {
  const { visits } = evening;
  /** What is written while looking at a galaxy joins it, or it would not be seen. */
  const session = useMemo((): SkySession => {
    if (!galaxy) return all;
    const addGoal: SkySession["addGoal"] = (input) => {
      const added = all.addGoal(input);
      if (!added.ok) return added;
      const now = all.getState().sky;
      if (skyOf(now, galaxy.id).some((g) => g.id === added.value)) return added;
      const { galaxyIds = [] } = now.find((g) => g.id === added.value)!;
      const joined = all.setGalaxies(added.value, [...galaxyIds, galaxy.id]);
      return joined.ok ? added : joined;
    };
    return { ...all, addGoal };
  }, [all, galaxy]);
  const state = useSky(all);
  const { today, galaxies } = state;
  const [chosenMode, setMode] = useState<Mode>("arrival");
  const [turned, setTurned] = useState<number | null>(null); // centre of the view, once it has left the one of its constellation
  /** The main star in front of you. By its name, as a change can move it in the order; `at` is where it stood, once it is gone. */
  const [faced, setFaced] = useState<{ id: GoalId | null; at: number }>({ id: null, at: 0 });
  const [hasTurned, setHasTurned] = useState(false);
  const [openId, setOpen] = useState<GoalId | null>(null);
  const [start, setStart] = useState<Edit | null>(null); // the word its page opens on
  const isUnread = !evening.isKnown; // no star to show is not an empty sky
  const [page, setPage] = useState<"index" | "wish" | "import" | null>(sky.length === 0 && !isUnread && !secret ? "wish" : null); // the first goal is written at once
  const [picked, setPicked] = useState<StoredSky | null>(null); // the sky of a file, which waits for an answer
  const [wave, setWave] = useState<Wave | null>(null);
  /** The last change, with everything as it was before: it can be taken back until the next one, wherever you look. */
  const [last, setLast] = useState<
    (Answer & { key: number; before: StoredSky; after: Pick<SkyState, "sky" | "galaxies"> }) | null
  >(null);
  const [isTold, setTold] = useState(false); // its answer is on screen, until you look elsewhere
  /** The whole sky as it was found tonight. Until the first change made here, what arrives was there before: the server may answer late. */
  const [found, setFound] = useState<Sky | null>(null);
  const isFirstEvening = (found ?? state.sky).length === 0;
  /** As it was found too, but only what is on screen. */
  const first = useMemo(() => {
    if (!found || !galaxy) return found ?? sky;
    const was = new Map(found.map((g) => [g.id, g]));
    return sky.flatMap(({ id, parentIds }) => (was.has(id) ? [{ ...was.get(id)!, parentIds }] : []));
  }, [found, galaxy, sky]);
  const fresh = useMemo(() => litSince(first, evening.day, evening.visits), [first, evening]);
  const since = useMemo(() => litSince(first, evening.day, { ...evening.visits, isAgain: false }), [first, evening]);
  const [tour, setTour] = useState<readonly GoalId[]>([]); // chosen when the visit begins, so that lighting a star does not reorder it
  const [tourAt, setTourAt] = useState(0); // how far it went
  /** The stars this visit asked about, and at which stop: passing one by was an answer. */
  const [asked, setAsked] = useState<ReadonlyMap<GoalId, GoalId>>(new Map());
  const [wrong, setWrong] = useState<Told | null>(null);
  const away = visits.last ? daysUntil(today, visits.last) : 0;
  const [day, setDay] = useNights(!visits.isAgain && isLongAway(away) && sky.length > 0 ? -away : 0);
  const [isHeld, setHeld] = useState(() => pauseStore.load());
  const [grip, setGrip] = useState<(Grip & { hill: number }) | null>(null); // `hill`: what the hill still had to go
  const drag = useRef<{ x: number; y: number; from: number; moved: boolean } | null>(null);
  const voice = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const draft = useRef<Draft | null>(null);
  /** Beside the sky, the page of every star has its own: the name of a galaxy, and its last line. */
  const [naming, writing] = [useRef<Draft | null>(null), useRef<Draft | null>(null)];
  const drafts = [naming, writing, draft];
  const saying = useRef<Told>([]); // what the stop says now
  /** Where the focus goes back to, once this page is closed. */
  const opener = useRef("");
  const [isFromWish, setFromWish] = useState(false);
  const [isFromList, setFromList] = useState(false);
  const [listAt, setListAt] = useState<{ id: GoalId | null } | null>(null); // where the page of every star was asked to open

  if (sheet > 0 && page === "index") setPage(null); // the window has grown: it has its place beside the sky

  const { size } = near;
  const { w: W } = size;
  const phone = isPhone(size);
  // On a phone the visit stops everywhere, in the order of the sky: nothing is left to look around for.
  const mode: Mode =
    phone && (chosenMode === "around" || chosenMode === "rest")
      ? "visit"
      : !phone && chosenMode === "visit" && (secret || tour.length === 0)
        ? "around"
        : chosenMode;
  const clamp = (x: number) => Math.min(Math.max(x, W / 2), Math.max(W / 2, near.width - W / 2));
  const isWhole = page === "wish" || mode === "arrival" || mode === "rest" || mode === "end";
  const isLow = (mode === "end" || (secret !== null && isWhole)) && !page;
  const end = near.stops.length - 1;
  const stopAt = (id: GoalId | null | undefined) => near.stops.findIndex(({ root: main }) => main.id === id);
  const stop = stopAt(faced.id) >= 0 ? stopAt(faced.id) : Math.max(0, Math.min(faced.at, end));
  const facing: Stop | undefined = near.stops[stop];
  const centre = grip && turned !== null ? turned : clamp(turned ?? facing?.centre ?? 0); // a finger pulls the sky past its ends
  const aloneAt = phone ? near.stops.findIndex(({ root: main }) => isLone(sky, main)) : -1; // they share the last screen
  const isAlone = aloneAt >= 0 && stop >= aloneAt;
  const hasRows = phone && mode === "visit"; // the answer is under them, and what is said over them stays
  const opened = state.sky.find((g) => g.id === openId); // with all its links
  const open = opened?.id ?? null;
  const [gone, setGone] = useState(0);
  if (openId !== null && !opened) {
    setOpen(null); // forgotten for good, so that it does not come back with the star
    setGone(gone + 1);
  }
  // The star you look at is never hidden: outside of the galaxy, it brings the whole sky back.
  const isOutside = open !== null && !sky.some((g) => g.id === open);
  useLayoutEffect(() => {
    if (isOutside) onGalaxy(null);
  }, [isOutside, onGalaxy]);
  /** What a star brings to the valley on screen: in a galaxy, one whose parent is elsewhere is a main star. */
  const foundHere = useCallback(
    (goal: Goal) => foundOf({ ...goal, parentIds: sky.find((g) => g.id === goal.id)?.parentIds ?? goal.parentIds }),
    [sky],
  );
  const isPassing = mode === "arrival" && day < 0;
  const isTour = hasRows && !secret && (!page || page === "index") && !opened && !!facing && !isUnread;
  const [tall, setTall] = useState<Mode | null>(null); // where a sentence did not fit: the hill stays high until the next step, rather than follow each word
  const isRaised = phone && ((page !== null && page !== "index") || open !== null || (tall === mode && !isTour));
  const hillTop = voiceTop(size, isLow) - (isRaised ? liftOf(size) : 0);
  const roomLow = size.h - voiceTop(size, isLow) - 4; // as in `.tn-voice`
  useLayoutEffect(() => {
    if (!phone || isTour) return;
    const words = voice.current!;
    const watcher = new ResizeObserver(() => words.scrollHeight > roomLow && setTall(mode));
    watcher.observe(words);
    return () => watcher.disconnect();
  }, [phone, isTour, mode, roomLow]);

  // A change made elsewhere, by a planned day or another tab, or not kept by the server, makes the answer stale.
  const live = last && last.after.sky === state.sky && last.after.galaxies === galaxies ? last : null;
  const answer = isTold ? live : null;

  /** The words have changed: the keyboard and screen readers go back to them. */
  const goToWords = (...places: string[]) => {
    voice.current?.scrollTo(0, 0);
    const page = document.querySelector(".tn-index[aria-modal]") ?? voice.current;
    [...places, "[data-answer]", "h2, [data-speech]", ".tn-ink"]
      .map((place) => page?.querySelector<HTMLElement>(place))
      .find(Boolean)
      ?.focus({ preventScroll: true });
  };
  const onceShown = useOnceShown();
  const speak = (...places: string[]) => onceShown(() => goToWords(...places));
  /** Only if what had the focus is gone. */
  const speakIfLost = () =>
    onceShown(() => {
      if (document.activeElement === document.body) goToWords();
    });
  const hush = () => {
    setTold(false);
    setWrong(null);
  };
  /** Before looking elsewhere: false if what is written is refused, and stays. */
  const leave = () => {
    return drafts.every((one) => {
      if (one.current && !one.current.keep()) return false;
      one.current = null;
      return true;
    });
  };
  /** Only turns the view: what is written or said stays. */
  const aim = (at: number) => {
    if (at !== stop) setHasTurned(true);
    setFaced({ id: near.stops[at]?.root.id ?? null, at });
    setTurned(null);
  };
  const face = (next: number, keepOpen = false) => {
    if (!leave()) return;
    if (mode === "visit" && facing)
      setAsked(
        new Map([
          ...saying.current.flatMap((part) =>
            typeof part === "object" && "do" in part && part.do === "light" ? [[part.goal.id, facing.root.id] as const] : [],
          ),
          ...asked,
        ]),
      );
    aim(Math.max(0, Math.min(next, end)));
    setDay(0);
    hush();
    if (!keepOpen) {
      setOpen(null);
      speak();
    }
  };
  const go = (next: Mode, at = stop) => {
    if (!leave()) return;
    setMode(next);
    setPage(null);
    face(at);
  };

  const others = useMemo(() => near.stops.map(({ root: main }) => main).filter(({ id }) => !tour.includes(id)), [near, tour]);
  /** `from`: the visit begins with the constellation in front of you, or goes on from it if it was left on the way. */
  const begin = (from?: number) => {
    if (phone) return go("visit", 0);
    const ids = tourOf(
      sky,
      near.stops.map(({ root: main }) => main),
      today,
      visits.last,
      fresh,
    ).map((g) => g.id);
    const here = from === undefined ? undefined : near.stops[from]?.root.id;
    const told = here && tourAt < tour.length - 1 ? tour.slice(0, tourAt + 1).filter((id) => id !== here) : [];
    const next = here ? [...new Set([...told, here, ...ids])] : ids;
    setTour(next);
    setTourAt(told.length);
    if (told.length === 0) setAsked(new Map());
    go("visit", stopAt(next[told.length]));
  };
  // A main star that was just taken out or linked is no longer a stop; the one that took its place may be told already.
  const nextAt = tour.findIndex((id, i) => i > tourAt && stopAt(id) >= 0 && (isTold || id !== facing?.root.id));
  const previousAt = tour.findLastIndex((id, i) => i < tourAt && stopAt(id) >= 0);
  const visitAt = (i: number) => {
    if (!leave()) return;
    setTourAt(i);
    go("visit", stopAt(tour[i]));
  };
  /** On a phone. `isSwipe`: from one star without links to the next, instead of past them all. */
  const turnPage = (way: 1 | -1, isSwipe = false) => {
    if (mode === "arrival") return way > 0 ? begin() : undefined;
    if (mode === "end") return way < 0 ? go("visit", aloneAt < 0 ? end : aloneAt) : undefined;
    if (isAlone && !isSwipe) return way > 0 ? go("end") : go(aloneAt > 0 ? "visit" : "arrival", Math.max(0, aloneAt - 1));
    if (stop + way < 0) return go("arrival", 0);
    if (stop + way > end) return go("end");
    go("visit", stop + way);
  };
  const goOn = () => {
    if (phone) return turnPage(1);
    if (nextAt >= 0) visitAt(nextAt);
    else go(others.length > 0 ? "rest" : "end");
  };
  const goBack = () => {
    if (phone) return turnPage(-1);
    const last = tour.findLastIndex((id) => stopAt(id) >= 0);
    if (mode === "visit") {
      if (previousAt >= 0) visitAt(previousAt);
    } else if (last < 0) begin();
    else if (mode === "end" && others.length > 0) go("rest");
    else visitAt(last);
  };

  /** Where to look to see this star; null if it, or its double, is already in front of you. */
  const sightOf = (id: GoalId, from = centre) => {
    const at = near.stopOf.get(id) ?? 0;
    const isElsewhere = isWhole || at !== stop;
    if (!isWhole && isElsewhere && near.guests.some((g) => g.goal.id === id && g.stop === stop)) return null;
    const to = near.stops[at]!;
    const x = near.xs.get(id) ?? 0;
    const isAside = Math.abs(x - (isElsewhere ? to.centre : from)) > W / 2 - 60;
    // Past an end of its constellation, the view would face another one.
    const seen = Math.min(Math.max(x, to.x0 + W / 2), to.x0 + to.w - W / 2);
    return isElsewhere || isAside ? { at, isElsewhere, turned: isAside && to.w > W ? seen : null } : null;
  };
  const turnTo = (id: GoalId) => {
    const sight = sightOf(id);
    if (!sight) return;
    if (sight.isElsewhere) face(sight.at, true);
    setTurned(sight.turned);
  };
  // A change can move the open star to another constellation, or aside in its own: the view follows it.
  const [placed, setPlaced] = useState(near);
  if (near !== placed) {
    setPlaced(near);
    // In a view of another width, the same part of the same constellation stays in front of you.
    const was = placed.stops.find(({ root: main }) => main.id === facing?.root.id);
    const isMoved = turned !== null && facing && was && near.size.w !== placed.size.w;
    const kept = isMoved ? settle(near, clamp(facing.centre + ((turned - was.centre) * facing.w) / was.w)) : centre;
    if (isMoved) setTurned(kept);
    const sight = open && near.stopOf.has(open) ? sightOf(open, kept) : null;
    if (sight) {
      aim(sight.at);
      setTurned(sight.turned);
    }
  }
  // There, all of the land is in its place at once.
  useLayoutEffect(() => {
    for (const way of view.current!.getAnimations({ subtree: true }))
      if (way instanceof CSSTransition && way.transitionProperty === "transform") way.finish();
  }, [W]);
  const openStar = (id: GoalId, on: Edit | null = null) => {
    if (!leave()) return;
    const word = (document.activeElement as HTMLElement | null)?.dataset["word"];
    opener.current = word && voice.current?.contains(document.activeElement) ? word : "";
    setFromWish(page === "wish");
    setFromList(sheet > 0 && !!document.activeElement?.closest(".tn-index"));
    if (isWhole) setMode(phone ? "visit" : "around");
    turnTo(id);
    setPage(null);
    hush();
    setStart(on);
    setOpen(id);
    voice.current?.scrollTo(0, 0);
  };
  const closeStar = () => {
    if (!leave()) return;
    const id = open;
    hush();
    setOpen(null);
    if (isFromWish) return setPage("wish");
    const word = opener.current;
    onceShown(() => {
      const star =
        (isFromList && document.getElementById(`tn-row-${id}`)) ||
        (word && voice.current?.querySelector<HTMLElement>(`[data-word="${word}"]`)) ||
        document.getElementById(`tn-star-n-${id}`);
      if (!star?.checkVisibility({ visibilityProperty: true })) return goToWords();
      star.focus({ preventScroll: true });
      if (voice.current?.contains(star)) star.scrollIntoView({ block: "nearest" });
    });
  };

  const openPage = (next: "index" | "wish" | "import", at: GoalId | null = null) => {
    if (!leave()) return;
    if (page === next) return next === "wish" ? speak(".tn-ink") : undefined;
    if (next === "index") setListAt({ id: at });
    if (next === "index" && onList) return onList(true);
    opener.current = (document.activeElement as HTMLElement | null)?.dataset["word"] ?? "";
    hush();
    setPage(next);
  };
  const closeList = () => {
    if (!onList || !leave()) return;
    onList(false, () => document.getElementById("tn-open-index")?.focus());
  };
  /** The focus goes back to the word that opened the page. */
  const closePage = () => {
    if (!leave()) return;
    if (page === "wish" && isFirstEvening && session.getState().sky.length > 0) return go("end"); // the first evening is over
    const [from, word] = [page, opener.current];
    hush();
    setPage(null);
    onceShown(() => {
      const opening =
        (word && voice.current?.querySelector<HTMLElement>(`[data-word="${word}"]`)) ||
        document.getElementById(`tn-open-${from}`);
      if (opening) opening.focus();
      else goToWords();
    });
  };

  const close = () => (page ? closePage() : closeStar());
  // The first evening begins with writing: nothing is under it to go back to.
  const pages = [page, open && isFromWish && "wish"].filter((one) => one && !(one === "wish" && isFirstEvening));
  useBack(pages.length + (open ? 1 : 0), close);

  /** Nothing that tells a goal stays open. The visit starts again, whichever way it goes. */
  const chooseSecret = (next: Secret | null) => {
    if (!leave()) return;
    hush();
    setOpen(null);
    setPage(null);
    setMode("arrival");
    onSecret(next);
  };

  /** Another sky: the visit starts again. */
  const lookAt = (id: GalaxyId | null) => {
    if (!leave()) return;
    hush();
    setOpen(null);
    setPage(null);
    setMode("arrival");
    setTour([]);
    setWave(null);
    setDay(0);
    aim(0);
    onGalaxy(id);
    speak();
  };
  /** Around the star that is open, which stays in front of you. */
  const lookAround = (id: GalaxyId | null) => {
    if (!leave()) return;
    hush();
    setTour([]);
    setWave(null);
    onGalaxy(id);
    speak("h2");
  };
  const wholeName = t(galaxy ? "galaxy.whole" : "visit.wholeSky");

  const change: Change = (about, run, tell) => {
    const before = session.getState();
    const { sky: was, galaxies: groups } = before;
    const outcome = run();
    const after = session.getState();
    if (!outcome.ok) {
      if (after.sky !== was || after.galaxies !== groups) session.importSky(before); // half done
      const goal = was.find(({ id }) => id === about);
      setWrong(sayRefusal(outcome.error, was, after.today, goal));
      return outcome;
    }
    setFound(found ?? was);
    const said = tell(was, after.sky, outcome.value);
    setWave(waveOf(was, after.sky, about ?? was[0]?.id ?? ""));
    setLast({
      said,
      about: about ?? said.map(starOf).find(Boolean)?.id ?? null,
      canUndo: true,
      key: performance.now(),
      before,
      after,
    });
    setTold(true);
    setWrong(null);
    return outcome;
  };
  const undo = () => {
    if (!live) return;
    const { sky: was, storage } = session.getState();
    if (storage === "offline") return setWrong(sayRefusal("SKY_OFFLINE", was, today));
    session.importSky(live.before);
    const after = session.getState();
    setWave(null);
    setLast({ ...live, said: sayUndone(was, after.sky, live.about), canUndo: false, key: performance.now(), after });
    setTold(true);
    setWrong(null);
    if (open && !after.sky.some((g) => g.id === open)) setOpen(null);
    if (page === "wish") speak(".tn-ink");
    else speak();
  };

  /** The sky of a file is told as one that was found: its stars are not new tonight. */
  const replace = (stored: StoredSky) => {
    const outcome = change(
      null,
      () => {
        if (session.getState().storage === "offline") return { ok: false, error: "SKY_OFFLINE" };
        session.importSky(stored);
        return { ok: true, value: undefined };
      },
      () => [],
    );
    if (!outcome.ok) return;
    setFound(null);
    setWave(null);
    setTour([]);
    setPage(null);
    setOpen(null);
    setMode("arrival");
    aim(0);
    setDay(0);
    hush();
    speak();
  };
  const pick = (stored: StoredSky | null) => {
    const { storage, sky: mine, galaxies: groups } = session.getState();
    if (stored && storage !== "unreadable" && mine.length + groups.length === 0) return replace(stored);
    setPicked(stored);
    openPage("import");
    speak();
  };
  /** What is asked from any sentence; the guide then says what it did. */
  const onDeed = (deed: Deed, isMark = false) => {
    if (!leave()) return;
    const { goal } = deed;
    const { id } = goal;
    const isHere = !open && !hasRows && (mode === "visit" || mode === "around"); // the visit goes on with its next question
    const outcome = {
      light: () =>
        change(
          id,
          () => lightOn(session, goal),
          (before, after) =>
            sayLit(
              before,
              after,
              goal,
              isHere ? (facing?.root ?? null) : null,
              today,
              foundHere,
              isHere && facing ? askedBefore(asked, facing.root.id) : undefined,
            ),
        ),
      dark: () =>
        change(
          id,
          () => session.setDone(id, false),
          (before, after) => sayDark(before, after, goal),
        ),
      fail: () =>
        change(
          id,
          () => session.setFailed(id, true),
          (before, after) => sayFailed(before, after, goal),
        ),
      again: () =>
        change(
          id,
          () => session.setFailed(id, false),
          (before, after) => sayAgain(before, after, goal),
        ),
      out: () =>
        change(
          id,
          () => session.removeGoal(id),
          (before, after) => sayTaken(before, after, goal),
        ),
      unlink: () => {
        const { parent } = deed as Extract<Deed, { do: "unlink" }>;
        return change(
          id,
          () => session.unlinkGoals(parent.id, id),
          (before, after) => sayUnlinked(before, after, goal, parent),
        );
      },
    }[deed.do]();
    if (outcome.ok && deed.do === "out") setOpen(null);
    if (outcome.ok && !isMark) speak();
    else speakIfLost();
  };
  /** In a list, the focus stays on the star that was pressed. */
  const onMark = (goal: Goal) => {
    const star = document.activeElement;
    onDeed({ do: goal.done ? "dark" : "light", goal, words: "" }, true);
    // The answer comes up from below, and could cover it.
    requestAnimationFrame(() => star?.closest(".tn-line")?.scrollIntoView({ block: "nearest" }));
  };
  const hands: Hands = {
    onOpen: openStar,
    onDeed,
    onSet: ({ goal, set }) => openStar(goal.id, set),
    onUndo: undo,
    onMore: (at) => openPage("index", at),
  };

  // An installed app stays open for weeks: seen again on another day, it tells the return.
  useEffect(() => {
    const onSeen = () => {
      // It may be loaded again, or closed for good by the phone, without another word.
      if (document.visibilityState !== "visible")
        return draftStore.save(drafts.reduce((stars, { current }) => withDraft(stars, current), lost));
      session.refreshDay();
      const now = session.getState().today;
      if (now !== evening.day && leave()) onNewDay(now);
    };
    document.addEventListener("visibilitychange", onSeen);
    return () => document.removeEventListener("visibilitychange", onSeen);
  });
  // The evening before had the focus, and so may a star taken out by another device, or an answer the server did not keep.
  useEffect(() => {
    if ((gone > 0 || state.notice || evening.n > 0) && document.activeElement === document.body) goToWords();
  }, [gone, state.notice, evening.n]);

  const nearest = (x: number) =>
    near.stops.reduce(
      (best, s, i) =>
        Math.abs(s.centre - x) - s.w / 2 < Math.abs(near.stops[best]!.centre - x) - near.stops[best]!.w / 2 ? i : best,
      0,
    );
  const pan = (by: number) => {
    if (!leave()) return;
    const next = settle(near, clamp(centre + by), by);
    if (mode === "visit") setMode("around");
    aim(nearest(next));
    setTurned(next);
    setHasTurned(true);
    hush();
    if (nearest(next) === stop) speakIfLost();
    else speak();
  };

  // Before the paint: a key pressed as soon as a page is shown would still act on the one before.
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        document.querySelector(":popover-open") || // the menu, or “About”: it takes Escape for itself
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        (event.key !== "Escape" && (event.target as Element).closest("input, select, [contenteditable]"))
      )
        return;
      const turn = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (event.key === "Escape") {
        if (drafts.some((one) => one.current?.drop())) return;
        if (page || open) close();
        else if (sheet > 0 && document.activeElement?.closest(".tn-index")) closeList();
      } else if (isUnread || (secret && (event.key === "i" || event.key === "n"))) return;
      else if (event.key === "i") {
        event.preventDefault(); // or a title that is refused, and gets the focus back, would take the letter
        if (page === "index") closePage();
        else if (sheet > 0) closeList();
        else openPage("index");
      } else if (event.key === "n") {
        event.preventDefault();
        openPage("wish");
      } else if (turn && !page && facing) {
        event.preventDefault();
        // A wide constellation is crossed before it is left.
        const edge = facing.w > W ? (turn > 0 ? facing.x0 + facing.w - W / 2 : facing.x0 + W / 2) : centre;
        if (mode === "visit" && (edge - centre) * turn > 1)
          return setTurned(turn > 0 ? Math.min(edge, centre + W * 0.6) : Math.max(edge, centre - W * 0.6));
        if (mode === "around") pan(turn * W * 0.3);
        else if (turn < 0) {
          if (mode !== "arrival") goBack();
        } else if (mode === "visit") goOn();
        else if (mode === "arrival") begin();
        else if (mode === "rest") go("end");
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || (isWhole && (!phone || page))) return;
    // Under a finger, the words turn the sky as well as the sky itself.
    if (event.currentTarget === voice.current && (event.pointerType === "mouse" || (event.target as Element).closest("input"))) return;
    drag.current = { x: event.clientX, y: event.clientY, from: centre, moved: false };
  };
  const onMove = (event: PointerEvent) => {
    const hold = drag.current;
    if (!hold) return;
    if (!hold.moved) {
      const way = Math.sign(hold.x - event.clientX);
      if (Math.abs(hold.x - event.clientX) < 7) return;
      hold.moved = true;
      hold.x -= way * 7; // the sky starts from where it is, without a jump
      event.currentTarget.setPointerCapture(event.pointerId);
      const box = view.current!;
      const shiftOf = (layer: string) => new DOMMatrix(getComputedStyle(box.querySelector(layer)!).transform).e;
      setGrip({
        from: centre,
        land: isWhole ? centre : W / 2 - shiftOf('.tn-scene:not([inert]) [data-land]'),
        x: hold.x - box.getBoundingClientRect().left - W / 2,
        hill: -shiftOf(".tn-hills") - hillAt(),
      });
    }
    if (isWhole) return;
    const pulled = hold.from + hold.x - event.clientX;
    const next = event.pointerType === "mouse" ? clamp(pulled) : pulled;
    if (event.pointerType === "mouse") {
      if (mode === "visit" && !phone) setMode("around");
      if (nearest(next) !== stop) {
        aim(nearest(next));
        hush();
      }
    }
    setTurned(next);
  };
  const onUp = (event: PointerEvent) => {
    const hold = drag.current;
    drag.current = null;
    if (!hold?.moved) return;
    setGrip(null);
    if (isWhole) {
      const by = hold.x - event.clientX;
      if (Math.abs(by) > W * 0.14 && facing) turnPage(by > 0 ? 1 : -1);
      return;
    }
    const edge = hold.from + hold.x - event.clientX; // the last moves may not be drawn yet: neither `centre` nor `stop` knows them
    if (event.pointerType === "mouse" || !facing) {
      const next = settle(near, clamp(edge));
      aim(nearest(next));
      return setTurned(next);
    }
    // A finger turns the head: to the next constellation, or back to this one.
    const [start, high] = [facing.x0 + W / 2, facing.x0 + facing.w - W / 2];
    const isPast = edge > high + W * 0.14;
    // During the visit, the next stop; otherwise the next constellation.
    if (mode === "visit" && (isPast || edge < start - W * 0.14)) {
      setTurned(null);
      if (phone) turnPage(isPast ? 1 : -1, true);
      else if (isPast) goOn();
      else goBack();
    } else if (isPast && stop < end) {
      face(stop + 1);
      if (near.stops[stop + 1]!.w > W) setTurned(clamp(near.stops[stop + 1]!.x0 + W / 2));
    } else if (edge < start - W * 0.14 && stop > 0) face(stop - 1);
    else setTurned(clamp(Math.min(Math.max(edge, start), high)));
  };
  // From afar, a press on the sky turns you towards that part of it.
  const onSky = (event: MouseEvent) => {
    if (!isWhole || page || end < 0 || (event.target as Element).closest("button")) return;
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    go(
      "around",
      Math.max(
        0,
        whole.stops.findLastIndex((s) => s.x0 <= x),
      ),
    );
  };

  const showDay = dayAfter(today, day);
  const lit = useMemo(() => sky.filter((g) => g.done && !first.some(({ id, done }) => id === g.id && done)), [sky, first]);
  const isLater = day > 0 && (mode === "end" || mode === "around");
  // Stops of the same kind already seen, so that this one is not told in the same words.
  const kind = facing && kindOfStop(sky, facing.root, today);
  const met =
    mode === "visit"
      ? (phone ? near.stops.slice(0, stop).map(({ root: main }) => main.id) : tour.slice(0, tourAt)).filter((id) => first.some((g) => g.id === id && kindOfStop(first, g, today) === kind)).length
      : 0;
  const laterDay = isLater ? showDay : null; // the days going by change no other sentence
  const speech: Told = useMemo(() => {
    const undone = answer && !answer.canUndo && !hasRows ? [...answer.said, " "] : [];
    const isNear = mode === "visit" || mode === "around";
    if (laterDay) return sayLater(sky, laterDay, today);
    if (answer?.canUndo && !hasRows && (isNear || sheet > 0)) return withUndo(answer);
    return [
      ...undone,
      ...(mode === "arrival"
        ? sayReturn(sky, today, visits.last, fresh, first)
        : mode === "rest"
          ? sayRest(sky, others, today)
          : mode === "end"
            ? sayEnd(first, sky, since, foundHere, visits.last !== null)
            : facing && !isAlone
              ? sayStop(sky, facing.root, today, fresh, met, mode === "visit" ? askedBefore(asked, facing.root.id) : undefined, phone)
              : []),
    ];
  }, [laterDay, sky, today, mode, answer, facing, visits, fresh, since, first, others, met, asked, sheet, phone, hasRows, isAlone, foundHere]);
  useEffect(() => {
    saying.current = speech;
  });
  // The valley follows the days. While they go by, only by whole seasons: each change draws it again.
  const [rested, setRested] = useState(day);
  useEffect(() => {
    const rest = setTimeout(() => setRested(day), 150);
    return () => clearTimeout(rest);
  }, [day]);
  const exact = timeIn(chosen, showDay);
  const [awaited, setAwaited] = useState(exact);
  if (rested === day ? awaited !== exact : wholeOf(awaited) !== wholeOf(exact)) setAwaited(rested === day ? exact : wholeOf(exact));
  // `light` is already the one on the page: only the season can still be on its way.
  const { time } = useShown(useMemo(() => ({ time: awaited, light }), [awaited, light]));
  const look = useMemo(() => ({ time, light }), [time, light]);
  const spoken = useMemo(() => new Set(speech.flatMap((part) => starOf(part)?.id ?? [])), [speech]);
  // The visit is over: what this evening has shown on the ground comes back, one thing after the other.
  const tonight = useMemo(
    () => (mode === "end" ? new Map(lit.map((g, i) => [g.id, 1100 + i * Math.min(480, 4200 / lit.length)])) : null),
    [mode, lit],
  );

  // Each constellation is seen from its own side of the hill.
  const period = W * 1.6;
  const lastHill = near.stops.at(-1)?.hill ?? 0;
  const hillAt = () => {
    if (mode === "arrival") return 0;
    if (mode === "rest" || mode === "end") return lastHill * period;
    const i = Math.max(
      0,
      near.stops.findLastIndex((s) => s.centre <= centre),
    );
    const [a, b] = [near.stops[i], near.stops[i + 1]];
    return (
      ((a?.hill ?? 0) + (a && b ? (Math.max(0, centre - a.centre) / (b.centre - a.centre)) * (b.hill - a.hill) : 0)) * period
    );
  };

  // Taken on its way, it goes on from there, and stops at its ends as the land does.
  const hillNow = Math.min(Math.max(hillAt() + (grip?.hill ?? 0), 0), lastHill * period);

  const hasDots = phone && !isUnread && !!facing && !opened && (!page || page === "index");
  const added = page === "wish" && answer?.canUndo ? answer.about : null; // ringed as it joins the sky
  const scene = { sky, today, look, reveal, isSecret: secret !== null, open: open ?? added, wave, spoken, onOpen: openStar };
  const maxDays = Math.max(120, ...sky.map((g) => (g.due && !g.done && !g.failed ? daysUntil(g.due, today) + 1 : 0)));
  // Nothing would move in a sky without dates.
  const days = (day > 0 || sky.some((g) => g.due && !g.done && !g.failed)) && (
    <label className="tn-days">
      <span>{t("visit.passDays")}</span>
      <input
        type="range"
        min={0}
        max={maxDays}
        value={Math.max(0, Math.round(day))}
        aria-valuetext={sayDay(showDay, today)}
        onChange={(e) => {
          hush();
          setDay(Number(e.target.value));
        }}
      />
    </label>
  );
  const nextStop = nextAt < 0 ? undefined : near.stops[stopAt(tour[nextAt])];
  /** Which galaxy is on screen, and the way back. */
  const lookingAt = galaxy && !secret && !page && !opened && !isUnread && (
    <p className="tn-more tn-seen">
      {t("galaxy.seen", { name: galaxy.name })}{" "}
      <button type="button" className="tn-do" onClick={() => lookAt(null)}>
        {t("galaxy.leave")}
      </button>
    </p>
  );
  const talk = <Say said={speech} hands={hands} />;
  const dark = sky.filter((g) => !g.done && !g.failed);

  return (
    <div
      className="tn-visit"
      onClickCapture={pressNearest}
      onKeyDownCapture={(event) => {
        event.currentTarget.dataset["keys"] = "";
      }}
      onPointerDownCapture={(event) => {
        delete event.currentTarget.dataset["keys"];
      }}
      data-mode={mode}
      data-season={nameOf(time)}
      data-low={isLow || undefined}
      data-drag={grip !== null || undefined}
      data-held={isHeld || undefined}
      data-page={page ?? undefined}
      style={
        {
          ...interfaceIn(look),
          "--tn-horizon": `${near.horizon}px`,
          "--tn-sheet": `${sheet}px`,
          "--tn-voice": `${hillTop}px`,
          "--tn-rise": `${hillTop - voiceTop(size, false)}px`,
          "--tn-night": hillIn(look), // the hill, under the words
          "--tn-share": sky.filter((g) => g.done).length / Math.max(1, sky.length),
        } as CSSProperties
      }
    >
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <radialGradient id="tn-halo">
            <stop stopColor="#fff4d6" stopOpacity=".95" />
            <stop offset=".08" stopColor="#fff0cc" stopOpacity=".62" />
            <stop offset=".18" stopColor="#ffeabc" stopOpacity=".3" />
            <stop offset=".36" stopColor="#f6e6b4" stopOpacity=".13" />
            <stop offset=".65" stopColor="#ecdfb0" stopOpacity=".04" />
            <stop offset="1" stopColor="#dfe5b4" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tn-aura" className="tn-cool">
            <stop stopOpacity=".5" />
            <stop offset=".25" stopOpacity=".22" />
            <stop offset=".55" stopOpacity=".07" />
            <stop offset="1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tn-break">
            <stop stopColor="#fff3cf" stopOpacity=".6" />
            <stop offset=".22" stopColor="#d3e3a4" stopOpacity=".34" />
            <stop offset=".6" stopColor="#7cc793" stopOpacity=".16" />
            <stop offset="1" stopColor="#6fbf8f" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
      <Turning of={look}>{(of) => <div className="tn-sky" style={{ background: skyIn(of, today) }} />}</Turning>
      <main className="tn-under" inert={page === "index"}>
        <div
          className="tn-voice"
          ref={voice}
          data-swipe={(phone && !page && !opened) || undefined}
          data-tour={isTour || undefined}
          {...(phone &&
            !page &&
            !opened && { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp })}
          aria-live={sheet > 0 ? "polite" : undefined}
        >
          {!isUnread && <Trouble state={state} file={file} lost={secret ? [] : lost} />}
          {!isTour && lookingAt}
          {page === "import" ? (
            <Replace picked={picked} state={state} hands={hands} wrong={wrong} onReplace={replace} onClose={closePage} />
          ) : isUnread ? (
            <Unread session={session} state={state} isShared={isShared} />
          ) : secret ? (
            <>
              <p className="tn-say" data-speech tabIndex={-1}>
                {t("goals.said")}
              </p>
              {facing && (
                <div className="tn-acts">
                  <Path onPress={() => (isWhole ? go("around", 0) : go("arrival"))}>
                    {isWhole ? t("visit.lookAround") : wholeName}
                  </Path>
                  {!isWhole && <span className="tn-hint">{phone ? t("visit.swipeToo") : t("visit.drag")}</span>}
                </div>
              )}
            </>
          ) : page === "wish" ? (
            <Wish
              session={session}
              state={state}
              hands={hands}
              change={change}
              draftRef={draft}
              answer={answer}
              wrong={wrong}
              onWrong={setWrong}
              isFirst={isFirstEvening}
              lost={lost}
              setLost={setLost}
              onWritten={onWritten}
              onClose={closePage}
            />
          ) : opened ? (
            <Story
              key={opened.id}
              session={session}
              state={state}
              hands={hands}
              change={change}
              draftRef={draft}
              answer={answer}
              wrong={wrong}
              onWrong={setWrong}
              setLost={setLost}
              onWritten={onWritten}
              goal={opened}
              galaxy={galaxy}
              onGalaxy={lookAround}
              foundOf={foundHere}
              start={start}
              back={isFromWish ? t("visit.backToWriting") : t("visit.backToSky")}
              onClose={closeStar}
            />
          ) : !facing ? (
            <>
              <p className="tn-say" data-speech tabIndex={-1}>
                {answer && (
                  <>
                    <Say said={withUndo(answer)} hands={hands} />{" "}
                  </>
                )}
                {t("visit.empty")}
              </p>
              <div className="tn-acts">
                <Path onPress={() => openPage("wish")}>{t("visit.writeFirst")}</Path>
              </div>
            </>
          ) : mode === "arrival" ? (
            <>
              {/* The whole sentence already has its place under the nights, so that the links do not move. */}
              <div style={{ position: "relative" }}>
                {isPassing && (
                  <p className="tn-say" style={{ position: "absolute", inset: 0 }}>
                    {t("absence.nights", { day: sayDay(visits.last!, today) })}{" "}
                    <span className="tn-clock">{sayDay(showDay, today)}</span>
                  </p>
                )}
                <p className="tn-say" data-speech tabIndex={-1} data-later={isPassing || undefined}>
                  {talk}
                </p>
                {dark.length > 0 && (away === 0 || isLongAway(away)) && (
                  <p className="tn-more" data-later={isPassing || undefined}>
                    {dark.some((g) => g.due) &&
                      `${t("visit.lower")} `}
                    {t("visit.invite")}
                  </p>
                )}
              </div>
              <div className="tn-acts">
                <Path isMain onPress={() => begin()}>
                  {t("visit.begin")}
                </Path>
                {!phone && <Path onPress={() => go("around", 0)}>{t("visit.lookAlone")}</Path>}
              </div>
            </>
          ) : mode === "rest" ? (
            <>
              <p className="tn-say" data-speech tabIndex={-1} key="rest">
                {talk}
              </p>
              <nav className="tn-acts tn-turns" aria-label={t("visit.name")}>
                <Path isMain onPress={() => go("end")}>
                  {t("visit.allSeen")}
                </Path>
                <Path to="back" onPress={goBack}>
                  {t("visit.turnBack")}
                </Path>
                <Path onPress={() => go("around", 0)}>{t("visit.lookAround")}</Path>
              </nav>
            </>
          ) : mode === "end" ? (
            <>
              <p className="tn-say" data-speech tabIndex={-1} key={isLater ? "later" : "end"}>
                {talk}
              </p>
              <div className="tn-acts tn-late" data-after={lit.length > 0 || undefined}>
                {days}
                <Path onPress={() => begin()}>{tour.length > 0 || phone ? t("visit.again") : t("visit.beginOne")}</Path>
                {!phone && <Path onPress={() => go("around", stop)}>{t("visit.lookAround")}</Path>}
              </div>
            </>
          ) : phone ? (
            <div className="tn-tour">
              <Handle />
              {lookingAt}
              <Screen
                key={isAlone ? "alone" : facing.root.id}
                state={state}
                root={facing.root}
                hands={hands}
                onMark={onMark}
                write={
                  !page && (
                    <WriteLine
                      session={session}
                      state={state}
                      change={change}
                      draftRef={writing}
                      isWrong={wrong !== null}
                      onWrong={setWrong}
                      onWritten={onWritten}
                    />
                  )
                }
              >
                {speech.length > 0 && (
                  <p className="tn-say" data-speech tabIndex={-1}>
                    {talk}
                  </p>
                )}
              </Screen>
              <nav className="tn-acts tn-turns" aria-label={t("visit.name")}>
                <Path isMain onPress={goOn}>
                  {isAlone || stop === end
                    ? t(galaxy ? "galaxy.seeAll" : "visit.seeAll")
                    : stop + 1 === aloneAt
                      ? t("visit.alone")
                      : near.stops[stop + 1]!.root.title}
                </Path>
                {!hasTurned && !answer && end > 0 && <span className="tn-hint">{t("visit.swipeToo")}</span>}
              </nav>
              {!page && (
                <div className="tn-index-said">
                  <p role="status" data-answer={answer !== null || undefined} tabIndex={-1}>
                    {answer && <Say said={withUndo(answer)} hands={hands} />}
                  </p>
                  <Wrong said={wrong} hands={hands} />
                </div>
              )}
            </div>
          ) : (
            <>
              <p
                className="tn-say"
                data-speech
                tabIndex={-1}
                data-answer={(answer && !isLater) || undefined}
                data-after={(answer?.canUndo && wave !== null) || undefined}
                key={isLater ? "later" : answer ? `said ${last?.key}` : `stop ${facing.root.id}`}
              >
                {talk}
              </p>
              {mode === "visit" ? (
                <nav className="tn-acts tn-turns" aria-label={t("visit.name")}>
                  <Path isMain onPress={goOn}>
                    {nextStop ? (
                      t("visit.next", { title: nextStop.root.title })
                    ) : others.length > 0 ? (
                      t("visit.rest", { count: others.length })
                    ) : (
                      t(galaxy ? "galaxy.seeAll" : "visit.seeAll")
                    )}
                  </Path>
                  {previousAt >= 0 && (
                    <Path to="back" onPress={goBack}>
                      {t("visit.turnBack")}
                    </Path>
                  )}
                  <Path onPress={() => go("around", stop)}>{t("visit.leave")}</Path>
                  {!hasTurned && !answer && end > 0 && (
                    <span className="tn-hint">
                      {t("visit.keysToo")}
                    </span>
                  )}
                </nav>
              ) : (
                <>
                  <p className="tn-more">
                    {t("visit.drag")}{" "}
                    {t("visit.choose")}
                  </p>
                  <div className="tn-acts">
                    {days}
                    <Path onPress={() => begin(stop)}>{t("visit.fromHere")}</Path>
                    <Path onPress={() => go("end")}>{wholeName}</Path>
                  </div>
                </>
              )}
            </>
          )}
          {!page && !opened && !isTour && <Wrong said={wrong} hands={hands} />}
        </div>

        <div
          className="tn-view"
          ref={view}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onClick={onSky}
        >
          <Dust />
          <Scene
            plan={whole}
            day={isWhole ? day : 0}
            isLive={isWhole && day !== 0}
            isShown={isWhole}
            stop={null}
            tonight={tonight}
            {...scene}
          />
          <Scene
            plan={near}
            day={isWhole ? 0 : day}
            isLive={day !== 0}
            isShown={!isWhole}
            stop={mode === "visit" && !isAlone ? stop : null}
            tonight={null}
            {...scene}
            cam={centre}
            grip={grip}
            onReach={turnTo}
          />
          <Snow today={today} look={look} />
          <Weather today={today} look={look} />
          <div className="tn-hills" aria-hidden="true" style={{ "--tn-hill": `${-hillNow}px` } as CSSProperties}>
            <Turning of={look}>
              {(of) =>
                Array.from({ length: lastHill + 1 }, (_, i) => (
                  <Hill key={i} size={size} index={i} period={period} look={of} today={today} />
                ))
              }
            </Turning>
          </div>
          <div className="tn-shade" aria-hidden="true" />
        </div>

        <header className="tn-edge">
          <h1 className={hasDots && facing ? "tn-unseen" : undefined}>Constellation</h1>
          {hasDots && facing && (
            <Dots
              size={size}
              stops={near.stops}
              aloneAt={aloneAt}
              at={mode === "visit" ? stop : null}
              isSecret={secret !== null}
              whole={wholeName}
              onGo={(at) => (at === null ? go("arrival", 0) : go("visit", at))}
            />
          )}
          <span className="tn-edge-words">
            {!isUnread && !secret && (
              <>
                {/* Its answer is no longer on screen: the last change can still be taken back. */}
                {live?.canUndo && !isTold && (
                  <button
                    type="button"
                    className="tn-do tn-undo"
                    aria-label={t("common.undo")}
                    title={t("visit.undoLast")}
                    aria-description={t("visit.lastChange")}
                    onClick={undo}
                  >
                    <Mark of="back" />
                    <span>{t("common.undo")}</span>
                  </button>
                )}
                {sheet === 0 && (
                  <button
                    type="button"
                    className="tn-do"
                    id="tn-open-index"
                    aria-keyshortcuts="i"
                    title={t("visit.indexHint")}
                    onClick={() => openPage("index")}
                  >
                    {t(phone ? "visit.indexShort" : "visit.index")}
                  </button>
                )}
                {/* Beside the dots there is no room for it: every star, and the last constellation, end with a line to write one. */}
                {!hasDots && (
                  <button
                    type="button"
                    className="tn-do"
                    id="tn-open-wish"
                    aria-keyshortcuts="n"
                    title={t("visit.wishHint")}
                    onClick={() => openPage("wish")}
                  >
                    {t(phone ? "visit.wishShort" : "visit.wish")}
                  </button>
                )}
              </>
            )}
            <Menu
              onOpen={() => void prepare(look)}
              chosen={chosen}
              onSeason={onSeason}
              ambience={ambience}
              onAmbience={onAmbience}
              reveal={reveal}
              onReveal={onReveal}
              secret={secret}
              onSecret={chooseSecret}
              file={file}
              leave={leave}
              onPick={!isShared && state.storage !== "offline" && pick}
              onExport={!isUnread && (() => saveCopy(session.getState(), file))}
              onLanguage={onLanguage}
            />
          </span>
        </header>
      </main>
      {(page === "index" || sheet > 0) && (
        <EveryStar
          plan={near}
          shown={sky}
          galaxy={galaxy}
          onGalaxy={lookAt}
          file={file}
          session={session}
          state={state}
          hands={hands}
          change={change}
          drafts={{ name: naming, line: writing }}
          answer={answer}
          wrong={wrong}
          onWrong={setWrong}
          onWritten={onWritten}
          onMark={onMark}
          onSpeak={speak}
          isBeside={sheet > 0}
          open={open}
          at={listAt}
          isHeld={isHeld}
          onHold={(held) => {
            setHeld(held);
            pauseStore.save(held);
          }}
          onClose={sheet > 0 ? closeList : closePage}
        />
      )}
    </div>
  );
}
