// What is not needed every evening, folded in a menu: the season of the valley, the colour of the interface, the sky in a file, and the way to the current interface.
import { useRef } from "react";
import type { SkyFormat, StoredSky } from "@/application/ports";
import type { SkyState } from "@/application/sky-session";
import { t } from "../language";
import { Mark, Path, Word, Wrong, type Hands } from "./sentence";
import { SEASONS, type Season } from "./season";
import { sayReplace, type Told } from "./words";

type MenuProps = {
  file: SkyFormat;
  /** Before anything: false if what is written is refused, and stays. */
  leave(): boolean;
  onPick: ((stored: StoredSky | null) => void) | false; // null: not a sky
  onExport: (() => void) | false;
  onSwitch(): void;
  onLanguage(): void;
  /** The season chosen; null: the one of the date. */
  chosen: Season | null;
  onSeason(season: Season | null): void;
  /** The season whose colours the interface takes; null: the one of the valley. */
  accent: Season | null;
  onAccent(accent: Season | null): void;
};
type ChoiceProps = { of: "season" | "accent"; chosen: Season | null; onChoose(season: Season | null): void };
const Choice = ({ of, chosen, onChoose }: ChoiceProps) => (
  <fieldset>
    <legend>{t(`tonight.${of}.name`)}</legend>
    {[null, ...SEASONS].map((season) => (
      <label key={season}>
        <input type="radio" name={`tn-${of}`} checked={chosen === season} onChange={() => onChoose(season)} />
        {t(`tonight.${of}.${season ?? "automatic"}`)}
      </label>
    ))}
  </fieldset>
);
export function Menu({ file, leave, onPick, onExport, onSwitch, onLanguage, chosen, onSeason, accent, onAccent }: MenuProps) {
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
        <button type="button" className="tn-do" onClick={() => leave() && onSwitch()}>
          {t("sky.classicView")}
        </button>
        <div className="tn-choices">
          <Choice of="season" chosen={chosen} onChoose={onSeason} />
          <Choice of="accent" chosen={accent} onChoose={onAccent} />
        </div>
      </div>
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
        {picked ? t("tonight.replace.keep") : t("tonight.visit.backToSky")}
      </Path>
      {picked && (
        <Word kind="deed" onPress={() => onReplace(picked)}>
          <Mark of="cross" />
          {t("tonight.replace.replace")}
        </Word>
      )}
    </div>
  </>
);
