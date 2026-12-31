// What the guide says, from the data only. The sentences are in `../locales/`.
import type { ParseKeys } from "i18next";
import type { SessionError, SkyState } from "@/application/sky-session";
import {
  agendaOf,
  checkPlanned,
  daysUntil,
  DUE_SOON_DAYS,
  dueStatusOf,
  failedBelow,
  isSynced,
  plannedAhead,
  progressOf,
  withDescendants,
  type Goal,
  type GoalId,
  type IsoDate,
  type Sky,
} from "@/domain/goal";
import type { Galaxy } from "@/domain/galaxy";
import { firstOfMonth, locale, quote, t } from "./language";
import { droppedText, dueLine, errorText, quoted } from "./wording";
import type { Visits } from "@/application/ports";

export const dayAfter = (day: IsoDate, count: number): IsoDate =>
  new Date(Date.parse(day) + Math.round(count) * 86_400_000).toISOString().slice(0, 10);

/** Without the year when it is this one. */
export const sayDay = (day: IsoDate, today: IsoDate) =>
  firstOfMonth(
    new Intl.DateTimeFormat(locale(), {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      ...(day.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
    }).format(new Date(day)),
  ).replaceAll(" ", "\u00a0");

/** In small letters. Of stars, which are feminine in French: days, months and years are counted in `span`. */
export const low = (n: number) => t("numbers", { returnObjects: true })[n] ?? String(n);
const upper = (words: string) => words.replace(/^./u, (first) => first.toUpperCase());
export const sayNumber = (n: number) => upper(low(n));
export const stars = (count: number) => t("stars", { count, number: low(count) });
export const others = (count: number) => t("others", { count, number: low(count) });

const monthsOf = (days: number) => Math.round(days / 30.44);
const isInYears = (months: number) => months === 12 || months >= 24;
/** Days, then months, then years: nobody counts 44 weeks. */
function span(days: number) {
  if (days < 60) return t("span.days", { count: days, number: low(days) });
  const months = monthsOf(days);
  if (!isInYears(months)) return t("span.months", { number: low(months) });
  const years = Math.floor(months / 12);
  return t(months % 12 > 0 ? "span.moreThanYears" : "span.years", { count: years, number: low(years) });
}

/** The nights go by, and the narrator says how long it was, from a week away. */
export const isLongAway = (days: number) => days >= 7;

export function sayAbsence(last: IsoDate, today: IsoDate) {
  const days = daysUntil(today, last);
  if (days === 1) return t("absence.yesterday");
  if (!isLongAway(days)) return t("absence.short", { span: span(days) });
  const gone = days >= 14 && days < 60 ? t("span.weeks", { number: low(Math.round(days / 7)) }) : span(days);
  const count = monthsOf(days) === 12 ? 1 : 2;
  return t("absence.long", { count, day: sayDay(last, today), span: upper(gone) });
}

/** Under the title of a star: what its place in the sky says, in words. */
export function statusLine(goal: Goal, today: IsoDate): string {
  if (goal.failed) return t("status.failed");
  if (goal.done || !goal.due) return "";
  const days = daysUntil(goal.due, today);
  if (days < 0) return t("status.past", { day: sayDay(goal.due, today) }); // a count of days would grow like a debt
  return days > DUE_SOON_DAYS ? sayDay(goal.due, today) : dueLine(goal.due, today);
}

/** What can be changed in a star, where it is written. */
export type Edit = "title" | "due" | "on" | "serves" | "helpers" | "galaxies";
/** An order to the narrator. Always in the same words: Light it, Put it out, Mark it as failed, Try it again, Take it out of the sky. */
export type Deed =
  | Readonly<{ do: "light" | "dark" | "fail" | "again" | "out"; goal: Goal; words: string }>
  | Readonly<{ do: "unlink"; goal: Goal; parent: Goal; words: string }>;
export type Undo = Readonly<{ undo: true; words: string }>;
export const UNDO: Undo = {
  undo: true,
  get words() {
    return t("common.undo");
  },
};
/** Words that open what they say, to change it there. */
export type Blank = Readonly<{ set: Edit; goal: Goal; words: string }>;
/** Words that open the list of every star, on this one. */
export type More = Readonly<{ more: string; at: GoalId }>;
/** Stars told by their number: pressed, the words give way to their names. `isLast`: it ends a list of names. */
export type Fold = Readonly<{ fold: string; goals: readonly Goal[]; isLast?: boolean }>;
/** A sentence; a title is said as a Goal, so that it can be opened. */
export type Told = readonly (string | Goal | Deed | Undo | Blank | More | Fold)[];
const and = () => ` ${t("common.and")} `;
export const wordsOf = (part: Told[number]) =>
  typeof part === "string"
    ? part
    : "more" in part
      ? part.more
      : "fold" in part
        ? `${part.isLast ? and() : ""}${part.fold}`
        : "words" in part
          ? part.words
          : quote(part.title);
/** The star a part of a sentence is about. */
export const starOf = (part: Told[number]): Goal | undefined =>
  typeof part === "string" || "more" in part || "fold" in part || "undo" in part ? undefined : "goal" in part ? part.goal : part;

/** A sentence of the language files, whose {{names}} give way to stars, orders and other words to press. */
export function tell(key: ParseKeys, parts: Readonly<Record<string, Told[number] | Told | number>>): Told {
  const isText = (part: unknown) => typeof part === "string" || typeof part === "number";
  const marked = Object.entries(parts).map(([name, part]) => [name, isText(part) ? part : `\0${name}\0`]);
  return (t as (key: ParseKeys, values: object) => string)(key, Object.fromEntries(marked))
    .split("\0")
    .flatMap((piece, i) => (i % 2 === 1 ? (parts[piece] as Told[number] | Told) : piece === "" ? [] : piece));
}

export const listOf = (goals: readonly Goal[]): Told =>
  goals.flatMap((goal, i) => (i === 0 ? [goal] : [i === goals.length - 1 ? and() : ", ", goal]));

const count = (goals: readonly Goal[], say = stars): Fold => ({ fold: upper(say(goals.length)), goals });

/** Two or three names at most, then a number. */
function nameSome(goals: readonly Goal[], names: number): Told {
  if (goals.length <= (names > 1 ? names + 1 : Math.max(1, names))) return listOf(goals);
  if (names === 0) return [count(goals)];
  const left = goals.slice(names);
  return [
    ...goals.slice(0, names).flatMap((goal, i) => (i === 0 ? [goal] : [", ", goal])),
    { fold: others(left.length), goals: left, isLast: true },
  ];
}

const join = <T>(sentences: readonly (readonly T[])[]) =>
  sentences.filter((said) => said.length > 0).flatMap((said, i): (T | string)[] => (i === 0 ? [...said] : [" ", ...said]));

const lengthOf = (said: Told) => said.reduce((sum, part) => sum + wordsOf(part).length, 0);
// What leaves the way forward on screen, down to a phone or a window of 720 px.
const ROOM = 265;
const END_ROOM = 230; // the hill is lower once the visit is over
/** Fewer names when the titles are long. */
const fit = (room: number, tell: (names: number) => Told) => [2, 1].map(tell).find((said) => lengthOf(said) <= room) ?? tell(0);

const byDue = (a: Goal, b: Goal) => a.due!.localeCompare(b.due!);
const mainFirst = (a: Goal, b: Goal) => Math.min(1, a.parentIds.length) - Math.min(1, b.parentIds.length) || byDue(a, b);
const isOpen = (goal: Goal) => !goal.done && !goal.failed;
const isLate = (goal: Goal, today: IsoDate) => dueStatusOf([goal], goal.id, today) === "overdue";
const isSoon = (goal: Goal, today: IsoDate) => dueStatusOf([goal], goal.id, today) === "soon";
const hasPassedSince = (goal: Goal, today: IsoDate, last: IsoDate | null) =>
  last !== null && isLate(goal, today) && goal.due! >= last;
/** All its sub-goals but one are lit: that one would light it. */
function isOneAway(sky: Sky, goal: Goal) {
  const { done, failed, total } = progressOf(sky, goal.id);
  return isOpen(goal) && !goal.checkOn && failed === 0 && total - done === 1;
}
/** Moves on with the days, so that two evenings do not ask about the same undated stars. */
const turnOf = (today: IsoDate, step: number, length: number) => ((Date.parse(today) / 86_400_000) * step) % Math.max(1, length);

function sayAway(days: number) {
  if (days < 2) return t(days === 0 ? "away.today" : "away.tomorrow");
  const months = monthsOf(days);
  const isRounded = days >= 60 && !(isInYears(months) && months % 12 > 0); // "more than a year" is exact
  return t(isRounded ? "away.about" : "away.in", { span: span(days) });
}
function sayTime(due: IsoDate, today: IsoDate) {
  if (due < today) return t("time.past", { day: sayDay(due, today) });
  const days = daysUntil(due, today);
  return t(days < 2 ? "time.now" : "time.later", { away: sayAway(days) });
}

/** Lit since the last visit, before anything is done tonight. Opened again today, a star of this day may have been lit by hand. */
export const litSince = (sky: Sky, today: IsoDate, { last, isAgain }: Visits): ReadonlySet<GoalId> =>
  new Set(
    sky.filter((g) => last && g.done && g.markedOn && g.markedOn > last && !(isAgain && g.markedOn === today)).map((g) => g.id),
  );

function sayFresh(goals: readonly Goal[], names: number, today: IsoDate): Told {
  const star = goals[0];
  if (!star) return [];
  if (goals.length > 1) return tell("return.freshMany", { stars: nameSome(goals, names) });
  if (star.markedOn === today) return tell("return.freshToday", { star });
  return tell("return.fresh", { star, day: sayDay(star.markedOn!, today) });
}

/** The return: the good news first, then what has passed, then what is near. `first`: the sky as it was found, as a star written since was not there "when you left". */
export function sayReturn(sky: Sky, today: IsoDate, last: IsoDate | null, fresh: ReadonlySet<GoalId>, first = sky): Told {
  const open = sky.filter(isOpen);
  const late = open.filter((g) => isLate(g, today)).toSorted(mainFirst);
  const passed = late.filter((g) => hasPassedSince(g, today, last));
  const before = late.filter((g) => !passed.includes(g) && first.some(({ id }) => id === g.id));
  const soon = open.filter((g) => isSoon(g, today)).toSorted(byDue);
  const next = open.filter((g) => g.due && !late.includes(g)).toSorted(byDue)[0];
  const isLong = last !== null && isLongAway(daysUntil(today, last));

  const sayBefore = (): Told => {
    const n = before.length;
    if (n === 0) return [];
    if (passed.length > 0) return tell("return.already", { count: n, stars: n === 1 ? before[0]! : count(before, others) });
    return tell(last ? "return.asLeft" : "return.behind", { count: n, stars: n === 1 ? before[0]! : count(before) });
  };
  const sayQuiet = (): Told => {
    if (late.length > 0 || (soon.length > 0 && !isLong)) return [];
    if (soon.length > 0) return [t("return.nonePassed")];
    if (next) return tell("return.next", { star: next, day: sayDay(next.due!, today) });
    if (fresh.size > 0) return [];
    if (open.length === 0) return [t(sky.every((g) => g.done) ? "return.allLit" : "return.noneWaiting")];
    if (open.length === 1) return tell(last ? "return.oneStill" : "return.oneUndated", { star: open[0]! });
    return [t(last ? "return.still" : "return.undated")];
  };
  return fit(ROOM, (names) =>
    join<Told[number]>([
      last ? [sayAbsence(last, today)] : [],
      sayFresh(
        sky.filter((g) => fresh.has(g.id)),
        names,
        today,
      ),
      passed.length === 0 ? [] : tell("return.passed", { count: passed.length, stars: nameSome(passed, names) }),
      sayBefore(),
      sayQuiet(),
      soon.length === 0
        ? []
        : soon.length === 1
          ? [soon[0]!, ` ${sayTime(soon[0]!.due!, today)}.`]
          : tell("return.near", { stars: nameSome(soon, names) }),
    ]),
  );
}

const STOPS = 5;
const QUIET_STOPS = 3;
/** Where the visit stops: only where there is something to say. A quiet evening shows a few stars, not the same ones each day. */
export function tourOf(
  sky: Sky,
  roots: readonly Goal[],
  today: IsoDate,
  last: IsoDate | null,
  fresh: ReadonlySet<GoalId>,
): readonly Goal[] {
  const rankOf = (root: Goal) => {
    const ids = withDescendants(sky, root.id);
    const mine = sky.filter((g) => ids.has(g.id));
    if (mine.some((g) => (g.done && fresh.has(g.id)) || hasPassedSince(g, today, last))) return 0;
    if (mine.some((g) => isLate(g, today) || isSoon(g, today))) return 1;
    if (isOneAway(sky, root)) return 2;
    return mine.some(isOpen) ? 3 : 4;
  };
  const ranks = new Map(roots.map((root) => [root, rankOf(root)]));
  const told = roots
    .filter((root) => ranks.get(root)! < 3)
    .toSorted((a, b) => ranks.get(a)! - ranks.get(b)!)
    .slice(0, STOPS);
  if (told.length > 0) return roots.filter((root) => told.includes(root));
  const open = roots.filter((root) => ranks.get(root) === 3);
  const quiet = open.length > 0 ? open : roots;
  const start = turnOf(today, QUIET_STOPS, quiet.length);
  const shown = [...quiet.slice(start), ...quiet.slice(0, start)].slice(0, QUIET_STOPS);
  return roots.filter((root) => shown.includes(root));
}

const NOBODY: ReadonlySet<GoalId> = new Set();
/** What could be lit in this constellation, the most pressing first. The undated are only asked about when no date is. `asked`: already asked about at another stop, as a star can be shared. */
function stepsOf(sky: Sky, root: Goal, today: IsoDate, asked = NOBODY): readonly Goal[] {
  const mine = withDescendants(sky, root.id);
  const dark = sky.filter((g) => g.parentIds.includes(root.id) && isOpen(g));
  // A main star is not asked about while the stars around it are.
  const here = (goals: readonly Goal[]) =>
    goals.filter((g) => mine.has(g.id) && !asked.has(g.id) && (g !== root || dark.length === 0));
  const agenda = agendaOf(sky, today);
  const next = here(agenda.next);
  const lone = dark.length === 1 ? next.indexOf(dark[0]!) : -1;
  const start = lone >= 0 ? lone : turnOf(today, 1, next.length);
  const dated = here([...agenda.overdue, ...agenda.soon]);
  return dated.length > 0 ? dated : [...next.slice(start), ...next.slice(0, start)];
}

const lightIt = (goal: Goal): Deed => ({ do: "light", goal, words: t("deed.light") });
const LightIt = (goal: Goal): Deed => ({ do: "light", goal, words: upper(t("deed.light")) });
const lightsItself = (star: Goal, day: IsoDate, today: IsoDate) => tell("itself", { star, day: sayDay(day, today) });

/** The question about one or two stars: the ones that matter most tonight. `met`: how many times it was just asked. */
function sayAsk(sky: Sky, root: Goal, steps: readonly Goal[], today: IsoDate, met: number, isAfter = false): Told {
  return join<Told[number]>(
    steps.map((star, i): Told => {
      const light = { light: lightIt(star), Light: LightIt(star) };
      const isIt = star === root && !isAfter; // just named
      const isStated = star.checkOn || isSynced(sky, star.id); // lights itself, or with its own stars: nothing to ask
      if (isStated)
        return isIt ? [] : star.checkOn ? lightsItself(star, star.checkOn, today) : [star, ` ${sayTime(star.due!, today)}.`];
      if (dueStatusOf(sky, star.id, today) === "none") {
        if (isIt) return tell("ask.undated", light);
        return tell(i > 0 || isAfter ? "ask.and" : "ask.one", { star, ...light });
      }
      if (i > 0) return tell("ask.andDated", { star, away: sayAway(daysUntil(star.due!, today)), ...light });
      const ask = isLate(star, today)
        ? tell(met === 0 ? "ask.past.first" : "ask.past.second", {
            ...light,
            day: { set: "due", goal: star, words: t("blank.anotherDay") },
          })
        : tell("ask.near", light);
      return isIt ? ask : [star, ` ${sayTime(star.due!, today)}. `, ...ask];
    }),
  );
}

/** The direct sub-goals of a star, as everywhere in the app. Nothing while they are all dark: others may shine further out, and the picture says it better. `isNamed`: by its title, when nothing was said of it yet. */
function sayAround(sky: Sky, star: Goal, isNamed = false): Told {
  const { done, failed, total } = progressOf(sky, star.id);
  if (done + failed === 0) return [];
  const around = isNamed ? tell("around.star", { star }) : t("around.it");
  if (total === 1) return tell(done ? "around.oneLit" : "around.oneFailed", { around });
  const all = t(total === 2 ? "around.both" : "around.all", { number: low(total) });
  if (done === total) return tell("around.allLit", { all, around });
  if (failed === total) return tell("around.allFailed", { all, around });
  const dark = total - failed;
  const said = {
    around,
    total: low(total),
    lit: sayNumber(done),
    dark: low(dark),
    lost: t("around.lost", { count: failed, number: low(failed) }),
  };
  if (done === 0) return tell("around.noneLit", { count: dark, ...said });
  return tell(failed > 0 ? "around.someLost" : "around.some", { count: done, ...said });
}

const hangsAlone = (sky: Sky, goal: Goal) => isOpen(goal) && !goal.due && !goal.checkOn && progressOf(sky, goal.id).total === 0;

/** What a stop asks about: only the first of several of the same kind in a row says that a day can move. */
export function kindOfStop(sky: Sky, root: Goal, today: IsoDate): "high" | "late" | "soon" | "other" {
  if (hangsAlone(sky, root)) return "high";
  const next = stepsOf(sky, root, today)[0];
  return !next ? "other" : isLate(next, today) ? "late" : isSoon(next, today) ? "soon" : "other";
}

/** One main star and what is linked under it: where it stands, then the question. `met`: how many stops of the same kind came before it. */
export function sayStop(
  sky: Sky,
  root: Goal,
  today: IsoDate,
  fresh: ReadonlySet<GoalId>,
  met = 0,
  asked = NOBODY,
  isTitled = false, // its name and its day are written just above
): Told {
  const star = root;
  if (hangsAlone(sky, root))
    return tell(sky.length === 1 ? "stop.alone" : met === 0 ? "stop.high.first" : "stop.high.second", {
      star,
      light: lightIt(root),
    });
  const ids = withDescendants(sky, root.id);
  const mine = sky.filter((g) => ids.has(g.id));
  const news = mine.filter((g) => g.done && fresh.has(g.id));
  const around = sayAround(sky, root);
  const isWhole = mine.every((g) => g.done);
  const steps = stepsOf(sky, root, today, asked);
  const isNextLate = steps[0] !== undefined && isLate(steps[0], today);
  // One day that has passed is enough for a stop: the one of the star asked about.
  const isSunk = isLate(root, today) && isNextLate && steps[0] !== root;

  const lead = ((): Told => {
    if (root.done) {
      if (news.includes(root))
        return join([sayFresh([root], 1, today), isWhole && around.length > 0 ? [t("stop.everyShines")] : around]);
      if (!isWhole) return join([tell("stop.litAlready", { star }), around]);
      if (around.length > 0) return tell("stop.whole", { star });
      return root.doneOn
        ? tell("stop.shinesSince", { star, day: sayDay(root.doneOn, today) })
        : tell("stop.shines", { star });
    }
    if (root.failed) return join([tell("rest.failed", { count: 1, stars: star }), around]);
    if (root.checkOn) return join([lightsItself(root, root.checkOn, today), around]);
    if (isOneAway(sky, root)) {
      if (isSunk) return tell("stop.oneAwayRests", { star });
      return isLate(root, today)
        ? tell("stop.oneAwayPast", { star, time: sayTime(root.due!, today) })
        : tell("stop.oneAway", { star });
    }
    if (isSunk) return join([tell("stop.rests", { star }), around]);
    if (root.due) return isTitled ? around : join<Told[number]>([[root, ` ${sayTime(root.due, today)}.`], around]);
    return around.length === 0 ? tell("rest.high", { count: 1, stars: star }) : sayAround(sky, root, true);
  })();
  return fit(ROOM, (names) =>
    join<Told[number]>([
      lead,
      news.includes(root) ? [] : sayFresh(news, names, today),
      sayAsk(sky, root, steps.slice(0, isNextLate ? Math.min(1, names) : names), today, met),
    ]),
  );
}

/** Under the list of what is still dark: the others, in a sentence. */
export const sayOthers = (goals: readonly Goal[]): Told => {
  const [lit, failed] = [goals.filter((g) => g.done), goals.filter((g) => g.failed)];
  return join([
    lit.length > 0 ? tell("rest.lit", { count: lit.length, stars: nameSome(lit, 3) }) : [],
    failed.length > 0 ? tell("rest.failed", { count: failed.length, stars: nameSome(failed, 3) }) : [],
  ]);
};

/** The constellations the visit did not stop at, in one breath: the stars whose day has passed or is near, then the main stars of the others. */
export function sayRest(sky: Sky, roots: readonly Goal[], today: IsoDate): Told {
  const members = new Map(roots.map((root) => [root, withDescendants(sky, root.id)]));
  const dated = (is: typeof isLate) =>
    sky.filter((g) => is(g, today) && [...members.values()].some((ids) => ids.has(g.id))).toSorted(byDue);
  const [late, soon] = [dated(isLate), dated(isSoon)];
  const calm = roots.filter((root) => ![...late, ...soon].some((g) => members.get(root)!.has(g.id)));
  const kinds = Map.groupBy(calm, (root) =>
    root.done ? "lit" : root.failed ? "failed" : root.checkOn ? "planned" : root.due ? "later" : "high",
  );
  const sayDated = (key: "rest.passed" | "rest.near", goals: readonly Goal[], names: number): Told =>
    goals.length === 0
      ? []
      : goals.length === 1
        ? [goals[0]!, ` ${sayTime(goals[0]!.due!, today)}.`]
        : tell(key, { stars: goals.length <= names ? listOf(goals) : count(goals) });
  return fit(ROOM, (names) => {
    let isFirst = true;
    return join<Told[number]>([
      sayDated("rest.passed", late, names),
      sayDated("rest.near", soon, names),
      ...(["later", "planned", "lit", "failed", "high"] as const).map((kind): Told => {
        const goals = kinds.get(kind) ?? [];
        if (goals.length === 0) return [];
        if (kind === "later" && goals.length === 1) return [goals[0]!, ` ${sayTime(goals[0]!.due!, today)}.`];
        const say = (named: Told | Fold) => tell(`rest.${kind}`, { count: goals.length, stars: named });
        if (goals.length <= Math.max(1, names)) return say(listOf(goals));
        const told = isFirst ? count(goals, others) : { fold: t("rest.more", { number: sayNumber(goals.length) }), goals };
        isFirst = false;
        return say(told);
      }),
    ]);
  });
}

const isLitIn = (sky: Sky, id: GoalId) => sky.some((g) => g.id === id && g.done);
const byDate = (a: Goal, b: Goal) => (a.due ?? "9999").localeCompare(b.due ?? "9999");
const dayIn = (set: "due" | "on", goal: Goal, day: IsoDate | null | undefined, today: IsoDate, none = ""): Blank => ({
  set,
  goal,
  words: day ? sayDay(day, today) : none,
});
const again = (goal: Goal): Deed => ({ do: "again", goal, words: t("deed.again") });
const putOut = (goal: Goal): Deed => ({ do: "dark", goal, words: t("deed.dark") });
const unlink = (goal: Goal, parent: Goal, words: string): Deed => ({ do: "unlink", goal, parent, words });
export const markFailed = (goal: Goal): Deed => ({ do: "fail", goal, words: t("deed.fail") });
const whichDay = (goal: Goal): Blank => ({ set: "on", goal, words: t("blank.whichDay") });

/** The page of a star begins with what it is, its day, and the question if it is dark. `isWriting`: only the facts, one of which is being changed. */
export function sayStar(sky: Sky, goal: Goal, today: IsoDate, found: (goal: Goal) => string, isWriting = false): Told {
  const { due, doneOn, checkOn } = goal;
  const star = goal;
  if (goal.done || goal.failed) {
    const day = dayIn("on", goal, doneOn, today, t("blank.sayWhichDay"));
    if (goal.done)
      return join<Told[number]>([
        tell(doneOn ? "page.litSince" : "page.lit", { star, day }),
        isWriting ? [] : tell("page.ground", { found: found(goal), dark: putOut(goal) }),
      ]);
    return join<Told[number]>([
      tell(doneOn ? "page.failedOn" : "page.failed", { star, day }),
      isWriting ? [] : tell(isAlone(sky, goal) ? "page.keepsPlace" : "page.keepsLinks", { again: again(goal) }),
    ]);
  }
  const days = due ? daysUntil(due, today) : 0;
  const day = dayIn("due", goal, due, today, t("page.noDate"));
  const stands = checkOn
    ? tell("itself", { star, day: dayIn("on", goal, checkOn, today) })
    : !due
      ? tell("page.undated", { star, day })
      : days < 0
        ? tell("page.was", { star, day })
        : tell("page.isAway", {
            star,
            day,
            away: days === 0 ? t("today") : days === 1 ? t("tomorrow") : sayAway(days),
          });
  if (isWriting) return stands;
  const ask = isSynced(sky, goal.id)
    ? t("page.askAll")
    : t(checkOn || days > 0 ? "page.askAlready" : "page.ask");
  return join([stands, tell("page.choice", { ask, light: LightIt(goal), fail: markFailed(goal) })]);
}

export const isAlone = (sky: Sky, goal: Goal) =>
  goal.parentIds.length === 0 && !goal.galaxyIds?.length && progressOf(sky, goal.id).total === 0;

/** What a star is linked to, and its galaxies: only what there is, or one invitation if there is nothing. */
export function sayLinks(sky: Sky, goal: Goal, galaxies: readonly Galaxy[], today: IsoDate): Told {
  if (isAlone(sky, goal)) return join<Told[number]>([[t("links.alone")], sayCould(sky, goal)]);
  const parents = sky.filter((g) => goal.parentIds.includes(g.id));
  const names = galaxies.filter((g) => goal.galaxyIds?.includes(g.id)).map((g) => g.name);
  const linked = {
    serves: { set: "serves", goal, words: t("links.serves") },
    stars: nameSome(parents, 2),
    galaxies: {
      set: "galaxies",
      goal,
      words: names.length < 3 ? names.join(and()) : t("links.galaxies", { number: low(names.length) }),
    },
  } as const;
  return join<Told[number]>([
    parents.length > 0
      ? tell(names.length > 0 ? "links.both" : "links.serve", linked)
      : names.length > 0
        ? tell("links.belong", linked)
        : [],
    progressOf(sky, goal.id).total > 0
      ? sayHelp(sky, goal, today)
      : isOpen(goal)
        ? [{ set: "helpers", goal, words: t("links.addHelper") }, "."]
        : [],
  ]);
}

/** What it is not linked to yet. */
export function sayCould(sky: Sky, goal: Goal): Told {
  const could: Blank[] = [];
  if (goal.parentIds.length === 0 && sky.length > 1) could.push({ set: "serves", goal, words: t("links.couldServe") });
  // Otherwise said with its links.
  if (isAlone(sky, goal) && isOpen(goal))
    could.push({ set: "helpers", goal, words: t(sky.length > 1 ? "links.couldAddOne" : "links.couldAddStar") });
  if (!goal.galaxyIds?.length) could.push({ set: "galaxies", goal, words: t("links.couldGroup") });
  if (could.length === 0) return [];
  const choices = could.flatMap((blank, i): Told => (i === 0 ? [blank] : [i === could.length - 1 ? `, ${t("or")} ` : ", ", blank]));
  return tell("links.could", { choices });
}

/** What helps a star, with the state of each one. Above three, the most pressing ones, then a number. */
export function sayHelp(sky: Sky, goal: Goal, today: IsoDate): Told {
  const kids = sky.filter((g) => g.parentIds.includes(goal.id));
  const lit = kids.filter((g) => g.done);
  const failed = kids.filter((g) => g.failed);
  const dark = kids.filter(isOpen).toSorted(byDate);
  const n = kids.length;
  // Lighting a synced star would light all of its own: that is asked on its page.
  const lightOf = (kid: Goal): Told => (isSynced(sky, kid.id) ? [] : [{ do: "light", goal: kid, words: t("help.light") }]);
  const stands = (kid: Goal, star: Told = [kid]): Told => {
    if (kid.done) return tell("lit", { count: 1, stars: star });
    if (kid.failed) return tell("failed", { count: 1, stars: star });
    if (kid.checkOn) return tell("itself", { star, day: sayDay(kid.checkOn, today) });
    const light = lightOf(kid);
    if (isLate(kid, today))
      return tell(light.length > 0 ? "help.lateLight" : "help.late", { star, time: sayTime(kid.due!, today), light });
    return tell(light.length > 0 ? "help.darkLight" : "help.dark", { star, light });
  };
  if (n === 1) {
    const helps: Blank = { set: "helpers", goal, words: t("help.helps") };
    return stands(kids[0]!, tell("help.one", { star: kids[0]!, helps }));
  }
  const isPlain = (kid?: Goal) => kid && !kid.checkOn && !isLate(kid, today);
  const tellDark = (some: readonly Goal[]) =>
    some.map((kid, i): Told => {
      if (!isPlain(kid) || !isPlain(some[i - 1])) return stands(kid);
      const light = lightOf(kid);
      return tell(light.length > 0 ? "help.soIsLight" : "help.soIs", { star: kid, light });
    });
  const helpers: Blank = { set: "helpers", goal, words: upper(stars(n)) };
  if (n <= 3)
    return join<Told[number]>([
      lit.length === n ? tell("help.allLit", { helpers, stars: listOf(lit) }) : tell("help.all", { helpers }),
      lit.length === 0 || lit.length === n ? [] : tell("lit", { count: lit.length, stars: listOf(lit) }),
      failed.length === 0 ? [] : tell("failed", { count: failed.length, stars: listOf(failed) }),
      ...tellDark(dark),
    ]);
  const counts = [
    lit.length === 0
      ? t("help.countNone")
      : lit.length === n
        ? t("help.countAll")
        : t("help.count", { count: lit.length, number: low(lit.length) }),
    ...(failed.length > 0 ? [t("around.lost", { count: failed.length, number: low(failed.length) })] : []),
  ];
  return join<Told[number]>([
    tell("help.counts", { helpers, counts: counts.join(", ") }),
    ...tellDark(dark.slice(0, 2)),
    tell("help.see", { all: { more: t("help.seeAll", { number: low(n) }), at: goal.id } }),
  ]);
}

// Answers: each one says what has just changed, what followed, and how to take it back.

/** Stars that turned with this one, for another reason than its own light. */
export function sayTurned(before: Sky, after: Sky, except?: GoalId): Told {
  const turned = (to: boolean) =>
    after.filter((g) => g.id !== except && g.done === to && before.some((b) => b.id === g.id && b.done !== to));
  const [lit, dark] = [turned(true), turned(false)];
  return join<Told[number]>([
    lit.length === 0 ? [] : tell("answer.turnedLit", { count: lit.length, stars: nameSome(lit, 2) }),
    dark.length === 0 ? [] : tell("answer.turnedDark", { count: dark.length, stars: nameSome(dark, 2) }),
  ]);
}

/** A star was lit: how far its light went, what it shows on the ground, and what could come next around `root`, if the visit is there. */
export function sayLit(
  before: Sky,
  after: Sky,
  goal: Goal,
  root: Goal | null,
  today: IsoDate,
  found: (goal: Goal) => string,
  asked = NOBODY,
): Told {
  const turned = after.filter((g) => g.done && !isLitIn(before, g.id) && g.id !== goal.id);
  const below = withDescendants(after, goal.id); // a synced star takes its own along
  const [along, fresh] = [turned.filter((g) => below.has(g.id)), turned.filter((g) => !below.has(g.id))];
  const still = after.filter((g) => goal.parentIds.includes(g.id) && isOpen(g));
  const sayShare = (parent: Goal): Told => {
    const { done, total } = progressOf(after, parent.id);
    const share =
      done < total
        ? t("answer.shareSome", { lit: low(done), total: low(total) })
        : total === 1
          ? t("answer.shareOne")
          : t(total === 2 ? "answer.shareBoth" : "answer.shareAll", { total: low(total) });
    return tell("answer.climbs", { count: done, star: parent, share });
  };
  const seen = { found: [goal, ...turned].slice(0, 2).map(found).join(and()), undo: UNDO };
  const said = join<Told[number]>([
    along.length > 0
      ? tell("answer.litWith", { count: along.length, star: goal, others: nameSome(along, 2) })
      : tell("lit", { count: 1, stars: goal }),
    ...(fresh.length > 0
      ? [tell("answer.climbsLit", { count: fresh.length, stars: fresh.length > 3 ? stars(fresh.length) : listOf(fresh) })]
      : still.slice(0, 2).map(sayShare)),
    root ? tell("answer.ground", seen) : tell("answer.groundDay", { ...seen, day: whichDay(goal) }),
  ]);
  if (!root) return said;
  const top = after.find((g) => g.id === root.id) ?? root;
  const ids = withDescendants(after, top.id);
  if (ids.size > 1 && after.every((g) => g.done || !ids.has(g.id))) return join([said, [t("answer.everyHere")]]);
  const next = sayAsk(after, top, stepsOf(after, top, today, asked).slice(0, 1), today, 1, true);
  return next.length === 0 || lengthOf([...said, ...next]) > ROOM ? said : join([said, next]);
}

export function sayDark(before: Sky, after: Sky, goal: Goal): Told {
  const fell = before.filter((g) => g.done && g.id !== goal.id && !isLitIn(after, g.id));
  const stays = after.find((g) => goal.parentIds.includes(g.id) && g.done);
  return join<Told[number]>([
    fell.length > 0
      ? tell("answer.darkWith", { count: fell.length, star: goal, others: nameSome(fell, 2), undo: UNDO })
      : tell("answer.dark", { star: goal, undo: UNDO }),
    stays ? tell("answer.staysLit", { star: stays, dark: putOut(stays) }) : [],
  ]);
}

/** What was just done to a star, how to take it back, and what turned with it. */
const sayDone = (key: ParseKeys, before: Sky, after: Sky, goal: Goal, more: Parameters<typeof tell>[1] = {}, except?: GoalId) =>
  join<Told[number]>([tell(key, { star: goal, undo: UNDO, ...more }), sayTurned(before, after, except)]);

export const sayFailed = (before: Sky, after: Sky, goal: Goal): Told =>
  sayDone("answer.failed", before, after, goal, { day: whichDay(goal) }, goal.id);

export const sayAgain = (before: Sky, after: Sky, goal: Goal): Told =>
  sayDone(isLitIn(after, goal.id) ? "answer.againLit" : "answer.again", before, after, goal, {}, goal.id);

const hasLeft = ({ title }: Goal) => t("answer.left", { title });

export function sayTaken(before: Sky, after: Sky, goal: Goal): Told {
  const kept = after.filter(
    (g) => goal.parentIds.includes(g.id) || before.find((b) => b.id === g.id)?.parentIds.includes(goal.id),
  );
  return join<Told[number]>([
    [`${hasLeft(goal)} `, UNDO, "."],
    kept.length === 0
      ? []
      : kept.length > 3
        ? [t("answer.keptMany", { number: low(kept.length) })]
        : tell("answer.kept", { count: kept.length, stars: listOf(kept) }),
    sayTurned(before, after),
  ]);
}

export const sayAdded = (before: Sky, after: Sky, goal: Goal): Told =>
  join<Told[number]>([
    sayDone("answer.added", before, after, goal),
    tell("answer.give", {
      day: { set: "due", goal, words: t(goal.due ? "blank.anotherDay" : "blank.aDay") },
      helpers: { set: "helpers", goal, words: t("blank.helper") },
    }),
  ]);

export const sayHelping = (before: Sky, after: Sky, goal: Goal): Told => sayDone("answer.helps", before, after, goal);
export const sayUnlinked = (before: Sky, after: Sky, goal: Goal, parent: Goal): Told =>
  sayDone("answer.unlinked", before, after, goal, { parent });

/** Said from anywhere, so it names the star that is back as it was. */
export function sayUndone(before: Sky, after: Sky, id: GoalId | null): Told {
  const [was, is] = [before, after].map((sky) => sky.find((g) => g.id === id));
  if (is) return tell(was ? "answer.undoneSame" : "answer.undoneBack", { star: is });
  return [was ? t("answer.undoneGone", { star: quote(was.title) }) : t("answer.undone")];
}

/** Why it cannot be done, with what would repair it. */
export function sayRefusal(error: SessionError, sky: Sky, today: IsoDate, goal?: Goal): Told {
  const other =
    goal &&
    (error === "CHECK_FAILED" ? failedBelow(sky, goal.id) : error === "CHECK_PLANNED" ? plannedAhead(sky, goal.id) : undefined);
  // Of a deed as of an entry, which stays where it is written.
  if (error === "SKY_OFFLINE") return [t("refusal.offline")];
  if (!goal || !other) return [errorText(error) ?? t("refusal.other")];
  if (error === "CHECK_PLANNED")
    return tell("refusal.planned", { star: goal, other, day: dayIn("on", other, other.checkOn, today) });
  return tell(other.parentIds.includes(goal.id) ? "refusal.failedChild" : "refusal.failed", {
    star: goal,
    other,
    again: again(other),
    unlink: unlink(other, goal, t("deed.unlink")),
  });
}

export function sayLinkRefusal(error: SessionError, sky: Sky, today: IsoDate, parent: Goal, child: Goal): Told {
  if (error !== "LINK_CYCLE") return sayRefusal(error, sky, today);
  return join([
    tell("refusal.cycle", { parent, child }),
    parent.parentIds.includes(child.id)
      ? tell("refusal.unlinkFirst", { unlink: unlink(parent, child, t("deed.unlinkThem")) })
      : [],
  ]);
}

/** The last words: what changed since the sky was opened tonight, or that nothing did. `since`: lit since the last visit, even earlier tonight. `isBack`: you have seen this sky before. */
export function sayEnd(first: Sky, sky: Sky, since: ReadonlySet<GoalId>, found: (goal: Goal) => string, isBack = true): Told {
  const was = new Map(first.map((g) => [g.id, g]));
  const lit = sky.filter((g) => g.done && !was.get(g.id)?.done);
  const added = sky.filter((g) => !was.has(g.id) && isOpen(g));
  const failed = sky.filter((g) => g.failed && !was.get(g.id)?.failed);
  const again = sky.filter((g) => was.has(g.id) && isOpen(g) && !isOpen(was.get(g.id)!));
  const gone = first.filter((g) => !sky.some(({ id }) => id === g.id));
  const mains = lit.filter((g) => g.parentIds.length === 0);
  const around = mains.length === 0 ? [] : lit.filter((g) => !mains.includes(g));
  const shining = sky.filter((g) => g.done).length;

  const sayShining = (): string => {
    const isAsLeft = isBack && JSON.stringify(first) === JSON.stringify(sky);
    if (shining === 0) return isAsLeft ? t("end.asLeft", { count: sky.length }) : "";
    const stars = { count: shining, number: sayNumber(shining) };
    if (!isAsLeft) return t("end.shines", stars);
    const isNew = sky.filter((g) => g.done && since.has(g.id)).length;
    return isNew > 0 ? t("end.shinesMore", { ...stars, more: low(isNew) }) : t("end.shinesAsLeft", stars);
  };
  return fit(END_ROOM, (names) => {
    const say = (key: ParseKeys, goals: readonly Goal[], more = {}): Told =>
      goals.length === 0 ? [] : tell(key, { count: goals.length, stars: nameSome(goals, names), ...more });
    const left: Told =
      gone.length === 0
        ? []
        : [gone.length === 1 ? hasLeft(gone[0]!) : t("end.left", { number: sayNumber(gone.length) })];
    if (shining === sky.length)
      return join<Told[number]>([
        lit.length === 0 ? [] : [t("end.last", { count: lit.length })],
        left,
        [t("end.valley")],
      ]);
    const shown = lit.slice(0, 2).map(found);
    const changes = [
      mains.length > 0
        ? say(mains.length === 1 ? "end.lit" : "end.mains", mains, { found: found(mains[0]!) })
        : lit.length > 2
          ? say("end.litMore", lit, { found: shown.join(", ") })
          : say("end.lit", lit, { found: shown.join(and()) }),
      around.length === 0
        ? []
        : tell("end.litToo", {
            count: around.length,
            stars: around.length === 1 ? around[0]! : count(around, others),
          }),
      say("end.new", added, added.length > 2 ? { stars: count(added) } : {}),
      say("end.again", again),
      say("rest.failed", failed),
      left,
    ];
    return join<Told[number]>([
      [t("end.done")],
      ...changes,
      changes.every((said) => said.length === 0) && sayShining() ? [sayShining()] : [],
    ]);
  });
}

/** The sky on a later day, if nothing is lit until then. */
export function sayLater(sky: Sky, day: IsoDate, today: IsoDate): Told {
  const dark = checkPlanned(sky, day).filter(isOpen);
  const passed = dark.filter((g) => isLate(g, day)).toSorted(mainFirst);
  const next = dark.filter((g) => g.due && g.due >= day).toSorted(byDue)[0];
  const on = sayDay(day, today);
  return fit(END_ROOM, (names) =>
    join<Told[number]>([
      passed.length === 0
        ? [t("later.none", { day: on })]
        : tell("later.touch", { count: passed.length, day: on, stars: nameSome(passed, names) }),
      !next
        ? [t("later.noOther")]
        : next.due === day
          ? tell("later.sameDay", { star: next })
          : tell("later.next", { star: next, day: sayDay(next.due!, today) }),
    ]),
  );
}

/** What threatens the sky on screen: nothing most of the time. */
export const sayTrouble = ({ storage, notice }: Pick<SkyState, "storage" | "notice">): string =>
  storage === "offline"
    ? t(notice ? "trouble.offlineDropped" : "trouble.offline")
    : notice
      ? droppedText(notice)
      : storage === "unsaved"
        ? t("trouble.unsaved")
        : "";

/** Before a file takes the place of the sky. `picked`: null if it is not a sky. `mine`: null if it cannot be read. */
export function sayReplace(picked: Sky | null, mine: Sky | null): string {
  if (!picked) return t("replace.notASky");
  const has = ({ length }: Sky) => t("replace.has", { count: length, stars: stars(length) });
  const loss = mine ? t("replace.loss", { has: has(mine) }) : t("replace.lossUnread");
  return t("replace.ask", { has: has(picked), loss });
}

/** The stars that did not join the sky, and where their words are. */
export const sayLost = (titles: readonly string[]) =>
  titles.length === 0 ? "" : t("trouble.lost", { titles: quoted(titles) });

/** Why there is no sky to show. `isShared`: it comes from the address of the page. */
export const sayUnread = (isOffline: boolean, isShared: boolean) =>
  t(isOffline ? "trouble.unreached" : isShared ? "sky.unopened" : "trouble.unread");
