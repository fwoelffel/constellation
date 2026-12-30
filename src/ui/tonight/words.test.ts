import { describe, expect, it } from "vitest";
import { checkPlanned, linkGoals, removeGoal, setDone, setFailed, type Goal, type Sky } from "@/domain/goal";
import {
  litSince,
  sayAbsence,
  sayAdded,
  sayDark,
  sayEnd,
  sayFailed,
  sayCould,
  sayHelp,
  sayLater,
  sayLinkRefusal,
  sayLinks,
  sayLit,
  sayRefusal,
  sayReplace,
  sayRest,
  sayReturn,
  sayStar,
  sayStop,
  sayTaken,
  sayTrouble,
  sayUndone,
  sayUnread,
  statusLine,
  tourOf,
  wordsOf,
  type Told,
} from "./words";

const TODAY = "2027-05-15";
const LAST = "2027-03-20"; // eight weeks before
const NONE = new Set<string>();

const star = (id: string, patch: Partial<Goal> = {}): Goal => ({
  id,
  title: id,
  due: null,
  done: false,
  parentIds: [],
  x: 0,
  y: 0,
  ...patch,
});
const under = (parent: string, id: string, patch: Partial<Goal> = {}) => star(id, { parentIds: [parent], ...patch });
const lit = { done: true } as const;
const failed = { failed: true } as const;
const text = (said: Told) =>
  said
    .map((part) =>
      typeof part === "string"
        ? part
        : "fold" in part
          ? `${part.isLast ? " and " : ""}[${part.fold}]`
          : "more" in part || "set" in part
            ? `[${wordsOf(part)}]`
            : "words" in part
              ? `(${part.words})`
              : wordsOf(part),
    )
    .join("")
    .replaceAll("\u00a0", " ");
const many = (n: number, patch: Partial<Goal> = {}) => Array.from({ length: n }, (_, i) => star(`S${i + 1}`, patch));

it.each([
  ["2027-05-14", "You were here yesterday."],
  ["2027-05-12", "You were here three days ago."],
  ["2027-05-08", "You were last here on 8 May. Seven days have gone by."],
  [LAST, "You were last here on 20 March. Eight weeks have gone by."],
  ["2027-03-10", "You were last here on 10 March. Two months have gone by."],
  ["2026-07-15", "You were last here on 15 July 2026. Ten months have gone by."],
  ["2026-05-15", "You were last here on 15 May 2026. One year has gone by."],
  ["2025-01-15", "You were last here on 15 January 2025. More than two years have gone by."],
])("says how long it was since %s", (last, said) => {
  expect(sayAbsence(last, TODAY).replaceAll("\u00a0", " ")).toBe(said);
});

