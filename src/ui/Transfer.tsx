// What is not needed every evening, folded in a menu: whether the goals can be read, day or night, how much of the valley is there, the season of the valley, the colour of the interface, the language, the sky in a file, and what this app is.
import { useRef, useState, type ReactNode } from "react";
import type { SkyFormat, StoredSky } from "@/application/ports";
import type { SkyState } from "@/application/sky-session";
import type { Dressing } from "./dressing";
import { t } from "./language";
import { Mark, Path, Word, Wrong, type Hands } from "./sentence";
import { LIGHTS, REVEALS, SEASONS, SECRETS, type Light, type Reveal, type Season, type Secret } from "./season";
import { STYLE_NAMES, type StyleName } from "./styles";
import { VIGNETTES } from "./Vignette";
import { longDate } from "./wording";
import { sayReplace, type Told } from "./words";

type MenuProps = {
  dressing: Dressing;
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
  /** What the valley shows without waiting for its stars; null: nothing. */
  reveal: Reveal | null;
  onReveal(reveal: Reveal | null): void;
  /** Whether the goals are hidden; null: they are shown. */
  secret: Secret | null;
  onSecret(secret: Secret | null): void;
};
/** `T` has null in it when one of the pictures is for nothing chosen. */
type ChoiceProps<T> = { of: keyof typeof VIGNETTES; all: readonly T[]; chosen: T; onChoose(one: T): void };
/** Pictures on one line: the name of the one that is chosen, or pointed at, is written above. */
function Choice<T extends Light | Reveal | Season | Secret | StyleName | null>({ of, all, chosen, onChoose }: ChoiceProps<T>) {
  const [pointed, setPointed] = useState<T>();
  const nameOf = (one: T) => t(`${of}.${one ?? "automatic"}` as "season.automatic");
  const pictures: Partial<Record<string, ReactNode>> = VIGNETTES[of];
  return (
    <fieldset>
      <legend>
        {t(`${of}.name`)}
        <span aria-hidden="true">{t("common.chosen", { one: nameOf(pointed === undefined ? chosen : pointed) })}</span>
      </legend>
      {all.map((one) => (
        <label key={one} onPointerEnter={() => setPointed(one)} onPointerLeave={() => setPointed(undefined)}>
          <input
            type="radio"
            name={`tn-${of}`}
            aria-label={nameOf(one)}
            checked={chosen === one}
            onChange={() => {
              onChoose(one);
              setPointed(undefined); // the keys can choose another one than the mouse is on
            }}
          />
          {pictures[one ?? "automatic"]}
        </label>
      ))}
    </fieldset>
  );
}
/** Which build this is, and where it comes from. */
const About = () => {
  const { BUILD_NAME: name, BUILD_DAY: day } = import.meta.env;
  const date = longDate(day);
  return (
    <dialog id="tn-about" className="tn-about" popover="auto" aria-labelledby="tn-about-title">
      <h2 id="tn-about-title">Constellation</h2>
      <p>{name ? t("about.build", { name, date }) : t("about.unnamed", { date })}</p>
      <a className="tn-do" href="https://github.com/fwoelffel/constellation" target="_blank" rel="noreferrer">
        {t("about.source")}
      </a>
      <button type="button" className="tn-do" popoverTarget="tn-about" popoverTargetAction="hide">
        {t("common.close")}
      </button>
    </dialog>
  );
};
export function Menu({ dressing, file, leave, onPick, onExport, onLanguage, chosen, onSeason, accent, onAccent, ambience, onAmbience, reveal, onReveal, secret, onSecret }: MenuProps) {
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
        onToggle={(event) => event.newState === "open" && dressing.prepare()}
        // It stays open to try one season after the other.
        onClick={(event) => (event.target as Element).closest("button") && event.currentTarget.hidePopover()}
      >
        {/* With hidden goals, they stay in their place: the pictures would move under the mouse. */}
        {onPick && (
          <>
            <button type="button" className="tn-do" disabled={secret !== null} onClick={() => leave() && picker.current!.click()}>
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
          <button type="button" className="tn-do" disabled={secret !== null} onClick={() => leave() && onExport()}>
            {t("common.export")}
          </button>
        )}
        <button type="button" className="tn-do" lang={t("language.other")} onClick={() => leave() && onLanguage()}>
          {t("language.otherName")}
        </button>
        <div className="tn-choices">
          {/* With one style only, there is nothing to choose. */}
          {STYLE_NAMES.length > 1 && (
            <>
              <Choice of="style" all={STYLE_NAMES} chosen={dressing.chosen} onChoose={dressing.choose} />
              {dressing.hasFailed && <p className="tn-wrong" role="alert">{t("style.failed")}</p>}
            </>
          )}
          <Choice of="goals" all={[null, ...SECRETS]} chosen={secret} onChoose={onSecret} />
          <Choice of="ambience" all={[null, ...LIGHTS]} chosen={ambience} onChoose={onAmbience} />
          <Choice of="valley" all={[null, ...REVEALS]} chosen={reveal} onChoose={onReveal} />
          <Choice of="season" all={[null, ...SEASONS]} chosen={chosen} onChoose={onSeason} />
          <Choice of="accent" all={[null, ...SEASONS]} chosen={accent} onChoose={onAccent} />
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
