// The sentences on screen: the words that can be pressed, written or chosen, and their marks.
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import type { GoalId } from "@/domain/goal";
import { quote, t } from "./language";
import { Fallen } from "./Light";
import { listOf, type Blank, type Deed, type Edit, type Fold, type Told } from "./words";

const GLYPHS = {
  ember: (
    <>
      <circle r="10" fill="url(#tn-aura)" />
      <circle r="3.8" fill="currentColor" />
    </>
  ),
  star: <path d="M0-9.500Q.8-.8 7.800 0Q.8 .8 0 9.500Q-.8 .8-7.800 0Q-.8-.8 0-9.500z" fill="currentColor" />,
  fallen: <Fallen r={6} seed={1} />,
  cross: <path d="M-5-5L5 5M5-5L-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  back: (
    <path
      d="M-3-7L-7-3L-3 1M-7-3H2.500a4.500 4.500 0 0 1 0 9H-2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.700"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
};
type Glyph = keyof typeof GLYPHS;
export const Mark = ({ of }: { of: Glyph }) => (
  <svg className="tn-mark" viewBox="-10 -10 20 20" aria-hidden="true">
    {GLYPHS[of]}
  </svg>
);
const MARKS: Record<Deed["do"], Glyph> = {
  light: "ember",
  dark: "star",
  fail: "fallen",
  again: "back",
  out: "cross",
  unlink: "cross",
};

export const Arrow = ({ to = "on" }: { to?: "on" | "back" | "down" }) => (
  <svg className="tn-arrow" viewBox="0 0 34 14" aria-hidden="true" data-to={to}>
    <path
      d="M1 7.500Q16 5.500 32 7M26 1.500Q28.500 5.500 32 7Q28.500 8.500 26.500 12.500"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.500"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
/** Only moves: on its own line, with an arrow. */
export const Path = ({
  children,
  onPress,
  to = "on",
  isMain,
}: {
  children: ReactNode;
  onPress(): void;
  to?: "on" | "back" | "down";
  isMain?: boolean;
}) => (
  <button type="button" className={isMain ? "tn-turn" : "tn-path"} onClick={onPress}>
    {to === "back" && <Arrow to="back" />}
    <span>{children}</span>
    {to !== "back" && <Arrow to={to} />}
  </button>
);

type WordProps = {
  kind: "star" | "more" | "value" | "deed";
  children: ReactNode;
  onPress(): void;
  about?: string | undefined;
  id?: string;
  isHeld?: boolean;
};
/** Words of a sentence that can be pressed. Told apart by their shape: a star in its quotes, a value on dots, a deed after its mark. A real button would not break across lines. */
export function Word({ kind, children, onPress, about, id, isHeld }: WordProps) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onPress();
  };
  return (
    <span
      role={kind === "star" ? "link" : "button"}
      tabIndex={0}
      className={kind === "star" || kind === "more" ? "tn-word" : `tn-word tn-${kind}`}
      aria-description={about}
      data-word={id}
      data-held={isHeld || undefined}
      onClick={onPress}
      onKeyDown={onKeyDown}
    >
      {children}
    </span>
  );
}

/** What the words of a sentence do, wherever it is told. */
export type Hands = Readonly<{
  onOpen(id: GoalId): void;
  onDeed(deed: Deed): void;
  onSet(blank: Blank): void;
  onUndo(): void;
  onMore(at: GoalId): void;
}>;

/** Stars told by their number, then by their names once they are asked for: the sentence stays, and only gets longer. */
function Unfold({ fold: { fold, goals, isLast }, onOpen }: { fold: Fold; onOpen: Hands["onOpen"] }) {
  const [isOpen, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (isOpen) box.current!.querySelector<HTMLElement>("[data-word]")!.focus();
  }, [isOpen]);
  if (!isOpen)
    return (
      <>
        {isLast && ` ${t("common.and")} `}
        <Word kind="more" onPress={() => setOpen(true)}>
          {fold}
        </Word>
      </>
    );
  return (
    <span ref={box} className="tn-unfolded">
      {isLast && ", "}
      {listOf(goals).map((part) =>
        typeof part === "string"
          ? part
          : "id" in part && (
              <Word key={part.id} kind="star" id={part.id} onPress={() => onOpen(part.id)}>
                {quote(part.title)}
              </Word>
            ),
      )}
    </span>
  );
}

// Read aloud on its own, the word would not say what it changes.
const sayChange = (set: Edit) =>
  set === "serves" || set === "helpers" || set === "galaxies" ? t(`change.${set}`) : undefined;