describe("the return", () => {
  const since = { due: "2027-05-10" };
  const before = { due: "2027-02-01" };
  const soon = { due: "2027-05-24" };
  it.each<[string, Sky, string]>([
    [
      "nothing passed, nothing near",
      [star("A", { due: "2027-10-01" })],
      "No date has passed. The next one is “A”, on 1 October.",
    ],
    ["nothing passed, one near", [star("A", soon)], "No date has passed. “A” is nine days away."],
    ["today", [star("A", { due: TODAY })], "No date has passed. “A” is for today."],
    ["no date at all", many(3), "None of the stars to light has a date, so none has moved."],
    ["one star, without a date", [star("A")], "“A” has no date, so it has not moved."],
    ["everything lit", many(2, lit), "Every star is lit."],
    ["nothing left but failures", [star("A", lit), star("B", failed)], "No star is waiting for you."],
    ["one passed since", [star("A", since)], "The date of “A” has passed."],
    ["passed on the day of the last visit", [star("A", { due: LAST })], "The date of “A” has passed."],
    ["one passed before", [star("A", before)], "“A” rests on the horizon, as you left it."],
    ["ten passed before", many(10, before), "[Ten stars] rest on the horizon, as you left them."],
    ["both", [star("A", since), star("B", before)], "The date of “A” has passed. “B” was already on the horizon when you left."],
    [
      "seven since, three before",
      [...many(7, since), ...many(3, before)],
      "The dates of “S1”, “S2” and [five others] have passed. [Three others] were already on the horizon when you left.",
    ],
    ["several near", [star("A", soon), star("B", soon)], "No date has passed. “A” and “B” are drawing near."],
    [
      "failed stars have no date any more",
      [star("A", { ...since, ...failed }), star("B")],
      "“B” has no date, so it has not moved.",
    ],
  ])("%s", (_, sky, said) => {
    expect(text(sayReturn(sky, TODAY, LAST, NONE))).toBe(`You were last here on 20 March. Eight weeks have gone by. ${said}`);
  });

  it("begins with what lit up during the absence", () => {
    const sky = checkPlanned(
      [star("Garden"), under("Garden", "Tomatoes", { checkOn: "2027-05-08" }), star("Passport", since)],
      TODAY,
    );
    const fresh = litSince(sky, TODAY, { last: LAST, isAgain: false });
    expect(text(sayReturn(sky, TODAY, LAST, fresh))).toContain(
      "gone by. “Garden” and “Tomatoes” lit up while you were away. The date of “Passport” has passed.",
    );
    expect(text(sayStop(sky, sky[0]!, TODAY, fresh))).toBe(
      "“Garden” lit up on 8 May, while you were away. Every star in it shines.",
    );
    expect(text(sayEnd(sky, sky, fresh, () => ""))).toBe(
      "That is all for tonight. Two stars shine, two more than on your last visit.",
    );
  });

  it("does not take a star lit by hand earlier today for one of the absence", () => {
    const sky = [star("A", { done: true, markedOn: TODAY })];
    expect(litSince(sky, TODAY, { last: LAST, isAgain: true }).size).toBe(0);
    expect(litSince(sky, TODAY, { last: LAST, isAgain: false }).size).toBe(1);
  });

  it("speaks of no absence to someone it has never seen", () => {
    expect(text(sayReturn(many(2, before), TODAY, null, NONE))).toBe(
      "[Two stars] rest on the horizon, with their dates behind them.",
    );
    expect(text(sayReturn(many(2), TODAY, null, NONE))).toBe("None of the stars to light has a date yet.");
  });

  it("names fewer stars when their titles are long", () => {
    const long = (n: number, patch: Partial<Goal>) => many(n, patch).map((g) => ({ ...g, title: g.id.padEnd(60, "x") }));
    const said = text(sayReturn([...long(9, since), ...long(3, before), ...long(4, soon)], TODAY, LAST, NONE));
    expect(said.length).toBeLessThan(360);
    expect(said).toContain("have passed.");
    expect(said).toContain("are drawing near.");
  });
});

