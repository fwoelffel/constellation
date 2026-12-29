import { Component, createRef } from "react";
import type { Scope, View } from "@/domain/galaxy";
import type { GoalId } from "@/domain/goal";
import { linkKey } from "./motion";
import { travel, type Chart, type Link } from "./travel";

type Props = { view: View; scope: Scope };

const linksOf = ({ shown, ghosts }: Scope): Link[] => {
  const ids = new Set(shown.map(({ id }) => id));
  return shown.flatMap(({ id, done, failed, parentIds }) =>
    parentIds
      .filter((parentId) => ids.has(parentId))
      .map((parentId) => ({
        key: linkKey(parentId, id), childId: id, parentId, isLit: done, isCut: failed === true, isFar: ghosts.has(id) || ghosts.has(parentId),
      })),
  );
};

/** Travels from one galaxy to the next. A class: only getSnapshotBeforeUpdate sees the sky that is about to go. */
export class Voyage extends Component<Props> {
  private readonly stage = createRef<HTMLDivElement>();
  private cancel = () => {};

  private chart({ view, scope }: Props): Chart {
    const night = this.stage.current!.parentElement!;
    const origin = night.getBoundingClientRect();
    const stars = new Map<GoalId, Chart["stars"] extends ReadonlyMap<GoalId, infer S> ? S : never>();
    const zoom = Number(getComputedStyle(night.querySelector(".sky-scroll")!).getPropertyValue("--zoom"));
    // Another trip may be under way: this one goes on from what is in view, stars about to leave included.
    for (const element of night.querySelectorAll<HTMLElement>("[data-goal], [data-leaving]")) {
      const glyph = element.querySelector(".glyph")!.getBoundingClientRect();
      stars.set(element.dataset.goal ?? element.dataset.leaving!, {
        element,
        scale: Number(/ scale\((\S+)\)$/.exec(element.style.transform)?.[1] ?? zoom),
        opacity: Number(element.style.opacity || 1),
        filter: getComputedStyle(element).filter,
        size: getComputedStyle(element.querySelector(".glyph")!).scale,
        titled: Number(getComputedStyle(element.querySelector(".title")!).opacity),
        x: glyph.left + glyph.width / 2 - origin.left,
        y: glyph.top + glyph.height / 2 - origin.top,
      });
    }
    return { zoom, isWhole: view === null, stars, links: linksOf(scope) };
  }

  override getSnapshotBeforeUpdate(before: Props): Chart | null {
    return before.view === this.props.view ? null : this.chart(before);
  }

  override componentDidUpdate(_before: Props, _state: unknown, from: Chart | null) {
    if (!from) return;
    this.cancel();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.cancel = travel(this.stage.current!, from, this.chart(this.props));
  }

  override componentWillUnmount() {
    this.cancel();
  }

  override render() {
    return <div className="voyage" aria-hidden="true" inert ref={this.stage} />;
  }
}
