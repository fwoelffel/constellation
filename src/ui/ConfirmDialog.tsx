import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
import { t } from "./language";

type Props = {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  alternative?: { label: ReactNode; onChoose: () => void }; // a milder choice than confirming
};

export function ConfirmDialog({ message, confirmLabel, onConfirm, onCancel, alternative }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  // A layout effect closes the dialog while it is still in the page, which gives the focus back.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    // Escape is the "cancel" event. The "close" event would also fire on the close() above.
    <dialog ref={dialog} aria-label={message} onCancel={(event) => (event.preventDefault(), onCancel())}>
      <p>{message}</p>
      <div className="actions">
        {/* First, so that it gets the focus: the safe choice. */}
        <button type="button" onClick={onCancel}>
          <Icon name="close" />
          {t("common.cancel")}
        </button>
        {alternative && (
          <button type="button" onClick={alternative.onChoose}>
            {alternative.label}
          </button>
        )}
        <button type="button" className="danger" onClick={onConfirm}>
          <Icon name="trash" />
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