describe("a stop", () => {
  const main = star("Main", { due: "2027-10-15" });
  const kids = (...patches: Partial<Goal>[]) => [main, ...patches.map((patch, i) => under("Main", `K${i + 1}`, patch))];
  it.each<[string, Sky, string]>([
    ["no sub-goal", [main], "“Main” is about five months away. If it is done, (light it)."],
    ["one, dark", kids({}), "“Main” is one star away from lighting up. Is “K1” done? (Light it)."],
    [
      "one, failed",
      kids(failed),
      "“Main” is about five months away. The one star around it has failed. If it is done, (light it).",
    ],
    [
      "two, none lit",
      kids({ due: "2027-05-10" }, {}),
      "“Main” is about five months away. “K1” was for 10 May. Is it done? (Light it), or give it [another day].",
    ],
    [
      "two, one failed",
      kids(failed, {}),
      "Of the two stars around it, one has failed and one is still dark. Is “K2” done? (Light it).",
    ],
    [
      "late, and so are its stars",
      [
        star("Main", { due: "2027-05-01" }),
        under("Main", "K1", { due: "2027-04-01" }),
        under("Main", "K2", { due: "2027-04-02" }),
      ],
      "“Main” rests on the horizon. “K1” was for 1 April. Is it done? (Light it), or give it [another day].",
    ],
    [
      "three, one lit, one failed",
      kids(lit, failed, { checkOn: "2027-06-10" }),
      "“Main” is about five months away. One of the three stars around it shines, and one has failed. “K3” will light itself on 10 June.",
    ],
    ["two, both lit", kids(lit, lit), "“Main” is about five months away. Both stars around it shine. If it is done, (light it)."],
    [
      "three, all lit",
      kids(lit, lit, lit),
      "“Main” is about five months away. All three stars around it shine. If it is done, (light it).",
    ],
    [
      "only direct sub-goals count",
      [...kids({}, lit), under("K1", "Deep"), under("K1", "Deeper")],
      "“Main” is one star away from lighting up.",
    ],
    ["planned", [{ ...main, checkOn: "2027-06-10" }], "“Main” will light itself on 10 June."],
    ["planned and near", kids({ checkOn: "2027-05-20", due: "2027-05-20" }, {}), "“K1” will light itself on 20 May."],
    ["lit", [{ ...main, ...lit }], "“Main” shines on its own."],
    ["failed", [{ ...main, ...failed }], "“Main” has failed, and keeps its place."],
    ["years away", [star("Main", { due: "2031-05-15" })], "“Main” is about four years away."],
    ["undated, with stars", [star("Main"), under("Main", "K1"), under("Main", "K2")], "“Main” hangs high, without a date. Is “K"],
  ])("%s", (_, sky, said) => {
    expect(text(sayStop(sky, sky[0]!, TODAY, NONE))).toContain(said);
  });

  it("never asks whether a goal that will light itself is done", () => {
    const sky = kids({ checkOn: "2027-05-20", due: "2027-05-20" }, { ...lit });
    expect(text(sayStop(sky, main, TODAY, NONE))).toBe(
      "“Main” is one star away from lighting up. “K1” will light itself on 20 May.",
    );
  });

  it("does not ask twice in the same words, nor again about a star that is shared", () => {
    const sky = kids({ due: "2027-05-10" }, {});
    expect(text(sayStop(sky, main, TODAY, NONE, 1))).toBe(
      "“Main” is about five months away. “K1” was for 10 May. If it is done by now, (light it).",
    );
    expect(text(sayStop(sky, main, TODAY, NONE, 0, new Set(["K1"])))).toBe(
      "“Main” is about five months away. Is “K2” done? (Light it).",
    );
    expect(text(sayStop(sky, main, TODAY, NONE, 0, new Set(["K1", "K2"])))).toBe("“Main” is about five months away.");
  });

  it("does not say again a day written just above", () => {
    const sky = kids({ due: "2027-05-10" }, {});
    expect(text(sayStop(sky, main, TODAY, NONE, 0, NONE, true))).toBe(
      "“K1” was for 10 May. Is it done? (Light it), or give it [another day].",
    );
  });

  it("counts the same stars once one is lit", () => {
    const after = kids(lit, {}, {});
    expect(text(sayLit(kids({}, {}, {}), after, after[1]!, main, TODAY, () => "a jetty"))).toContain(
      "The light climbs to “Main”: one of its three stars shines.",
    );
  });
});

describe("the visit", () => {
  it("stops where there is something to say, five times at most, and gathers the others", () => {
    const sky = [
      ...many(6, { due: "2027-05-20" }),
      star("Late", { due: "2027-05-10" }),
      star("Far", { due: "2027-10-15" }),
      star("High"),
      star("Higher"),
      star("Highest"),
    ];
    const tour = tourOf(sky, sky, TODAY, LAST, NONE);
    expect(tour.map((g) => g.id)).toEqual(["S1", "S2", "S3", "S4", "Late"]);
    expect(
      text(
        sayRest(
          sky,
          sky.filter((g) => !tour.includes(g)),
          TODAY,
        ),
      ),
    ).toBe("“S5” and “S6” have dates drawing near. “Far” is about five months away. [Three others] hang high, without a date.");
  });

  it("names the star that has the date, not the main star above it", () => {
    const sky = [star("Tree"), under("Tree", "Workshop", { due: "2027-05-20" }), under("Tree", "Attic", { due: "2027-05-10" })];
    expect(text(sayRest(sky, [sky[0]!], TODAY))).toBe("“Attic” was for 10 May. “Workshop” is five days away.");
  });

  it("shows a few stars on a quiet evening, others the next day", () => {
    const sky = many(15);
    const [tonight, tomorrow] = [TODAY, "2027-05-16"].map((day) => tourOf(sky, sky, day, LAST, NONE).map((g) => g.id));
    expect(tonight).toHaveLength(3);
    expect(tomorrow!.filter((id) => tonight!.includes(id))).toEqual([]);
    expect(text(sayRest(sky, sky.slice(6), TODAY))).toBe("[Nine others] hang high, without a date.");
  });
});

