// The same narrator in French: agreements, elisions and spaces. What it chooses to say is tested in English.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { linkGoals, removeGoal, setDone, setFailed, type Goal, type Sky } from "@/domain/goal";
import { setLanguage } from "../language";
import {
  litSince,
  sayAbsence,
  sayAdded,
  sayAgain,
  sayDark,
  sayEnd,
  sayFailed,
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
  sayUndone,
  statusLine,
  wordsOf,
  type Told,
} from "./words";

beforeAll(() => setLanguage("fr"));
afterAll(() => setLanguage("en"));

const TODAY = "2027-05-15";
const LAST = "2027-03-20";
const NONE = new Set<string>();
const star = (id: string, patch: Partial<Goal> = {}): Goal => ({
  id, title: id, due: null, done: false, parentIds: [], x: 0, y: 0, ...patch,
});
const under = (parent: string, id: string, patch: Partial<Goal> = {}) => star(id, { parentIds: [parent], ...patch });
const many = (n: number, patch: Partial<Goal> = {}) => Array.from({ length: n }, (_, i) => star(`S${i + 1}`, patch));
const lit = { done: true } as const;
const failed = { failed: true } as const;
const plain = (said: string) => said.replaceAll("\u00a0", " ");
const text = (said: Told) => plain(said.map(wordsOf).join(""));
const done = <T>(result: { ok: true; value: T } | { ok: false }) => {
  if (!result.ok) throw new Error("refused");
  return result.value;
};

it.each([
  ["2027-05-14", "Tu étais là hier."],
  ["2027-05-12", "Tu étais là il y a trois jours."],
  [LAST, "Ta dernière visite remonte au 20 mars. Huit semaines ont passé."],
  ["2027-05-01", "Ta dernière visite remonte au 1er mai. Deux semaines ont passé."],
  ["2026-05-15", "Ta dernière visite remonte au 15 mai 2026. Un an a passé."],
  ["2025-12-15", "Ta dernière visite remonte au 15 décembre 2025. 17 mois ont passé."],
  ["2025-01-15", "Ta dernière visite remonte au 15 janvier 2025. Plus de deux ans ont passé."],
])("says how long it was since %s", (last, said) => {
  expect(plain(sayAbsence(last, TODAY))).toBe(said);
});

it("never leaves a double sign alone on its line", () => {
  expect(sayReplace([], [star("A")])).toContain("tien\u00a0?");
  expect(wordsOf(star("A"))).toBe("«\u00a0A\u00a0»");
});

describe("the return", () => {
  const since = { due: "2027-05-10" };
  const before = { due: "2027-02-01" };
  it.each<[Sky, string]>([
    [[star("A", { due: "2027-10-01" })], "Aucune date n’est passée. La prochaine est celle de « A », le 1er octobre."],
    [[star("A", { due: "2027-05-24" })], "Aucune date n’est passée. « A » arrive dans neuf jours."],
    [[star("A", { due: TODAY })], "Aucune date n’est passée. « A » est pour aujourd’hui."],
    [many(3), "Aucune des étoiles à allumer n’a de date, alors aucune n’a bougé."],
    [many(2, lit), "Toutes les étoiles sont allumées."],
    [[star("A", before)], "« A » repose sur l’horizon, comme tu l’avais laissée."],
    [many(10, before), "Dix étoiles reposent sur l’horizon, comme tu les avais laissées."],
    [
      [...many(7, since), ...many(3, before)],
      "Les dates de « S1 », « S2 » et cinq autres sont passées. Trois autres étaient déjà sur l’horizon à ton départ.",
    ],
  ])("%#", (sky, said) => {
    expect(text(sayReturn(sky, TODAY, LAST, NONE))).toBe(
      `Ta dernière visite remonte au 20 mars. Huit semaines ont passé. ${said}`,
    );
  });

  it("begins with what lit up during the absence", () => {
    const sky = [star("Jardin", { ...lit, markedOn: "2027-05-08" }), under("Jardin", "Tomates", { ...lit, markedOn: "2027-05-08" })];
    const fresh = litSince(sky, TODAY, { last: LAST, isAgain: false });
    expect(text(sayReturn(sky, TODAY, LAST, fresh))).toContain("« Jardin » et « Tomates » se sont allumées pendant ton absence.");
    expect(text(sayStop(sky, sky[0]!, TODAY, fresh))).toBe(
      "« Jardin » s’est allumée le 8 mai, pendant ton absence. Toutes ses étoiles brillent.",
    );
    const more = [...sky, star("Vélo")];
    expect(text(sayEnd(more, more, fresh, () => ""))).toBe(
      "C’est tout pour ce soir. Deux étoiles brillent, deux de plus qu’à ta dernière visite.",
    );
  });
});

