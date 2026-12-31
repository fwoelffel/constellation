// What is not needed every evening, folded in a menu: the season and the light of the valley, the colour of the interface, the language, the sky in a file, and what this app is.
import { useRef, useState } from "react";
import type { SkyFormat, StoredSky } from "@/application/ports";
import type { SkyState } from "@/application/sky-session";
import { t } from "./language";
import { Mark, Path, Word, Wrong, type Hands } from "./sentence";
import { LIGHTS, type Light } from "./palette";
import { SEASONS, type Season } from "./season";
import { VIGNETTES } from "./Vignette";
import { longDate } from "./wording";
import { sayReplace, type Told } from "./words";

type MenuProps = {
  file: SkyFormat;
  /** Before anything: false if what is written is refused, and stays. */
  leave(): boolean;
  onPick: ((stored: StoredSky | null) => void) | false; // null: not a sky
  onExport: (() => void) | false;
  onLanguage(): void;
  /** The season chosen; null: the one of the date. */
  chosen: Season | null;
  onSeason(season: Season | null): void;
  /** The season whose colours the interface takes; null: the one of the valley. */
  accent: Season | null;
  onAccent(accent: Season | null): void;
  /** The ambience chosen; null: the one of the system. */
  ambience: Light | null;
  onAmbience(ambience: Light | null): void;
};
type ChoiceProps<T> = { of: "ambience" | "season" | "accent"; all: readonly T[]; chosen: T | null; onChoose(one: T | null): void };
const nameOf = (of: ChoiceProps<unknown>["of"], one: Light | Season | null) => t(`${of}.${one ?? "automatic"}` as "season.automatic");
const Choice = <T extends Light | Season>({ of, all, chosen, onChoose }: ChoiceProps<T>) => (
  <fieldset>
    <legend>{t(`${of}.name`)}</legend>
    {[null, ...all].map((one) => (
      <label key={one}>
        <input type="radio" name={`tn-${of}`} checked={chosen === one} onChange={() => onChoose(one)} />
        {nameOf(of, one)}
      </label>
    ))}
  </fieldset>
);
/** The same in pictures, on one line: the name of the one that is chosen, or pointed at, is written above. */
function Pictures({ of, all, chosen, onChoose }: ChoiceProps<Season> & { of: "season" | "accent" }) {
  const [pointed, setPointed] = useState<Season | null>();
  return (
    <fieldset className="tn-pictures">
      <legend>
        {t(`${of}.name`)}
        <span aria-hidden="true">{t("common.chosen", { one: nameOf(of, pointed === undefined ? chosen : pointed) })}</span>
      </legend>
      {[null, ...all].map((one) => (
        <label key={one} onPointerEnter={() => setPointed(one)} onPointerLeave={() => setPointed(undefined)}>
          <input
            type="radio"
            name={`tn-${of}`}
            aria-label={nameOf(of, one)}
            checked={chosen === one}
            onChange={() => {
              onChoose(one);
              setPointed(undefined); // the keys can choose another one than the mouse is on
            }}
          />
          {VIGNETTES[of][one ?? "automatic"]}
        </label>
      ))}
    </fieldset>
  );
}
/** Which build this is, and where it comes from. */
const About = () => {
  const { BUILD_NUMBER: number, BUILD_DAY: day } = import.meta.env;
  const date = longDate(day);
  return (
    <dialog id="tn-about" className="tn-about" popover="auto" aria-labelledby="tn-about-title">
      <h2 id="tn-about-title">Constellation</h2>
      <p>{number ? t("about.build", { number, date }) : t("about.local", { date })}</p>
      <a className="tn-do" href="https://github.com/fwoelffel/constellation" target="_blank" rel="noreferrer">
        {t("about.source")}
      </a>
      <button type="button" className="tn-do" popoverTarget="tn-about" popoverTargetAction="hide">
        {t("common.close")}
      </button>
    </dialog>
  );
};
export function Menu({ file, leave, onPick, onExport, onLanguage, chosen, onSeason, accent, onAccent, ambience, onAmbience }: MenuProps) {
  const picker = useRef<HTMLInputElement>(null);
  const read = async (input: HTMLInputElement) => {
    const picked = input.files![0];
    if (!picked || !onPick) return;
    const stored = file.parse(await picked.text().catch(() => ""));
    input.value = ""; // or the same file could not be picked again
    onPick(stored);
  };
  return (
    <>
      <button type="button" className="tn-do" id="tn-open-import" popoverTarget="tn-menu">
        Menu
      </button>
      <div
        id="tn-menu"
        className="tn-menu"
        popover="auto"
        // It stays open to try one season after the other.
        onClick={(event) => (event.target as Element).closest("button") && event.currentTarget.hidePopover()}
      >
        {onPick && (
          <>
            <button type="button" className="tn-do" onClick={() => leave() && picker.current!.click()}>
              {t("common.import")}
            </button>
            <input
              ref={picker}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => void read(event.currentTarget)}
            />
          </>
        )}
        {onExport && (
          <button type="button" className="tn-do" onClick={() => leave() && onExport()}>
            {t("common.export")}
          </button>
        )}
        <button type="button" className="tn-do" lang={t("language.other")} onClick={() => leave() && onLanguage()}>
          {t("language.otherName")}
        </button>
        <div className="tn-choices">
          <Choice of="ambience" all={LIGHTS} chosen={ambience} onChoose={onAmbience} />
          <Pictures of="season" all={SEASONS} chosen={chosen} onChoose={onSeason} />
          <Pictures of="accent" all={SEASONS} chosen={accent} onChoose={onAccent} />
        </div>
        <button type="button" className="tn-do" popoverTarget="tn-about">
          {t("about.name")}
        </button>
      </div>
      <About />
    </>
  );
}

type ReplaceProps = {
  picked: StoredSky | null;
  state: SkyState;
  hands: Hands;
  wrong: Told | null;
  onReplace(stored: StoredSky): void;
  onClose(): void;
};
/** A sky only leaves for another one if it is asked twice. */
export const Replace = ({ picked, state, hands, wrong, onReplace, onClose }: ReplaceProps) => (
  <>
    <p className="tn-say" data-speech tabIndex={-1}>
      {sayReplace(picked?.sky ?? null, state.storage === "unreadable" ? null : state.sky)}
    </p>
    <Wrong said={wrong} hands={hands} />
    <div className="tn-acts">
      <Path to="back" onPress={onClose}>
        {picked ? t("replace.keep") : t("visit.backToSky")}
      </Path>
      {picked && (
        <Word kind="deed" onPress={() => onReplace(picked)}>
          <Mark of="cross" />
          {t("replace.replace")}
        </Word>
      )}
    </div>
  </>
);
