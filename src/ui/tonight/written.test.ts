import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../language";
import { readLine } from "./written";

const TODAY = "2027-05-15";
const read = (line: string) => {
  const { title, due } = readLine(line, TODAY);
  return [title, due];
};
afterEach(() => setLanguage("en"));

describe("a star written in one line", () => {
  it.each([
    ["Learn to sail by 20 August", "2027-08-20"],
    ["Learn to sail by August 20th", "2027-08-20"],
    ["Learn to sail  by 20 aug. 2029 ", "2029-08-20"],
    ["Learn to sail by 15 May", "2027-05-15"],
    ["Learn to sail by 14 May", "2028-05-14"],
    ["Learn to sail by 29 February", "2028-02-29"],
  ])("reads the day of %s", (line, due) => expect(read(line)).toEqual(["Learn to sail", due]));

  it.each(["Travel by train", "Rest by 31 June", "Stand by", "by 20 August", "Go by 3 ju", "Call before 20 August", ""])(
    "leaves %s as it is",
    (line) => expect(read(line)).toEqual([line, null]),
  );

  it("takes the last day only", () => expect(read("Sail by 3 May by 20 August")).toEqual(["Sail by 3 May", "2027-08-20"]));

  it.each([
    ["Apprendre à naviguer pour le 20 août", "2027-08-20"],
    ["Apprendre à naviguer avant le 1er fevr. 2028", "2028-02-01"],
    ["Apprendre à naviguer d’ici au 3 juin", "2027-06-03"],
  ])("reads the day of %s in French", (line, due) => {
    setLanguage("fr");
    expect(read(line)).toEqual(["Apprendre à naviguer", due]);
  });

  it.each(["Partir pour le Japon", "Partir pour le 3 jui", "Sail by 20 August"])("leaves %s as it is in French", (line) => {
    setLanguage("fr");
    expect(read(line)).toEqual([line, null]);
  });
});