describe("the ending", () => {
  const before: Sky = [star("A"), star("B", lit), star("C")];
  const change = (id: string, patch: Partial<Goal>) => before.map((g) => (g.id === id ? { ...g, ...patch } : g));
  it.each<[string, Sky, string]>([
    ["nothing changed", before.map((g) => ({ ...g, x: 9 })), "One star shines, just as you left it."],
    ["lit", change("A", lit), "“A” is lit, and in the valley stands a house."],
    ["added", [...before, star("D"), star("E")], "“D” and “E” are new in the sky."],
    ["given up", change("A", failed), "“A” has failed, and keeps its place."],
    ["put out", change("B", { done: false }), "“B” is to do again."],
    ["deleted", before.slice(1), "“A” has left the sky."],
    [
      "a main star and what went with it",
      [{ ...before[0]!, ...lit }, before[1]!, before[2]!, under("A", "K1", lit), under("A", "K2", lit)],
      "“A” is lit, and in the valley stands a house. [Two others] shine with it.",
    ],
    ["only renamed", change("A", { title: "Z" }), "That is all for tonight. One star shines."],
    [
      "the last one",
      before.slice(1).map((g) => ({ ...g, ...lit })),
      "That was the last one. “A” has left the sky. Every star is lit",
    ],
  ])("%s", (_, after, said) => {
    const end = text(sayEnd(before, after, NONE, () => "a house"));
    expect(end).toContain(said);
    if (after !== before && !said.includes("just as")) expect(end).not.toContain("just as you left");
  });
});

it("says of a single star that you left it so", () => {
  expect(text(sayEnd([star("A")], [star("A")], NONE, () => ""))).toBe(
    "That is all for tonight. Your star is just as you left it.",
  );
});

it("does not say of a sky seen for the first time that you left it so", () => {
  const end = (sky: Sky) => text(sayEnd(sky, sky, NONE, () => "", false));
  expect(end([star("A"), star("B", lit)])).toBe("That is all for tonight. One star shines.");
  expect(end([star("A")])).toBe("That is all for tonight.");
});

describe("a sky in trouble", () => {
  it.each<[string, Parameters<typeof sayTrouble>[0], RegExp]>([
    ["nothing", { storage: "ok" }, /^$/],
    ["not kept", { storage: "unsaved" }, /will be lost when you close this page/],
    ["out of reach", { storage: "offline" }, /^The server is out of reach: .* Trying again…$/],
    [
      "out of reach, with a change",
      { storage: "offline", notice: "failed" },
      /What you just changed was not saved\. Trying again…$/,
    ],
    ["changed elsewhere", { storage: "ok", notice: "outdated" }, /changed on another device/],
    ["refused by the server", { storage: "ok", notice: "failed" }, /The server could not save/],
  ])("%s", (_, state, said) => {
    expect(sayTrouble(state)).toMatch(said);
  });

  it("refuses a change with its reason", () => {
    expect(text(sayRefusal("SKY_OFFLINE", [star("A")], TODAY, star("A")))).toBe(
      "The server is out of reach, so nothing has changed.",
    );
  });

  it("says why there is none to show", () => {
    expect(sayUnread(true, false)).toContain("the server does not answer");
    expect(sayUnread(false, true)).toContain("Check the address of the file");
    expect(sayUnread(false, false)).toContain("Your sky is still there");
  });
});

it("does not count the days since a date under a star", () => {
  expect(statusLine(star("A", { due: "2027-04-01" }), TODAY).replaceAll("\u00a0", " ")).toBe("Was for 1 April");
});

