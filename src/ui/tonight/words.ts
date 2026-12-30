// What the guide says, from the data only.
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
import { droppedText, dueLine, errorText } from "../wording";
import type { Visits } from "@/application/ports";

export const dayAfter = (day: IsoDate, count: number): IsoDate =>
  new Date(Date.parse(day) + Math.round(count) * 86_400_000).toISOString().slice(0, 10);

/** Without the year when it is this one. */
export const sayDay = (day: IsoDate, today: IsoDate) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    ...(day.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
  })
    .format(new Date(day))
    .replaceAll(" ", "\u00a0");

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
export const sayNumber = (n: number) => NUMBERS[n] ?? String(n);
export const low = (n: number) => sayNumber(n).toLowerCase();
export const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

const upper = (words: string) => words.replace(/^./u, (first) => first.toUpperCase());

/** Days, then months, then years: nobody counts 44 weeks. */
function span(days: number) {
  if (days < 60) return `${low(days)} ${plural(days, "day")}`;
  const months = Math.round(days / 30.44);
  if (months < 24 && months !== 12) return `${low(months)} months`;
  const years = Math.floor(months / 12);
  return `${months % 12 > 0 ? "more than " : ""}${low(years)} ${plural(years, "year")}`;
}

/** The nights go by, and the narrator says how long it was, from a week away. */
export const isLongAway = (days: number) => days >= 7;

export function sayAbsence(last: IsoDate, today: IsoDate) {
  const days = daysUntil(today, last);
  if (days === 1) return "You were here yesterday.";
  if (!isLongAway(days)) return `You were here ${span(days)} ago.`;
  const gone = days >= 14 && days < 60 ? `${low(Math.round(days / 7))} weeks` : span(days);
  return `You were last here on ${sayDay(last, today)}. ${upper(gone)} ${gone === "one year" ? "has" : "have"} gone by.`;
}

/** Under the title of a star: what its place in the sky says, in words. */
export function statusLine(goal: Goal, today: IsoDate): string {
  if (goal.failed) return "Failed";
  if (goal.done || !goal.due) return "";
  const days = daysUntil(goal.due, today);
  if (days < 0) return `Was for ${sayDay(goal.due, today)}`; // a count of days would grow like a debt
  return days > DUE_SOON_DAYS ? sayDay(goal.due, today) : dueLine(goal.due, today);
}

/** What can be changed in a star, where it is written. */
export type Edit = "title" | "due" | "on" | "serves" | "helpers" | "galaxies";
/** An order to the narrator. Always in the same words: Light it, Put it out, Mark it as failed, Try it again, Take it out of the sky. */
export type Deed =
  | Readonly<{ do: "light" | "dark" | "fail" | "again" | "out"; goal: Goal; words: string }>
  | Readonly<{ do: "unlink"; goal: Goal; parent: Goal; words: string }>;
export type Undo = Readonly<{ undo: true; words: string }>;
export const UNDO: Undo = { undo: true, words: "Undo" };
/** Words that open what they say, to change it there. */
export type Blank = Readonly<{ set: Edit; goal: Goal; words: string }>;
/** Words that open the list of every star, on this one. */
export type More = Readonly<{ more: string; at: GoalId }>;
/** Stars told by their number: pressed, the words give way to their names. `isLast`: it ends a list of names. */
export type Fold = Readonly<{ fold: string; goals: readonly Goal[]; isLast?: boolean }>;
/** A sentence; a title is said as a Goal, so that it can be opened. */
export type Told = readonly (string | Goal | Deed | Undo | Blank | More | Fold)[];
export const wordsOf = (part: Told[number]) =>
  typeof part === "string"
    ? part
    : "more" in part
      ? part.more
      : "fold" in part
        ? `${part.isLast ? " and " : ""}${part.fold}`
        : "words" in part
          ? part.words
          : `“${part.title}”`;
/** The star a part of a sentence is about. */
export const starOf = (part: Told[number]): Goal | undefined =>
  typeof part === "string" || "more" in part || "fold" in part || "undo" in part ? undefined : "goal" in part ? part.goal : part;

export const listOf = (goals: readonly Goal[]): Told =>
  goals.flatMap((goal, i) => (i === 0 ? [goal] : [i === goals.length - 1 ? " and " : ", ", goal]));

const count = (goals: readonly Goal[], noun = "star"): Fold => ({
  fold: `${sayNumber(goals.length)} ${plural(goals.length, noun)}`,
  goals,
});