describe("a stop", () => {
  const main = star("Main", { due: "2027-10-15" });
  const kids = (...patches: Partial<Goal>[]) => [main, ...patches.map((patch, i) => under("Main", `K${i + 1}`, patch))];
  it.each<[Sky, string]>([
    [[main], "« Main » arrive dans environ cinq mois. Si c’est fait, allume-la."],
    [kids({}), "« Main » n’attend plus qu’une étoile pour s’allumer. « K1 », c’est fait ? Allume-la."],
    [
      kids({ due: "2027-05-10" }, {}),
      "« Main » arrive dans environ cinq mois. « K1 » était pour le 10 mai. Est-ce fait ? Allume-la, ou donne-lui un autre jour.",
    ],
    [
      kids(failed, {}),
      "« Main » arrive dans environ cinq mois. Des deux étoiles autour d’elle, une a échoué et une est encore éteinte. « K2 », c’est fait ? Allume-la.",
    ],
    [
      kids(lit, failed, { checkOn: "2027-06-01" }),
      "« Main » arrive dans environ cinq mois. Une des trois étoiles autour d’elle brille, et une a échoué. « K3 » s’allumera toute seule le 1er juin.",
    ],
    [
      kids(lit, lit),
      "« Main » arrive dans environ cinq mois. Les deux étoiles autour d’elle brillent. Si c’est fait, allume-la.",
    ],
    [
      [star("Main", { due: "2027-05-01" }), under("Main", "K1", { due: "2027-04-01" }), under("Main", "K2", lit)],
      "« Main » repose sur l’horizon, et n’attend plus qu’une étoile pour s’allumer. « K1 » était pour le 1er avril. Est-ce fait ? Allume-la, ou donne-lui un autre jour.",
    ],
    [
      [star("Main"), under("Main", "K1", lit), under("Main", "K2", lit), under("Main", "K3"), under("Main", "K4", failed)],
      "Deux des quatre étoiles autour de « Main » brillent, et une a échoué. « K3 », c’est fait ? Allume-la.",
    ],
    [[star("Main")], "« Main » est suspendue toute seule là-haut, sans date. Si c’est fait, allume-la."],
  ])("%#", (sky, said) => {
    expect(text(sayStop(sky, sky[0]!, TODAY, NONE))).toBe(said);
  });

  it("gathers the others", () => {
    const sky = [star("A", { due: "2027-10-15" }), ...many(3), star("B", failed)];
    expect(text(sayRest(sky, sky, TODAY))).toBe(
      "« A » arrive dans environ cinq mois. « B » a échoué, et garde sa place. Trois autres sont suspendues là-haut, sans date.",
    );
  });
});

describe("the page of a star", () => {
  const found = () => "un vieux chêne";
  it.each<[Partial<Goal>, string]>([
    [{ due: "2027-05-10" }, "« Main » était pour le 10 mai. Est-ce fait ? Allume-la, ou marque-la comme échouée."],
    [{ due: "2027-05-16" }, "« Main » est pour le 16 mai, demain. Déjà fait ? Allume-la, ou marque-la comme échouée."],
    [{}, "« Main » n’a pas de date, alors elle ne se couche jamais. Est-ce fait ? Allume-la, ou marque-la comme échouée."],
    [
      { ...lit, doneOn: "2027-03-14" },
      "« Main » est allumée, depuis le 14 mars. Au sol, elle montre un vieux chêne. Éteins-la.",
    ],
    [failed, "« Main » a échoué. Dis quel jour. Elle garde sa place. Retente-la."],
  ])("%#", (patch, said) => {
    const goal = star("Main", patch);
    expect(text(sayStar([goal], goal, TODAY, found))).toBe(said);
  });

  it("says what a star is linked to", () => {
    const travel = [{ id: "t", name: "Voyages" }];
    const sky = [star("Main"), under("Main", "A", { galaxyIds: ["t"] }), star("Seule"), under("Main", "B", lit)];
    const say = (i: number) => text(sayLinks(sky, sky[i]!, travel, TODAY));
    expect(say(0)).toBe("Deux étoiles l’aident. « B » est allumée. « A » est encore éteinte : allume-la.");
    expect(say(1)).toBe("Elle sert « Main » et appartient à Voyages. Ajoute une étoile qui l’aide.");
    expect(say(2)).toBe(
      "Elle est seule. Tu peux la relier à une autre étoile, en ajouter une qui l’aide, ou la mettre dans une galaxie.",
    );
    const five = [star("Main"), ...[lit, failed, {}, {}, {}].map((patch, i) => under("Main", `K${i + 1}`, patch))];
    expect(text(sayHelp(five, five[0]!, TODAY))).toBe(
      "Cinq étoiles l’aident : une est allumée, une a échoué. « K3 » est encore éteinte : allume-la. « K4 » aussi : allume-la. Vois les cinq.",
    );
  });

  it("writes the state under a star", () => {
    expect(plain(statusLine(star("A", { due: "2027-04-01" }), TODAY))).toBe("Était pour le 1er avril");
    expect(plain(statusLine(star("A", { due: "2027-05-18" }), TODAY))).toBe("Dans 3 jours");
  });
});

