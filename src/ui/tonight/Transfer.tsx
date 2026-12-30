// What is not needed every evening, folded in a menu: the sky in a file, and the way to the current interface.
import { useRef } from "react";
import type { SkyFormat, StoredSky } from "@/application/ports";
import type { SkyState } from "@/application/sky-session";
import { Mark, Path, Word, Wrong, type Hands } from "./sentence";
import { sayReplace, type Told } from "./words";

type MenuProps = {
  file: SkyFormat;
  /** Before anything: false if what is written is refused, and stays. */
  leave(): boolean;
  onPick: ((stored: StoredSky | null) => void) | false; // null: not a sky
  onExport: (() => void) | false;
  onSwitch(): void;
};
export function Menu({ file, leave, onPick, onExport, onSwitch }: MenuProps) {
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
      <div id="tn-menu" className="tn-menu" popover="auto" onClick={(event) => event.currentTarget.hidePopover()}>
        {onPick && (
          <>
            <button type="button" className="tn-do" onClick={() => leave() && picker.current!.click()}>
              Import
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
            Export
          </button>
        )}
        <button type="button" className="tn-do" onClick={() => leave() && onSwitch()}>
          Classic view
        </button>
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
        {picked ? "Keep it as it is" : "Back to the sky"}
      </Path>
      {picked && (
        <Word kind="deed" onPress={() => onReplace(picked)}>
          <Mark of="cross" />
          Replace it
        </Word>
      )}
    </div>
  </>
);