type SayProps = { said: Told; hands: Hands; self?: GoalId; held?: Edit | null; title?: ReactNode };
/** `self`: the star whose page it is; its title is then a value, or `title` while it is being written. */
export const Say = ({ said, hands, self, held, title }: SayProps) =>
  said.map((part, i) => {
    if (typeof part === "string") return <span key={i}>{part}</span>;
    if ("more" in part)
      return (
        <Word key={i} kind="more" id={`more-${part.at}`} onPress={() => hands.onMore(part.at)}>
          {part.more}
        </Word>
      );
    if ("fold" in part) return <Unfold key={part.goals.map(({ id }) => id).join()} fold={part} onOpen={hands.onOpen} />;
    if ("undo" in part)
      return (
        <Word key={i} kind="deed" onPress={hands.onUndo}>
          <Mark of="back" />
          {part.words}
        </Word>
      );
    if ("set" in part)
      return (
        <Word
          key={i}
          kind="value"
          id={part.set}
          about={sayChange(part.set)}
          isHeld={held === part.set}
          onPress={() => hands.onSet(part)}
        >
          {part.words}
        </Word>
      );
    if ("do" in part)
      return (
        <Word key={i} kind="deed" about={part.goal.title} onPress={() => hands.onDeed(part)}>
          <Mark of={MARKS[part.do]} />
          {part.words}
        </Word>
      );
    if (part.id === self)
      return (
        <span key={i}>
          {t("quotes.open")}
          {title ?? (
            <Word kind="value" id="title" onPress={() => hands.onSet({ set: "title", goal: part, words: part.title })}>
              {part.title}
            </Word>
          )}
          {t("quotes.close")}
        </span>
      );
    return (
      <Word key={i} kind="star" id={part.id} onPress={() => hands.onOpen(part.id)}>
        {quote(part.title)}
      </Word>
    );
  });

type WrongProps = { said: Told | null; hands: Hands; onDrop?: (() => void) | false | undefined; drop?: string };
/** Under the whole sentence, never inside it. `onDrop` gives up what was refused, as Escape does: a phone has no such key. */
export const Wrong = ({ said, hands, onDrop, drop = t("page.leaveIt") }: WrongProps) =>
  said && (
    <p className="tn-wrong" id="tn-wrong" role="alert">
      <Say said={said} hands={hands} />
      {onDrop && (
        <>
          {" "}
          <Word kind="deed" onPress={onDrop}>
            <Mark of="back" />
            {drop}
          </Word>
          .
        </>
      )}
    </p>
  );

type InkProps = { value?: string; name: string; hint?: string; isWrong: boolean; onChange(value: string): void; onKeep(): void };
/** Words written straight into the sentence: same letters, same line, and they wrap with it. */
export function Ink({ value = "", name, hint, isWrong, onChange, onKeep }: InkProps) {
  const field = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const span = field.current!;
    span.textContent = value;
    span.focus({ preventScroll: true });
    if (value) getSelection()?.selectAllChildren(span);
    // Written once: React does not touch what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span
      ref={field}
      className="tn-ink"
      role="textbox"
      tabIndex={0}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      aria-label={name}
      aria-invalid={isWrong}
      aria-describedby={isWrong ? "tn-wrong" : undefined}
      data-hint={hint}
      onInput={(e) => {
        const span = e.currentTarget;
        if (span.textContent === "\n") span.textContent = "";
        onChange(span.textContent.replace(/\s+/g, " "));
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          onKeep();
        }
      }}
    />
  );
}

type PickProps = {
  value?: string;
  words: string;
  options: readonly (readonly [value: string, words: string])[];
  onPick(value: string): void;
};
/** A choice that reads as words: the list of the browser lies over them, unseen. Without a value, `words` only invite to choose. */
export function Pick({ value = "", words, options, onPick }: PickProps) {
  return (
    <span className="tn-pick">
      <span aria-hidden="true">{words}</span>
      <svg viewBox="0 0 12 8" aria-hidden="true">
        <path
          d="M1.500 1.500L6 6.500 10.500 1.500"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.600"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <select aria-label={words} value={value} onChange={(e) => onPick(e.target.value)}>
        {!options.some(([id]) => id === value) && (
          <option value={value} disabled>
            {words}
          </option>
        )}
        {options.map(([id, title]) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </select>
    </span>
  );
}

/** A finger is wider than a line of text: a press beside words goes to the nearest ones, so that each reach 44px without covering the letters of another. */
export function pressNearest(event: MouseEvent) {
  const target = event.target as Element;
  // Just above the first line, the finger is already over the sky.
  const page = target.closest(".tn-voice, .tn-index") ?? target.closest(".tn-under")?.querySelector(".tn-voice");
  if (
    !page ||
    target.closest("button, select, input, [role], [contenteditable]:not([role=status])") ||
    !matchMedia("(pointer: coarse)").matches
  )
    return;
  if (target.matches("[data-tour]")) {
    // Above the words of a constellation, what is seen is the sky.
    const under = document.elementsFromPoint(event.clientX, event.clientY);
    return under.map((element) => element.closest("button")).find(Boolean)?.click();
  }
  const near = [...page.querySelectorAll<HTMLElement>(".tn-word, .tn-pick select")]
    .flatMap((word) =>
      [...word.getClientRects()].map((box) => {
        const [dx, dy] = [
          Math.max(box.left - event.clientX, event.clientX - box.right, 0),
          Math.max(box.top - event.clientY, event.clientY - box.bottom, 0),
        ];
        return { word, far: Math.hypot(dx, dy), isReached: dx <= 12 && dy <= (44 - box.height) / 2 };
      }),
    )
    .filter(({ isReached }) => isReached)
    .toSorted((a, b) => a.far - b.far)[0]?.word;
  if (near) event.stopPropagation(); // or the sky would answer too
  if (near instanceof HTMLSelectElement) near.showPicker?.();
  else near?.click();
}
