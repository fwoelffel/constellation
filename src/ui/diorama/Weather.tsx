// What falls in front of the valley: petals in spring, leaves in autumn, larger flakes by day, a shower now and then. One tile in three sizes, painted once, that slides like the snow. Behind it all, on a clear night, a shooting star from time to time.
import { useMemo, useState, type CSSProperties } from "react";
import type { IsoDate } from "@/domain/goal";
import { chance, seedOf } from "@/ui/chance";
import { comesOn, shareOf, type Look } from "@/ui/season";
import { useSpare, type Spare } from "./pace";

/** The side of a tile, as in the style sheet. */
const SIDE = 600;
const PETALS = ["#f6b8c4", "#ffdfe2", "#ee9fb0", "#fff1ee"];
const LEAVES = ["#d9822b", "#c9572a", "#e8b23e", "#b5482e", "#f0c85a"];

/** Whether it rains, one day in six out of winter. */
export const isRainy = (today: IsoDate, { time }: Look) => shareOf(time, "winter") === 0 && comesOn(today, "rain", 0.17);

function paint(count: number, seed: number, one: (pen: CanvasRenderingContext2D, i: number) => void) {
  const tile = Object.assign(document.createElement("canvas"), { width: SIDE * 2, height: SIDE * 2 });
  const pen = tile.getContext("2d")!;
  for (let i = 0; i < count; i++) {
    const [x, y] = [chance(i * 1.7 + seed), chance(i * 2.3 + seed + 4)].map((at) => 30 + at * (SIDE - 60)) as [number, number];
    pen.setTransform(2, 0, 0, 2, x * 2, y * 2);
    one(pen, i + seed);
  }
  return `url(${tile.toDataURL()})`;
}
const blown = (count: number, size: number, colors: readonly string[], isLeaf: boolean, isDim: boolean) =>
  paint(count, size, (pen, i) => {
    const [w, flat] = [size * (0.7 + 0.6 * chance(i * 3.1)), 0.3 + 0.6 * chance(i * 5.3)];
    pen.rotate(chance(i * 7.7) * 6.3);
    pen.globalAlpha = isDim ? 0.55 : 0.95;
    pen.fillStyle = colors[Math.floor(chance(i * 9.1) * colors.length)]!;
    pen.beginPath();
    if (isLeaf) {
      pen.moveTo(-w / 2, 0);
      pen.quadraticCurveTo(0, w * 0.45 * flat, w / 2, 0);
      pen.quadraticCurveTo(0, -w * 0.45 * flat, -w / 2, 0);
    } else pen.ellipse(0, 0, w / 2, (w / 2) * flat, 0, 0, 7);
    pen.fill();
  });
const drops = (count: number, length: number, width: number, isDim: boolean) =>
  paint(count, length, (pen, i) => {
    pen.strokeStyle = `rgba(243, 250, 252, ${isDim ? 0.18 : 0.46})`;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(0, length * (0.6 + 0.4 * chance(i * 3.3)));
    pen.stroke();
  });

const flakes = (count: number, size: number, alpha: number) =>
  paint(count, size, (pen, i) => {
    pen.fillStyle = `rgb(255 255 255 / ${alpha})`;
    pen.beginPath();
    pen.arc(0, 0, (size / 2) * (0.7 + 0.5 * chance(i * 3.1)), 0, 7);
    pen.fill();
  });

type Kind = "rain" | "petals" | "leaves" | "flakes";
const falling = (kind: Kind, isDim: boolean) => {
  if (kind === "rain") return [drops(260, 22, 0.8, isDim), drops(110, 34, 1.1, isDim), drops(40, 50, 1.4, isDim)];
  if (kind === "flakes") return [flakes(110, 2.4, 0.75), flakes(34, 4, 0.85), flakes(7, 8, 0.5)];
  const [colors, isLeaf] = [kind === "leaves" ? LEAVES : PETALS, kind === "leaves"];
  return [blown(40, isLeaf ? 7 : 4.5, colors, isLeaf, isDim), blown(26, isLeaf ? 9 : 6, colors, isLeaf, isDim), blown(9, isLeaf ? 13 : 8, colors, isLeaf, isDim)];
};

const kindOn = (today: IsoDate, look: Look): Kind | null => {
  const { time, light } = look;
  if (isRainy(today, look)) return "rain";
  // By day only: by night, they would look like stars.
  if (light === "day" && shareOf(time, "winter") > 0.5 && comesOn(today, "snowfall", 0.6)) return "flakes";
  if (shareOf(time, "spring") > 0.5 && comesOn(today, "petals", 0.7)) return "petals";
  return shareOf(time, "autumn") > 0.5 && comesOn(today, "leaves", 0.7) ? "leaves" : null;
};

/** Behind the hill. The snow of the night is that of `Air.tsx`. */
export function Weather({ today, look }: { today: IsoDate; look: Look }) {
  const spare = useSpare();
  const [kind, isNight] = [kindOn(today, look), look.light === "night"];
  return (
    <>
      {isNight && kind !== "rain" && spare < 2 && <ShootingStar today={today} />}
      {kind && <Falling kind={kind} isDim={isNight} spare={spare} />}
    </>
  );
}

/** One at a time, two minutes or so after the last one, each with its own place and slope. */
function ShootingStar({ today }: { today: IsoDate }) {
  const [nth, setNth] = useState(0);
  const [x, y, slope, way, wait] = [1, 2, 3, 4, 5].map((i) => chance(seedOf(today) + nth * 7 + i)) as [number, number, number, number, number];
  const angle = 18 + 20 * slope;
  return (
    <i
      key={nth}
      className="tn-shooting"
      aria-hidden="true"
      // Its trail ends before its dust.
      onAnimationEnd={({ animationName }) => animationName === "tn-shooting" && setNth(nth + 1)}
      style={
        {
          left: `${20 + 60 * x}%`,
          top: `calc(var(--tn-horizon) * ${0.06 + 0.34 * y})`,
          rotate: `${way < 0.5 ? angle : 180 - angle}deg`,
          "--tn-wait": `${90 + 60 * wait}s`,
        } as CSSProperties
      }
    />
  );
}

function Falling({ kind, isDim, spare }: { kind: Kind; isDim: boolean; spare: Spare }) {
  const tiles = useMemo(() => falling(kind, isDim), [kind, isDim]);
  return (
    <div className="tn-snow" data-falls={kind === "flakes" ? undefined : kind} aria-hidden="true">
      {tiles.slice(0, [3, 1, 0][spare]).map((tile, i) => (
        <div key={i} style={{ backgroundImage: tile }} />
      ))}
    </div>
  );
}
