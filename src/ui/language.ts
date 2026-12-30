import i18next from "i18next";
import type { Language } from "@/application/ports";
import en from "./locales/en.json";
import fr from "./locales/fr.json";

// The keys of t() are checked against the English file; a test checks that the French one has the same.
declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}

/** French puts a space that does not break before its double signs. The file holds plain ones, easier to write. */
const unbroken = (words: typeof fr): typeof fr => JSON.parse(JSON.stringify(words).replace(/ (?=[?!:;»])|(?<=«) /g, "\u00a0"));

void i18next.init({
  lng: "en",
  initAsync: false,
  resources: { en: { translation: en }, fr: { translation: unbroken(fr) } },
  interpolation: { escapeValue: false }, // React does it
});

export const { t } = i18next;
export const language = () => i18next.language as Language;
export const setLanguage = (next: Language) => void i18next.changeLanguage(next);

export const quote = (title: string) => `${t("quotes.open")}${title}${t("quotes.close")}`;
/** For Intl. */
export const locale = () => (language() === "fr" ? "fr-FR" : "en-GB");
/** `written` begins with its day: French says "1er", which Intl leaves out. */
export const firstOfMonth = (written: string) => (language() === "fr" ? written.replace(/^1(?=\s)/, "1er") : written);
