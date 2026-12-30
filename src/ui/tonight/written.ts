// A star written in one line, with its day at the end: "Learn to sail by 20 August".
import type { IsoDate } from "@/domain/goal";
import { language, locale } from "../language";

const LINKS = { en: String.raw`by`, fr: String.raw`(?:pour|avant|d[’']ici)\s+(?:le|au)` };
const DAY_FIRST = /^(\d{1,2})(?:st|nd|rd|th|er)?\s+(\p{L}+)\.?(?:,?\s+(\d{4}))?$/u;
const MONTH_FIRST = /^(\p{L}+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/u;

const plain = (word: string) => word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** From 1, by its name or its first letters; 0 if it is none, or could be two. */
function monthOf(word: string) {
  const { format } = new Intl.DateTimeFormat(locale(), { month: "long", timeZone: "UTC" });
  const names = Array.from({ length: 12 }, (_, i) => plain(format(Date.UTC(2027, i))));
  const found = names.filter((name) => name === plain(word) || (word.length >= 3 && name.startsWith(plain(word))));
  return found.length === 1 ? names.indexOf(found[0]!) + 1 : 0;
}

/** Without a year, the nearest such day ahead. */
function dayOf(words: string, today: IsoDate): IsoDate | null {
  const [, day, name, year] = DAY_FIRST.exec(words) ?? [];
  const [, otherName, otherDay, otherYear] = (language() === "en" && MONTH_FIRST.exec(words)) || [];
  const month = monthOf(name ?? otherName ?? "");
  if (month === 0) return null;
  const first = Number(year ?? otherYear ?? today.slice(0, 4));
  for (let y = first; y <= (year || otherYear ? first : first + 8); y++) {
    const iso = [y, month, day ?? otherDay].map((n) => String(n).padStart(2, "0")).join("-");
    const time = Date.parse(iso);
    // 31 June does not exist, and 29 February may be years away.
    if (!Number.isNaN(time) && new Date(time).toISOString().startsWith(iso) && (year || otherYear || iso >= today)) return iso;
  }
  return null;
}

/** Only a day at the very end is one; whatever is not understood stays in the title. */
export function readLine(line: string, today: IsoDate): { title: string; due: IsoDate | null } {
  const [, title, words] = new RegExp(String.raw`^(.*\S)\s+${LINKS[language()]}\s+(\S.*)$`, "iu").exec(line.trim()) ?? [];
  const due = words ? dayOf(words, today) : null;
  return due ? { title: title!, due } : { title: line.trim(), due: null };
}