describe("an answer", () => {
  const trip = [star("Trip", { synced: true }), under("Trip", "Billets"), under("Trip", "Sac", lit)];
  it("tells what followed", () => {
    const all = done(setDone(trip, "Trip", true, TODAY));
    expect(text(sayLit(trip, all, all[0]!, null, TODAY, () => "un ponton"))).toBe(
      "« Trip » est allumée, et « Billets » aussi. Au sol, tu vois maintenant un ponton et un ponton. Annuler, ou dis quel jour.",
    );
    const climbed = done(setDone(trip, "Billets", true, TODAY));
    expect(text(sayLit(trip, climbed, climbed[1]!, null, TODAY, () => "un ponton"))).toContain(
      "La lumière monte jusqu’à « Trip », qui s’allume aussi.",
    );
    const after = done(setDone(all, "Sac", false, TODAY));
    expect(text(sayDark(all, after, after[2]!))).toBe("« Sac » est de nouveau éteinte, et « Trip » aussi. Annuler.");
    const gone = done(setFailed(all, "Sac", true, TODAY));
    expect(text(sayFailed(all, gone, gone[2]!))).toBe(
      "« Sac » a échoué. Elle garde sa place et ses liens. Annuler. Dis quel jour. « Trip » est de nouveau éteinte.",
    );
    expect(text(sayAgain(gone, trip, trip[1]!))).toContain("« Billets » est de nouveau à allumer.");
    const taken = done(removeGoal(trip, "Billets", TODAY));
    expect(text(sayTaken(trip, taken, trip[1]!))).toBe(
      "« Billets » a quitté le ciel. Annuler. « Trip » est encore là. « Trip » s’allume à son tour.",
    );
    expect(text(sayUndone(taken, trip, "Billets"))).toBe("« Billets » est de retour dans le ciel.");
    expect(text(sayUndone(trip, trip, "Sac"))).toBe("Annulé : « Sac » est comme avant.");
    expect(text(sayAdded([], [star("A")], star("A")))).toBe(
      "« A » a rejoint le ciel. Annuler. Donne-lui un jour, ou une étoile qui l’aide.",
    );
  });

  it("refuses with what would repair it", () => {
    const blocked = trip.map((g) => (g.id === "Billets" ? { ...g, ...failed } : g));
    expect(text(sayRefusal("CHECK_FAILED", blocked, TODAY, blocked[0]))).toBe(
      "« Trip » ne peut pas s’allumer tant que « Billets » est marquée comme échouée. Retente-la, ou détache-la.",
    );
    const cycle = linkGoals(trip, "Billets", "Trip", TODAY);
    expect(!cycle.ok && text(sayLinkRefusal(cycle.error, trip, TODAY, trip[1]!, trip[0]!))).toBe(
      "« Billets » aide déjà « Trip », alors « Trip » ne peut pas l’aider en retour. Détache-les d’abord.",
    );
  });
});

it("ends the evening", () => {
  const before: Sky = [star("A"), star("B", lit), star("C")];
  const end = (after: Sky, isBack = true) => text(sayEnd(before, after, NONE, () => "un moulin", isBack));
  expect(end(before)).toBe("C’est tout pour ce soir. Une étoile brille, comme tu l’avais laissée.");
  expect(end(before.map((g) => (g.id === "A" ? { ...g, ...lit } : g)))).toBe(
    "C’est tout pour ce soir, et c’était une belle soirée. « A » est allumée, et dans la vallée se dresse un moulin.",
  );
  expect(end([...before, star("D"), star("E")])).toContain("« D » et « E » sont nouvelles dans le ciel.");
  expect(text(sayEnd(many(2), many(2), NONE, () => ""))).toBe(
    "C’est tout pour ce soir. Tes étoiles sont comme tu les avais laissées.",
  );
});

it("tells a later day, and what a file would replace", () => {
  expect(text(sayLater([star("A", { due: "2027-06-01" })], "2027-06-01", TODAY))).toBe(
    "Le 1er juin, si rien ne change, aucune étoile ne touche l’horizon. La prochaine est « A », ce jour-là.",
  );
  expect(plain(sayReplace([star("A")], []))).toBe(
    "Mettre le ciel de ce fichier à la place du tien ? Il a une étoile. Le tien n’a aucune étoile, et disparaîtrait.",
  );
});
