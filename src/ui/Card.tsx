import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { t } from "./language";

type Props = { label: string; heading: string; onClose: () => void; children: ReactNode };

/** What fills the panel beside the sky. */
export function Card({ label, heading, onClose, children }: Props) {
  return (
    <section className="card" aria-label={label}>
      <header>
        <h2 tabIndex={-1}>{heading}</h2>
        <button type="button" className="close" aria-label={t("common.close")} onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </section>
  );
}

/** Lets the app save what is being typed before it leaves a card. False: refused, the card says why. */
export type Editor = { flush: () => boolean };