describe("the page of a star", () => {
  const goal = star("Main");
  const found = () => "an oak";
  it.each<[string, Partial<Goal>, string]>([
    ["dark, its day passed", { due: "2027-05-10" }, "“Main” was for [10 May]. Is it done? (Light it), or (mark it as failed)."],
    [
      "dark, tomorrow",
      { due: "2027-05-16" },
      "“Main” is for [16 May], tomorrow. Done already? (Light it), or (mark it as failed).",
    ],
    ["dark, no date", {}, "“Main” has [no date], so it never sets. Is it done? (Light it), or (mark it as failed)."],
    [
      "planned",
      { checkOn: "2027-06-20" },
      "“Main” will light itself on [20 June]. Done already? (Light it), or (mark it as failed).",
    ],
    ["lit", { ...lit, doneOn: "2027-03-14" }, "“Main” is lit, since [14 March]. On the ground it shows an oak. (Put it out)."],
    ["failed, undated", failed, "“Main” has failed. [Say which day]. It keeps its place. (Try it again)."],
  ])("%s", (_, patch, said) => {
    const it = { ...goal, ...patch };
    expect(text(sayStar([it], it, TODAY, found))).toBe(said);
  });

  it("says what a star is linked to, and only what there is", () => {
    const travel = [{ id: "t", name: "Travel" }];
    const sky = [goal, under("Main", "A", { galaxyIds: ["t"] }), star("Lone"), star("Gone", failed), under("Main", "B", lit)];
    const [main, a, lone, gone, b] = sky as [Goal, Goal, Goal, Goal, Goal];
    const say = (it: Goal) => text(sayLinks(sky, it, travel, TODAY));
    expect(say(a)).toBe("It [serves] “Main” and belongs to [Travel]. [Add a star that helps it].");
    expect(say(b)).toBe("It [serves] “Main”.");
    expect(say(main)).toBe("[Two stars] help it. “B” is lit. “A” is still dark: (Light it).");
    expect(say(lone)).toBe(
      "It stands alone. You can [link it to another star], [add one that helps it], or [put it in a galaxy].",
    );
    expect(say(gone)).toBe("It stands alone. You can [link it to another star], or [put it in a galaxy].");
    expect(text(sayLinks([lone], lone, [], TODAY))).toBe(
      "It stands alone. You can [add a star that helps it], or [put it in a galaxy].",
    );
    expect(text(sayCould(sky, b))).toBe("You can [put it in a galaxy].");
    expect(text(sayCould(sky, a))).toBe("");
  });

  it.each<[string, Partial<Goal>[], string]>([
    ["one, dark", [{}], "“K1” [helps it], and is still dark: (Light it)."],
    [
      "three, one of each",
      [lit, failed, {}],
      "[Three stars] help it. “K1” is lit. “K2” has failed. “K3” is still dark: (Light it).",
    ],
    ["all lit", [lit, lit], "[Two stars] help it, all lit: “K1” and “K2”."],
    [
      "planned, then late",
      [{ checkOn: "2027-06-20" }, { due: "2027-05-10" }],
      "[Two stars] help it. “K2” was for 10 May: (Light it). “K1” will light itself on 20 June.",
    ],
    [
      "five",
      [lit, failed, {}, {}, {}],
      "[Five stars] help it: one is lit, one has failed. “K3” is still dark: (Light it). So is “K4”: (Light it). See [all five].",
    ],
  ])("tells the state of its helpers: %s", (_, patches, said) => {
    expect(text(sayHelp([goal, ...patches.map((patch, i) => under("Main", `K${i + 1}`, patch))], goal, TODAY))).toBe(said);
  });
});