/** Two or three names at most, then a number. */
function nameSome(goals: readonly Goal[], names: number): Told {
  if (goals.length <= (names > 1 ? names + 1 : Math.max(1, names))) return listOf(goals);
  if (names === 0) return [count(goals)];
  const left = goals.slice(names);
  return [
    ...goals.slice(0, names).flatMap((goal, i) => (i === 0 ? [goal] : [", ", goal])),
    { fold: `${low(left.length)} ${plural(left.length, "other")}`, goals: left, isLast: true },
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
  if (days < 2) return days === 0 ? "for today" : "for tomorrow";
  const words = span(days);
  return `${days < 60 || words.startsWith("more") ? "" : "about "}${words} away`;
}
const sayTime = (due: IsoDate, today: IsoDate) =>
  due < today ? `was for ${sayDay(due, today)}` : `is ${sayAway(daysUntil(due, today))}`;

/** Lit since the last visit, before anything is done tonight. Opened again today, a star of this day may have been lit by hand. */
export const litSince = (sky: Sky, today: IsoDate, { last, isAgain }: Visits): ReadonlySet<GoalId> =>
  new Set(
    sky.filter((g) => last && g.done && g.markedOn && g.markedOn > last && !(isAgain && g.markedOn === today)).map((g) => g.id),
  );

const sayFresh = (goals: readonly Goal[], names: number, today: IsoDate): Told =>
  goals.length === 0
    ? []
    : goals.length > 1
      ? [...nameSome(goals, names), " lit up while you were away."]
      : [
          goals[0]!,
          goals[0]!.markedOn === today
            ? " lit up today."
            : ` lit up on ${sayDay(goals[0]!.markedOn!, today)}, while you were away.`,
        ];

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
    if (passed.length > 0)
      return [
        n === 1 ? before[0]! : count(before, "other"),
        ` ${n === 1 ? "was" : "were"} already on the horizon when you left.`,
      ];
    const why = last
      ? `as you left ${n === 1 ? "it" : "them"}`
      : `with ${n === 1 ? "its date" : "their dates"} behind ${n === 1 ? "it" : "them"}`;
    return [n === 1 ? before[0]! : count(before), ` ${n === 1 ? "rests" : "rest"} on the horizon, ${why}.`];
  };
  const sayQuiet = (): Told => {
    if (late.length > 0 || (soon.length > 0 && !isLong)) return [];
    if (soon.length > 0) return ["No date has passed."];
    if (next) return ["No date has passed. The next one is ", next, `, on ${sayDay(next.due!, today)}.`];
    if (fresh.size > 0) return [];
    if (open.length === 0) return [sky.every((g) => g.done) ? "Every star is lit." : "No star is waiting for you."];
    if (open.length === 1) return [open[0]!, last ? " has no date, so it has not moved." : " has no date yet."];
    return [`None of the stars to light has a date${last ? ", so none has moved" : " yet"}.`];
  };
  return fit(ROOM, (names) =>
    join<Told[number]>([
      last ? [sayAbsence(last, today)] : [],
      sayFresh(
        sky.filter((g) => fresh.has(g.id)),
        names,
        today,
      ),
      passed.length === 0
        ? []
        : [
            passed.length === 1 ? "The date of " : "The dates of ",
            ...nameSome(passed, names),
            passed.length === 1 ? " has passed." : " have passed.",
          ],
      sayBefore(),
      sayQuiet(),
      soon.length === 0
        ? []
        : soon.length === 1
          ? [soon[0]!, ` ${sayTime(soon[0]!.due!, today)}.`]
          : [...nameSome(soon, names), " are drawing near."],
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
  const agenda = agendaOf(sky, today, new Set());
  const next = here(agenda.next);
  const lone = dark.length === 1 ? next.indexOf(dark[0]!) : -1;
  const start = lone >= 0 ? lone : turnOf(today, 1, next.length);
  const dated = here([...agenda.overdue, ...agenda.soon]);
  return dated.length > 0 ? dated : [...next.slice(start), ...next.slice(0, start)];
}

type Light = (words?: string) => Told;
// The same question at each stop would be a form. The first one also says that a day can move.
const PAST: readonly ((light: Light, day: Blank) => Told)[] = [
  (light, day) => ["Is it done? ", ...light(), ", or give it ", day, "."],
  (light) => ["If it is done by now, ", ...light("light it"), "."],
  (light) => ["Done since then? ", ...light(), "."],
];
const NEAR: readonly ((light: Light) => Told)[] = [
  (light) => ["Done already? ", ...light(), "."],
  (light) => ["If it is done already, ", ...light("light it"), "."],
];

/** The question about one or two stars: the ones that matter most tonight. `met`: how many times it was just asked. */
function sayAsk(sky: Sky, root: Goal, steps: readonly Goal[], today: IsoDate, met: number, isAfter = false): Told {
  return join<Told[number]>(
    steps.map((goal, i): Told => {
      const light: Light = (words = "Light it") => [{ do: "light", goal, words }];
      const isIt = goal === root && !isAfter; // just named
      const isStated = goal.checkOn || isSynced(sky, goal.id); // lights itself, or with its own stars: nothing to ask
      if (isStated)
        return isIt
          ? []
          : [goal, goal.checkOn ? ` will light itself on ${sayDay(goal.checkOn, today)}.` : ` ${sayTime(goal.due!, today)}.`];
      if (dueStatusOf(sky, goal.id, today) === "none") {
        if (isIt) return ["If it is done, ", ...light("light it"), "."];
        return i > 0 || isAfter
          ? ["And ", goal, "? If it is done, ", ...light("light it"), "."]
          : ["Is ", goal, " done? ", ...light(), "."];
      }
      if (i > 0) return ["And ", goal, `, ${sayAway(daysUntil(goal.due!, today))}? `, ...light(), "."];
      const ask = isLate(goal, today)
        ? PAST[met % PAST.length]!(light, { set: "due", goal, words: "another day" })
        : NEAR[met % NEAR.length]!(light);
      return isIt ? ask : [goal, ` ${sayTime(goal.due!, today)}. `, ...ask];
    }),
  );
}

/** The direct sub-goals of a star, as everywhere in the app. Nothing while they are all dark: others may shine further out, and the picture says it better. */
function sayAround(sky: Sky, id: GoalId): string {
  const { done, failed, total } = progressOf(sky, id);
  if (done + failed === 0) return "";
  if (total === 1) return `The one star around it ${done ? "shines" : "has failed"}.`;
  const all = total === 2 ? "Both" : `All ${low(total)}`;
  if (done === total) return `${all} stars around it shine.`;
  if (failed === total) return `${all} stars around it have failed.`;
  const lost = failed > 0 ? `${low(failed)} ${plural(failed, "has", "have")} failed` : "";
  const dark = total - failed;
  if (done === 0)
    return `Of the ${low(total)} stars around it, ${lost} and ${low(dark)} ${plural(dark, "is", "are")} still dark.`;
  return `${sayNumber(done)} of the ${low(total)} stars around it ${plural(done, "shines", "shine")}${lost && `, and ${lost}`}.`;
}

// Undated stars met one after the other on a quiet evening.
const HIGH = [
  [" hangs high up, without a date.", "If it is done, "],
  [" has no date either.", "Perhaps it is done? Then "],
  [" keeps them company up there.", "And if this one is done, "],
] as const;
const hangsAlone = (sky: Sky, goal: Goal) => isOpen(goal) && !goal.due && !goal.checkOn && progressOf(sky, goal.id).total === 0;

/** What a stop asks about: two in a row of the same kind are not told in the same words. */
export function kindOfStop(sky: Sky, root: Goal, today: IsoDate): "high" | "late" | "soon" | "other" {
  if (hangsAlone(sky, root)) return "high";
  const next = stepsOf(sky, root, today)[0];
  return !next ? "other" : isLate(next, today) ? "late" : isSoon(next, today) ? "soon" : "other";
}

/** One main star and what is linked under it: where it stands, then the question. `met`: how many stops of the same kind came before it. */
export function sayStop(sky: Sky, root: Goal, today: IsoDate, fresh: ReadonlySet<GoalId>, met = 0, asked = NOBODY): Told {
  if (hangsAlone(sky, root)) {
    const [lead, ask] = HIGH[Math.min(met, HIGH.length - 1)]!;
    return [
      root,
      `${sky.length === 1 ? " hangs alone, high up, without a date." : lead} ${ask}`,
      { do: "light", goal: root, words: "light it" },
      ".",
    ];
  }
  const ids = withDescendants(sky, root.id);
  const mine = sky.filter((g) => ids.has(g.id));
  const news = mine.filter((g) => g.done && fresh.has(g.id));
  const around = sayAround(sky, root.id);
  const isWhole = mine.every((g) => g.done);
  const steps = stepsOf(sky, root, today, asked);
  const isNextLate = steps[0] !== undefined && isLate(steps[0], today);
  // One day that has passed is enough for a stop: the one of the star asked about.
  const isSunk = isLate(root, today) && isNextLate && steps[0] !== root;
  const rests = met % 2 === 0 ? " rests on the horizon" : " has come down to the horizon";

  const lead = ((): Told => {
    if (root.done) {
      if (news.includes(root))
        return [...sayFresh([root], 1, today), around && ` ${isWhole ? "Every star in it shines." : around}`];
      if (isWhole)
        return [
          root,
          around
            ? " is whole: every star in it shines."
            : ` shines on its own${root.doneOn ? `, since ${sayDay(root.doneOn, today)}` : ""}.`,
        ];
      return [root, ` is lit already. ${around}`.trimEnd()];
    }
    if (root.failed) return [root, ` has failed, and keeps its place. ${around}`.trimEnd()];
    if (root.checkOn) return [root, ` will light itself on ${sayDay(root.checkOn, today)}. ${around}`.trimEnd()];
    if (isOneAway(sky, root))
      return [
        root,
        `${isSunk ? `${rests},` : isLate(root, today) ? ` ${sayTime(root.due!, today)}, and is` : " is"} one star away from lighting up.`,
      ];
    if (isSunk) return [root, `${rests}. ${around}`.trimEnd()];
    if (root.due) return [root, ` ${sayTime(root.due, today)}. ${around}`.trimEnd()];
    if (!around) return [root, " hangs high, without a date."];
    const [before, after] = around.split("around it");
    return [`${before}around `, root, after!];
  })();
  return fit(ROOM, (names) =>
    join<Told[number]>([
      lead,
      news.includes(root) ? [] : sayFresh(news, names, today),
      sayAsk(sky, root, steps.slice(0, isNextLate ? Math.min(1, names) : names), today, met),
    ]),
  );
}

/** The constellations the visit did not stop at, in one breath: the stars whose day has passed or is near, then the main stars of the others. */
export function sayRest(sky: Sky, others: readonly Goal[], today: IsoDate): Told {
  const members = new Map(others.map((root) => [root, withDescendants(sky, root.id)]));
  const dated = (is: typeof isLate) =>
    sky.filter((g) => is(g, today) && [...members.values()].some((ids) => ids.has(g.id))).toSorted(byDue);
  const [late, soon] = [dated(isLate), dated(isSoon)];
  const calm = others.filter((root) => ![...late, ...soon].some((g) => members.get(root)!.has(g.id)));
  const kinds = Map.groupBy(calm, (root) =>
    root.done ? "lit" : root.failed ? "failed" : root.checkOn ? "planned" : root.due ? "later" : "high",
  );
  const words = {
    later: ["is for later", "are for later"],
    planned: ["will light itself when its day comes", "will light themselves when their days come"],
    lit: ["shines already", "shine already"],
    failed: ["has failed, and keeps its place", "have failed, and keep their places"],
    high: ["hangs high, without a date", "hang high, without a date"],
  } as const;
  const sayDated = (goals: readonly Goal[], names: number, end: string): Told =>
    goals.length === 0
      ? []
      : goals.length === 1
        ? [goals[0]!, ` ${sayTime(goals[0]!.due!, today)}.`]
        : [...(goals.length <= names ? listOf(goals) : [count(goals)]), end];
  return fit(ROOM, (names) => {
    let noun = "other";
    return join<Told[number]>([
      sayDated(late, names, " have dates that have passed."),
      sayDated(soon, names, " have dates drawing near."),
      ...(Object.keys(words) as (keyof typeof words)[]).map((kind): Told => {
        const goals = kinds.get(kind) ?? [];
        if (goals.length === 0) return [];
        const only = goals.length === 1 ? goals[0]! : undefined;
        const end = kind === "later" && only ? ` ${sayTime(only.due!, today)}.` : ` ${words[kind][only ? 0 : 1]}.`;
        if (goals.length <= Math.max(1, names)) return [...listOf(goals), end];
        const told: Fold = noun === "other" ? count(goals, "other") : { fold: `${sayNumber(goals.length)} more`, goals };
        noun = "more";
        return [told, end];
      }),
    ]);
  });
}

const isLitIn = (sky: Sky, id: GoalId) => sky.some((g) => g.id === id && g.done);
const byDate = (a: Goal, b: Goal) => (a.due ?? "9999").localeCompare(b.due ?? "9999");
const dayIn = (set: "due" | "on", goal: Goal, day: IsoDate | null | undefined, today: IsoDate, none: string): Blank => ({
  set,
  goal,
  words: day ? sayDay(day, today) : none,
});

/** The page of a star begins with what it is, its day, and the question if it is dark. `isWriting`: only the facts, one of which is being changed. */
export function sayStar(sky: Sky, goal: Goal, today: IsoDate, found: (goal: Goal) => string, isWriting = false): Told {
  const { due, doneOn, checkOn } = goal;
  if (goal.done || goal.failed)
    return [
      goal,
      goal.done ? " is lit" : " has failed",
      doneOn ? (goal.done ? ", since " : ", on ") : ". ",
      dayIn("on", goal, doneOn, today, "Say which day"),
      ".",
      ...(isWriting
        ? []
        : goal.done
          ? [` On the ground it shows ${found(goal)}. `, { do: "dark", goal, words: "Put it out" } as const, "."]
          : [
              ` It keeps its place${isAlone(sky, goal) ? "" : " and its links"}. `,
              { do: "again", goal, words: "Try it again" } as const,
              ".",
            ]),
    ];
  const days = due ? daysUntil(due, today) : 0;
  const stands: Told = checkOn
    ? [goal, " will light itself on ", dayIn("on", goal, checkOn, today, "")]
    : due
      ? [
          goal,
          days < 0 ? " was for " : " is for ",
          dayIn("due", goal, due, today, ""),
          days < 0 ? "" : `, ${days === 0 ? "today" : days === 1 ? "tomorrow" : sayAway(days)}`,
        ]
      : [goal, " has ", dayIn("due", goal, null, today, "no date"), ", so it never sets"];
  if (isWriting) return [...stands, "."];
  const ask = isSynced(sky, goal.id) ? "Is it done, with all its stars?" : checkOn || days > 0 ? "Done already?" : "Is it done?";
  return [
    ...stands,
    `. ${ask} `,
    { do: "light", goal, words: "Light it" },
    ", or ",
    { do: "fail", goal, words: "mark it as failed" },
    ".",
  ];
}

export const isAlone = (sky: Sky, goal: Goal) =>
  goal.parentIds.length === 0 && !goal.galaxyIds?.length && progressOf(sky, goal.id).total === 0;

/** What a star is linked to, and its galaxies: only what there is, or one invitation if there is nothing. */
export function sayLinks(sky: Sky, goal: Goal, galaxies: readonly Galaxy[], today: IsoDate): Told {
  if (isAlone(sky, goal)) return ["It stands alone. ", ...sayCould(sky, goal)];
  const parents = sky.filter((g) => goal.parentIds.includes(g.id));
  const names = galaxies.filter((g) => goal.galaxyIds?.includes(g.id)).map((g) => g.name);
  const serves: Told = parents.length === 0 ? [] : [{ set: "serves", goal, words: "serves" }, " ", ...nameSome(parents, 2)];
  const belongs: Told =
    names.length === 0
      ? []
      : [
          "belongs to ",
          { set: "galaxies", goal, words: names.length < 3 ? names.join(" and ") : `${low(names.length)} galaxies` },
        ];
  return join<Told[number]>([
    serves.length + belongs.length === 0
      ? []
      : ["It ", ...serves, serves.length > 0 && belongs.length > 0 ? " and " : "", ...belongs, "."],
    progressOf(sky, goal.id).total > 0
      ? sayHelp(sky, goal, today)
      : isOpen(goal)
        ? [{ set: "helpers", goal, words: "Add a star that helps it" }, "."]
        : [],
  ]);
}

/** What it is not linked to yet. */
export function sayCould(sky: Sky, goal: Goal): Told {
  const could: Blank[] = [
    ...(goal.parentIds.length === 0 && sky.length > 1
      ? [{ set: "serves", goal, words: "link it to another star" } as const]
      : []),
    ...(isAlone(sky, goal) && isOpen(goal)
      ? [{ set: "helpers", goal, words: `add ${sky.length > 1 ? "one" : "a star"} that helps it` } as const]
      : []), // otherwise said with its links
    ...(goal.galaxyIds?.length ? [] : [{ set: "galaxies", goal, words: "put it in a galaxy" } as const]),
  ];
  return could.length === 0
    ? []
    : ["You can ", ...could.flatMap((blank, i) => [i === 0 ? "" : i === could.length - 1 ? ", or " : ", ", blank]), "."];
}

/** What helps a star, with the state of each one. Above three, the most pressing ones, then a number. */
export function sayHelp(sky: Sky, goal: Goal, today: IsoDate): Told {
  const kids = sky.filter((g) => g.parentIds.includes(goal.id));
  const lit = kids.filter((g) => g.done);
  const failed = kids.filter((g) => g.failed);
  const dark = kids.filter(isOpen).toSorted(byDate);
  const n = kids.length;
  // Lighting a synced star would light all of its own: that is asked on its page.
  const light = (kid: Goal): Told => (isSynced(sky, kid.id) ? ["."] : [": ", { do: "light", goal: kid, words: "Light it" }, "."]);
  const stands = (kid: Goal): Told =>
    kid.done
      ? [" is lit."]
      : kid.failed
        ? [" has failed."]
        : kid.checkOn
          ? [` will light itself on ${sayDay(kid.checkOn, today)}.`]
          : isLate(kid, today)
            ? [` was for ${sayDay(kid.due!, today)}`, ...light(kid)]
            : [" is still dark", ...light(kid)];
  if (n === 1) return [kids[0]!, " ", { set: "helpers", goal, words: "helps it" }, ", and", ...stands(kids[0]!)];
  const isPlain = (kid?: Goal) => kid && !kid.checkOn && !isLate(kid, today);
  const tellDark = (some: readonly Goal[]) =>
    some.map((kid, i): Told => (isPlain(kid) && isPlain(some[i - 1]) ? ["So is ", kid, ...light(kid)] : [kid, ...stands(kid)]));
  const lead: Told = [{ set: "helpers", goal, words: `${sayNumber(n)} stars` }, " help it"];
  if (n <= 3)
    return join<Told[number]>([
      lit.length === n ? [...lead, ", all lit: ", ...listOf(lit), "."] : [...lead, "."],
      lit.length === 0 || lit.length === n ? [] : [...listOf(lit), ` ${plural(lit.length, "is", "are")} lit.`],
      failed.length === 0 ? [] : [...listOf(failed), ` ${plural(failed.length, "has", "have")} failed.`],
      ...tellDark(dark),
    ]);
  const counts = [
    lit.length === 0
      ? "none is lit"
      : lit.length === n
        ? "all are lit"
        : `${low(lit.length)} ${plural(lit.length, "is", "are")} lit`,
    ...(failed.length > 0 ? [`${low(failed.length)} ${plural(failed.length, "has", "have")} failed`] : []),
  ];
  return join<Told[number]>([
    [...lead, `: ${counts.join(", ")}.`],
    ...tellDark(dark.slice(0, 2)),
    ["See ", { more: `all ${low(n)}`, at: goal.id }, "."],
  ]);
}

// Answers: each one says what has just changed, what followed, and how to take it back.

/** Stars that turned with this one, for another reason than its own light. */
export function sayTurned(before: Sky, after: Sky, except?: GoalId): Told {
  const turned = (to: boolean) =>
    after.filter((g) => g.id !== except && g.done === to && before.some((b) => b.id === g.id && b.done !== to));
  const [lit, dark] = [turned(true), turned(false)];
  return join<Told[number]>([
    lit.length === 0 ? [] : [...nameSome(lit, 2), ` ${plural(lit.length, "lights", "light")} up in turn.`],
    dark.length === 0 ? [] : [...nameSome(dark, 2), ` ${plural(dark.length, "is", "are")} dark again.`],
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
  const said: Told[number][] =
    along.length > 0
      ? [goal, " is lit, and so ", plural(along.length, "is ", "are "), ...nameSome(along, 2), "."]
      : [goal, " is lit."];
  if (fresh.length > 0)
    said.push(
      " The light climbs to ",
      ...(fresh.length > 3 ? [`${low(fresh.length)} stars`] : listOf(fresh)),
      fresh.length === 1 ? ", and it lights up too." : ", and they light up too.",
    );
  else
    for (const parent of still.slice(0, 2)) {
      const { done, total } = progressOf(after, parent.id);
      const share =
        done < total
          ? `${low(done)} of its ${low(total)} stars`
          : total === 1
            ? "its one star"
            : total === 2
              ? "both its stars"
              : `all ${low(total)} of its stars`;
      said.push(" The light climbs to ", parent, `: ${share} ${plural(done, "shines", "shine")}.`);
    }
  said.push(` On the ground, you can now see ${[goal, ...turned].slice(0, 2).map(found).join(" and ")}. `, UNDO);
  if (!root) return [...said, ", or say ", { set: "on", goal, words: "which day" }, "."];
  said.push(".");
  const top = after.find((g) => g.id === root.id) ?? root;
  const ids = withDescendants(after, top.id);
  if (ids.size > 1 && after.every((g) => g.done || !ids.has(g.id))) return [...said, " Every star here shines now."];
  const next = sayAsk(after, top, stepsOf(after, top, today, asked).slice(0, 1), today, 1, true);
  return next.length === 0 || lengthOf([...said, ...next]) > ROOM ? said : [...said, " ", ...next];
}

export function sayDark(before: Sky, after: Sky, goal: Goal): Told {
  const fell = before.filter((g) => g.done && g.id !== goal.id && !isLitIn(after, g.id));
  const stays = after.find((g) => goal.parentIds.includes(g.id) && g.done);
  return [
    goal,
    " is dark again",
    ...(fell.length > 0 ? [fell.length === 1 ? ", and so is " : ", and so are ", ...nameSome(fell, 2)] : []),
    ". ",
    UNDO,
    ".",
    ...(stays ? [" ", stays, " stays lit. ", { do: "dark", goal: stays, words: "Put it out" } as const, " too?"] : []),
  ];
}

export const sayFailed = (before: Sky, after: Sky, goal: Goal): Told =>
  join<Told[number]>([
    [goal, " has failed. It keeps its place and its links. ", UNDO, ". Say ", { set: "on", goal, words: "which day" }, "."],
    sayTurned(before, after, goal.id),
  ]);

export const sayAgain = (before: Sky, after: Sky, goal: Goal): Told =>
  join<Told[number]>([
    [goal, isLitIn(after, goal.id) ? " lights up again, with all its stars. " : " is to do again. ", UNDO, "."],
    sayTurned(before, after, goal.id),
  ]);

export function sayTaken(before: Sky, after: Sky, goal: Goal): Told {
  const kept = after.filter(
    (g) => goal.parentIds.includes(g.id) || before.find((b) => b.id === g.id)?.parentIds.includes(goal.id),
  );
  return join<Told[number]>([
    [`“${goal.title}” has left the sky. `, UNDO, "."],
    kept.length === 0
      ? []
      : kept.length > 3
        ? [`The ${low(kept.length)} stars it was linked to are still here.`]
        : [...listOf(kept), ` ${plural(kept.length, "is", "are")} still here.`],
    sayTurned(before, after),
  ]);
}

export const sayAdded = (before: Sky, after: Sky, goal: Goal): Told =>
  join<Told[number]>([
    [goal, " has joined the sky. ", UNDO, "."],
    sayTurned(before, after),
    [
      "Give it ",
      { set: "due", goal, words: goal.due ? "another day" : "a day" },
      ", or ",
      { set: "helpers", goal, words: "a star that helps it" },
      ".",
    ],
  ]);

export const sayHelping = (before: Sky, after: Sky, goal: Goal): Told =>
  join<Told[number]>([[goal, " helps it now. ", UNDO, "."], sayTurned(before, after)]);
export const sayUnlinked = (before: Sky, after: Sky, goal: Goal, parent: Goal): Told =>
  join<Told[number]>([[goal, " no longer helps ", parent, ". ", UNDO, "."], sayTurned(before, after)]);

/** Said from anywhere, so it names the star that is back as it was. */
export function sayUndone(before: Sky, after: Sky, id: GoalId | null): Told {
  const [was, is] = [before, after].map((sky) => sky.find((g) => g.id === id));
  return [
    is && was ? "Undone: " : "",
    is ?? (was ? `“${was.title}”` : "Undone"),
    is && was ? " is as it was." : is ? " is back in the sky." : was ? " is no longer in the sky." : ".",
  ];
}

/** Why it cannot be done, with what would repair it. */
export function sayRefusal(error: SessionError, sky: Sky, today: IsoDate, goal?: Goal): Told {
  const other =
    goal &&
    (error === "CHECK_FAILED" ? failedBelow(sky, goal.id) : error === "CHECK_PLANNED" ? plannedAhead(sky, goal.id) : undefined);
  // Of a deed as of an entry, which stays where it is written.
  if (error === "SKY_OFFLINE") return ["The server is out of reach, so nothing has changed."];
  if (!goal || !other) return [errorText[error] ?? "This could not be changed."];
  if (error === "CHECK_PLANNED")
    return [
      goal,
      " cannot be lit before ",
      other,
      ", which will light itself on ",
      { set: "on", goal: other, words: sayDay(other.checkOn!, today) },
      ".",
    ];
  return [
    goal,
    " cannot be lit while ",
    other,
    " has failed. ",
    { do: "again", goal: other, words: "Try it again" },
    ...(other.parentIds.includes(goal.id)
      ? [", or ", { do: "unlink", goal: other, parent: goal, words: "unlink it" } as const]
      : []),
    ".",
  ];
}

export function sayLinkRefusal(error: SessionError, sky: Sky, today: IsoDate, parent: Goal, child: Goal): Told {
  if (error !== "LINK_CYCLE") return sayRefusal(error, sky, today);
  return [
    parent,
    " already helps ",
    child,
    ", so ",
    child,
    " cannot help it in return.",
    ...(parent.parentIds.includes(child.id)
      ? [" ", { do: "unlink", goal: parent, parent: child, words: "Unlink them" } as const, " first."]
      : []),
  ];
}

/** Places do not count: the sky arranges itself. */
const isSame = (a: Sky, b: Sky) => {
  const [was, is] = [a, b].map((sky) =>
    JSON.stringify(sky, (key, value: unknown) => (key === "x" || key === "y" ? undefined : value)),
  );
  return was === is;
};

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
    const them = plural(sky.length, "it", "them");
    if (shining === 0)
      return isBack && isSame(first, sky) ? `Your ${plural(sky.length, "star is", "stars are")} just as you left ${them}.` : "";
    const stars = `${sayNumber(shining)} ${plural(shining, "star shines", "stars shine")}`;
    if (!isBack || !isSame(first, sky)) return `${stars}.`;
    const isNew = sky.filter((g) => g.done && since.has(g.id)).length;
    return isNew > 0
      ? `${stars}, ${low(isNew)} more than on your last visit.`
      : `${stars}, just as you left ${plural(shining, "it", "them")}.`;
  };
  return fit(END_ROOM, (names) => {
    const tell = (goals: readonly Goal[], one: string, many: string): Told =>
      goals.length === 0 ? [] : [...nameSome(goals, names), goals.length === 1 ? one : many];
    const left: Told =
      gone.length === 0
        ? []
        : [gone.length === 1 ? `“${gone[0]!.title}” has left the sky.` : `${sayNumber(gone.length)} stars have left the sky.`];
    if (shining === sky.length)
      return join<Told[number]>([
        lit.length === 0 ? [] : [lit.length === 1 ? "That was the last one." : "Those were the last ones."],
        left,
        ["Every star is lit, and by their light you can see the whole valley, down to the last lamp."],
      ]);
    const changes = [
      mains.length > 0
        ? tell(mains, ` is lit, and in the valley stands ${found(mains[0]!)}.`, " are lit, and their lamps are on in the valley.")
        : tell(
            lit,
            ` ${lit.length > 0 ? `is lit, and the valley shows you ${found(lit[0]!)}` : ""}.`,
            ` are lit, and the valley shows you ${lit
              .slice(0, 2)
              .map(found)
              .join(lit.length > 2 ? ", " : " and ")}${lit.length > 2 ? " and more" : ""}.`,
          ),
      around.length === 0
        ? []
        : [
            around.length === 1 ? around[0]! : count(around, "other"),
            ` ${plural(around.length, "shines", "shine")} with ${mains.length === 1 ? "it" : "them"}.`,
          ],
      added.length > 2 ? [count(added), " are new in the sky."] : tell(added, " is new in the sky.", " are new in the sky."),
      tell(again, " is to do again.", " are to do again."),
      tell(failed, " has failed, and keeps its place.", " have failed, and keep their places."),
      left,
    ];
    return join<Told[number]>([
      [mains.length > 0 ? "That is all for tonight, and it was a great one." : "That is all for tonight."],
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
  return fit(END_ROOM, (names) => [
    `On ${sayDay(day, today)}, if nothing changes, `,
    ...(passed.length === 0
      ? ["no star touches the horizon."]
      : [...nameSome(passed, names), passed.length === 1 ? " touches the horizon." : " touch the horizon."]),
    ...(next
      ? [" The next one is ", next, next.due === day ? ", that very day." : `, on ${sayDay(next.due!, today)}.`]
      : [" No other date is ahead."]),
  ]);
}

/** What threatens the sky on screen: nothing most of the time. */
export const sayTrouble = ({ storage, notice }: Pick<SkyState, "storage" | "notice">): string =>
  storage === "offline"
    ? `The server is out of reach: your sky cannot be changed for now.${notice ? " What you just changed was not saved." : ""} Trying again…`
    : notice
      ? droppedText[notice]
      : storage === "unsaved"
        ? "What you change tonight is not being kept, and will be lost when you close this page."
        : "";

/** Before a file takes the place of the sky. `picked`: null if it is not a sky. `mine`: null if it cannot be read. */
export function sayReplace(picked: Sky | null, mine: Sky | null): string {
  if (!picked) return "This file is not a sky exported from Constellation, so nothing has changed.";
  const starsOf = ({ length }: Sky) => `${length === 0 ? "no" : low(length)} ${plural(length, "star")}`;
  const loss = mine ? `Yours has ${starsOf(mine)}, and would be gone.` : "Yours, which cannot be read, would be gone for good.";
  return `Put the sky of this file in place of yours? It has ${starsOf(picked)}. ${loss}`;
}

/** The stars that did not join the sky, and where their words are. */
export const sayLost = (titles: readonly string[]) =>
  titles.length === 0
    ? ""
    : `Still to be written again, in New star: ${new Intl.ListFormat("en-GB").format(titles.map((title) => `“${title}”`))}.`;

/** Why there is no sky to show. `isShared`: it comes from the address of the page. */
export const sayUnread = (isOffline: boolean, isShared: boolean) =>
  isOffline
    ? "Your sky is out of reach: the server does not answer. Nothing in it was changed. Trying again…"
    : isShared
      ? "This sky cannot be opened. Check the address of the file, and that its site lets others read it."
      : "Your sky is still there, but it cannot be read, so it cannot be shown. Nothing in it was changed.";