describe("an answer", () => {
  const done = <T>(result: { ok: true; value: T } | { ok: false }) => {
    if (!result.ok) throw new Error("refused");
    return result.value;
  };
  const trip = [star("Trip", { synced: true }), under("Trip", "Tickets"), under("Trip", "Bag", lit)];

  it("tells what a synced star takes along, and what goes dark with it", () => {
    const all = done(setDone(trip, "Trip", true, TODAY));
    expect(text(sayLit(trip, all, all[0]!, null, TODAY, () => "an oak"))).toBe(
      "“Trip” is lit, and so is “Tickets”. On the ground, you can now see an oak and an oak. (Undo), or say [which day].",
    );
    const after = done(setDone(all, "Bag", false, TODAY));
    expect(text(sayDark(all, after, after[2]!))).toBe("“Bag” is dark again, and so is “Trip”. (Undo).");
    const gone = done(setFailed(all, "Bag", true, TODAY));
    expect(text(sayFailed(all, gone, gone[2]!))).toContain("Say [which day]. “Trip” is dark again.");
  });

  it("asks about a parent that stays lit", () => {
    const sky = [star("P", lit), under("P", "K", lit)];
    const after = done(setDone(sky, "K", false, TODAY));
    expect(text(sayDark(sky, after, after[1]!))).toBe("“K” is dark again. (Undo). “P” stays lit. (Put it out) too?");
  });

  it("tells what is left once a star is taken out, and what comes back", () => {
    const after = done(removeGoal(trip, "Tickets", TODAY));
    expect(text(sayTaken(trip, after, trip[1]!))).toBe(
      "“Tickets” has left the sky. (Undo). “Trip” is still here. “Trip” lights up in turn.",
    );
    expect(text(sayUndone(after, trip, "Tickets"))).toBe("“Tickets” is back in the sky.");
    expect(text(sayUndone(trip, after, "Tickets"))).toBe("“Tickets” is no longer in the sky.");
    expect(text(sayUndone(trip, trip, "Bag"))).toBe("Undone: “Bag” is as it was.");
    expect(text(sayUndone(trip, trip, null))).toBe("Undone.");
  });

  it("offers a day and a helper to a new star", () => {
    expect(text(sayAdded([], [star("A")], star("A")))).toBe(
      "“A” has joined the sky. (Undo). Give it [a day], or [a star that helps it].",
    );
  });

  it("refuses with what would repair it", () => {
    const blocked = trip.map((g) => (g.id === "Tickets" ? { ...g, ...failed } : g));
    expect(text(sayRefusal("CHECK_FAILED", blocked, TODAY, blocked[0]))).toBe(
      "“Trip” cannot be lit while “Tickets” has failed. (Try it again), or (unlink it).",
    );
    const planned = trip.map((g) => (g.id === "Tickets" ? { ...g, checkOn: "2027-06-20" } : g));
    expect(text(sayRefusal("CHECK_PLANNED", planned, TODAY, planned[0]))).toBe(
      "“Trip” cannot be lit before “Tickets”, which will light itself on [20 June].",
    );
    const cycle = linkGoals(trip, "Tickets", "Trip", TODAY);
    expect(!cycle.ok && text(sayLinkRefusal(cycle.error, trip, TODAY, trip[1]!, trip[0]!))).toBe(
      "“Tickets” already helps “Trip”, so “Trip” cannot help it in return. (Unlink them) first.",
    );
  });
});

it("counts the stars written in one evening", () => {
  expect(text(sayEnd([], many(7), NONE, () => ""))).toBe("That is all for tonight. [Seven stars] are new in the sky.");
});

it("says of a later day what planned stars will have lit by then", () => {
  const sky = [star("Story", { due: "2027-09-30" }), under("Story", "Read", { checkOn: "2027-06-01", due: "2027-05-24" })];
  expect(text(sayLater(sky, "2027-10-12", TODAY))).toBe(
    "On 12 October, if nothing changes, no star touches the horizon. No other date is ahead.",
  );
});

it("does not say of a star written tonight that it was there before", () => {
  const found = [star("A", { due: "2027-02-01" })];
  expect(text(sayReturn([...found, star("New", { due: "2027-02-01" })], TODAY, LAST, NONE, found))).toContain(
    "gone by. “A” rests on the horizon, as you left it.",
  );
});

it("says what a file would replace", () => {
  const ask = "Put the sky of this file in place of yours?";
  expect(sayReplace([star("A")], [])).toBe(`${ask} It has one star. Yours has no stars, and would be gone.`);
  expect(sayReplace([], null)).toBe(`${ask} It has no stars. Yours, which cannot be read, would be gone for good.`);
  expect(sayReplace(null, [])).toBe("This file is not a sky exported from Constellation, so nothing has changed.");
});
