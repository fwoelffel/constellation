// The valley under the sky. All of it is always there: in the dark by night, where each lit star shows the part under it, and in pencil by day, where each gives its colours to what it brings.
import { memo, type CSSProperties } from "react";
import type { GoalId } from "@/domain/goal";
import { chance, seedOf } from "@/ui/chance";
import { crest, hasRoom, isPhone, ridge, voiceTop } from "@/ui/layout";
import { FALLING, Life } from "@/ui/Life";
import { isByWater } from "@/ui/found";
import type { HillProps, LandProps } from "@/ui/styles";
import { darkTone, LAMPS, litTone, Motif, paperTone, pencilIn } from "./motifs";
import { paint } from "./palette";
import { Cat, Firefly, Geese, Mist, Swallows } from "@/ui/Nature";
import { Turning } from "@/ui/Scene";
import { comesOn, ownSeason, shareOf, type Look, type Season } from "@/ui/season";
import { ALL, POOL, spotOf, useLights, valleyOf, type Thing } from "@/ui/valley";

/** For the paths: a tenth of a pixel is enough, and thousands of points stay light. */
const n = (value: number) => value.toFixed(1);
/** The points of a skyline from one side to the other, to put after the M of a path. */
const line = (width: number, height: (x: number) => number, step = 12) => {
  const points: string[] = [];
  for (let x = -step; x <= width + step; x += step) points.push(`${n(x)} ${n(height(x))}`);
  return points.join("L");
};

/** What lies in the grass: the flowers of spring, the leaves of autumn. */
const FLECKS: readonly { season: Season; colors: readonly string[] }[] = [
  { season: "spring", colors: [...FALLING.spring, "#f4dc7e"] },
  { season: "autumn", colors: FALLING.autumn },
];

/** How long the light of a star takes to spread on the ground, in ms. */
const DAWN = 2800;
/** How wide a mask is, in px: Safari paints all of it, even out of view. A round number, for no seam to show between two when zoomed. */
const STRIP = 400;
export const Land = memo(function Land(props: LandProps) {
  const { plan, sky, today, look, reveal } = props;
  const { time, light } = look;
  const { isNew, ground, share, shareLit, shareIn, delay, flags } = useLights(props);
  const isDay = light === "day";
  const dye = (color: string) => paint(look, "ground", color);
  const wet = (color: string) => paint(look, "water", color);
  const { size, width, horizon, scale: k, whole } = plan;
  const { w: W, h: H } = size;
  const phone = isPhone(size);
  const id = `${whole ? "tn-whole" : "tn-near"}-${light}-${time}`; // two of them are there at once while one fades
  const depth = H - horizon;
  const lake = phone ? 34 : Math.min(66, depth * 0.17);
  const shore = (x: number) =>
    horizon + lake * (0.92 + 0.3 * Math.sin(x / (260 * k) + 1.2) + 0.16 * Math.sin(x / (97 * k)) + 0.05 * Math.sin(x / (31 * k)));
  /** The ground between the lake (`t` = 0) and the bottom of the screen (1), in soft waves. */
  const fold = (t: number, x: number) =>
    shore(x) * (1 - t) + H * t + t * depth * (0.09 * Math.sin(x / (330 * k) + t * 9) + 0.05 * Math.sin(x / (118 * k) + t * 21));
  /** The nearer, the lower on the screen and the larger. */
  const sizeAt = (y: number) => k * (0.56 + 1.3 * Math.max(0, (y - horizon) / depth));

  const { things, path, streams, company, homes, views, isBehind, flightOf, moves, isFrozen } = valleyOf(props, { shore, fold, sizeAt, lamps: LAMPS, glow: `url(#${id}-lamp)` });
  /** Places drawn at random, the same at each drawing. */
  const scatter = (count: number, w: number) => Array.from({ length: Math.round(count) }, (_, i) => chance(i * 3.7 + count) * w);
  const FOLDS = [0, 0.2, 0.42, 0.68]; // the four slopes, from the lake to your feet
  /** Bushes along the crest of a slope, in stretches. */
  const hedges = (t: number, seed: number) =>
    scatter(width / (15 * k), width)
      .map((x, i) => {
        if (Math.sin(x / (210 * k) + seed * 5) < 0.1) return "";
        const y = fold(t, x) + 1;
        const r = sizeAt(y) * (4 + 6 * chance(i * 2.3 + seed));
        return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r * 1.1)} 0 0 1 ${n(2 * r)} 0z`;
      })
      .join("");
  /** A flower or a leaf in the grass, smaller than the head of who stands there. */
  const dot = (x: number, y: number) => {
    const r = sizeAt(y) * 0.95;
    return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
  };
  // Fields: their rows open out towards you.
  const furrows = scatter(width / (520 * k), width)
    .map((x, i) => {
      const t = FOLDS[1 + (i % 2)]!;
      return Array.from({ length: 12 }, (_, row) => {
        const [a, b] = [x + row * 13 * k, x - 60 * k + row * 26 * k];
        return `M${n(a)} ${n(fold(t, a) + 5)}Q${n((a + b) / 2)} ${n(fold(t + 0.09, a))} ${n(b)} ${n(fold(t + 0.17, b))}`;
      }).join("");
    })
    .join("");
  // While snow comes or goes, it lies in patches.
  const snow = shareOf(time, "winter");
  const patches = scatter(width / (7 * k), width)
    .map((x, i) => {
      if (chance(i * 1.9 + 60) > snow) return "";
      const y = fold(0.03 + 0.95 * chance(i * 2.1 + 8), x);
      const r = sizeAt(y) * (4 + 15 * chance(i + 21) ** 2);
      return `M${n(x - r)} ${n(y)}q${n(r * 0.4)} ${n(-r * 0.22)} ${n(r)} ${n(-r * 0.12)}t${n(r)} ${n(r * 0.12)}q${n(-r)} ${n(r * 0.26)} ${n(-2 * r)} 0z`;
    })
    .join("");
  const ridgeLine = line(width, (x) => horizon - ridge(x, k), 7);
  const foothill = (x: number) =>
    horizon - k * (3 + 9 * (0.5 + 0.5 * Math.sin(x / (310 * k) + 2)) * (0.6 + 0.4 * Math.sin(x / (83 * k))));

  const strips = (w: number) => Array.from({ length: Math.ceil(w / STRIP) }, (_, i) => i);
  // Under every lit star, a wide and soft pool where the drawing shows. With all of them lit, nothing is left in the dark.
  const masks = (name: string, by: string, w: number, at: (thing: Thing) => { cx: number; cy: number; rx: number; ry: number }) => {
    if (by === ALL) return null;
    const shown = new Set(JSON.parse(by) as GoalId[]);
    const part = shareLit(shown.size);
    const pools = things.filter(({ goal }) => shown.has(goal.id)).map((thing) => ({ key: thing.key, ...at(thing) }));
    return strips(w).map((i) => {
      const strip = { x: i * STRIP, y: horizon - 120, width: STRIP, height: depth + 120 };
      return (
        <mask key={i} id={`${name}-${i}`} maskUnits="userSpaceOnUse" {...strip}>
          <rect {...strip} fill="#fff" opacity={part === 1 ? 1 : part * 0.42} />
          {pools
            .filter(({ cx, rx }) => cx + rx > strip.x && cx - rx < strip.x + STRIP)
            .map(({ key, ...pool }) => (
              <ellipse key={key} {...pool} fill={`url(#${id}-pool)`} />
            ))}
        </mask>
      );
    });
  };
  const masked = (drawing: string, name: string, by: string, w: number) =>
    by === ALL ? <use href={`#${id}-${drawing}`} /> : strips(w).map((i) => <use key={i} href={`#${id}-${drawing}`} mask={`url(#${name}-${i})`} />);

  // Ice, with the snow blown over it and the tracks of the skates.
  const ice = (
    <>
      <rect x="0" y={horizon - 1} width={width} height={lake * 2} fill="#b3cfdc" opacity=".62" />
      {scatter(width / (110 * k), width).map((x, i) => (
        <ellipse key={i} cx={n(x)} cy={n(horizon + 8 + lake * 1.15 * chance(i + 5))} rx={n((40 + 70 * chance(i)) * k)} ry="3" fill="#f2f8fa" opacity=".3" />
      ))}
      <path
        d={scatter(width / (34 * k), width)
          .map((x, i) => {
            const [r, bow] = [(16 + 46 * chance(i + 2)) * k, 2 + 5 * chance(i + 6)];
            return `M${n(x - r)} ${n(horizon + 10 + lake * 1.15 * chance(i + 14))}q${n(r)} ${n(i % 2 ? bow : -bow)} ${n(2 * r)} 0`;
          })
          .join("")}
        fill="none"
        stroke="#f7fbfc"
        strokeWidth=".9"
        strokeLinecap="round"
        opacity=".5"
      />
    </>
  );
  const farShore = (
    <>
      {/* The far shore, with trees so small that they give the lake its size. */}
      <path d={`M${line(width, foothill, 9)}V${horizon + 1}H0z`} fill={dye(isDay ? "#14403a" : "#072522")} />
      <path
        d={scatter(width / (4.5 * k), width)
          .map((x, i) => {
            const y = foothill(x) + 1;
            const h = k * (4 + 9 * chance(i + 3) ** 2);
            return `M${n(x - h * 0.26)} ${n(y)}L${n(x)} ${n(y - h)}L${n(x + h * 0.26)} ${n(y)}z`;
          })
          .join("")}
        fill={dye(isDay ? "#14403a" : "#072522")}
      />
      <path d={`M${line(width, (x) => horizon + ridge(x, k) * 0.5, 9)}V${horizon}H0z`} fill={wet("#0b312d")} opacity=".5" />
    </>
  );
  const bankDark = (
    <>
      {FOLDS.map((t, i) => (
        <path
          key={t}
          d={`M${line(width, (x) => fold(t, x))}V${H}H0z`}
          fill={dye(["#103733", "#0c2f2b", "#092724", "#071f1d"][i]!)}
        />
      ))}
      {FOLDS.slice(1).map((t, i) => (
        <path key={t} d={hedges(t, i)} fill={dye(["#0c2f2b", "#092724", "#071f1d"][i]!)} />
      ))}
      <path d={path} fill={dye("#17443d")} opacity=".7" />
      {streams.map((d, i) => (
        <path key={i} d={d} fill={wet("#174a43")} />
      ))}
    </>
  );

  const stand = (some: readonly Thing[]) =>
    some
      .toSorted((a, b) => a.y - b.y)
      .map((thing) => {
        const { key, goal, x, y, kind, k: s, depth: far } = thing;
        const isAway = flightOf(thing) !== null; // drawn with what lives there
        const lamps = LAMPS[kind];
        const season = ownSeason(time, seedOf(goal.id));
        return (
          <g
            key={key}
            className="tn-find"
            {...flags(goal)}
            data-shown={!!reveal || undefined}
            {...(isBehind(thing) && isNew(goal) && { "data-tonight": true })} // it may just have come here, which would light it at once
            style={{ ...delay(goal), transform: `translate(${n(x)}px, ${n(y)}px) scale(${s.toFixed(3)})` }}
          >
            <ellipse cx="4" cy="1" rx={isByWater(kind) ? 40 : 66} ry="9" fill={`url(#${id}-under)`} />
            {isDay ? (
              <g className="tn-sketch" stroke={pencilIn(season)}>
                <Motif kind={kind} seed={seedOf(goal.id)} tone={paperTone(season)} season={season} isHeronAway={isAway} />
              </g>
            ) : (
              <Motif kind={kind} seed={seedOf(goal.id)} tone={darkTone(far, season)} season={season} isHeronAway={isAway} />
            )}
            <g className="tn-shown">
              <Motif kind={kind} seed={seedOf(goal.id)} tone={litTone(far, look, season, kind)} season={season} isHeronAway={isAway} />
            </g>
            {lamps && (
              <g className="tn-lamp">
                {lamps.map(([lx, ly, lw, lh]) => (
                  <g key={lx}>
                    <circle cx={lx + lw / 2} cy={ly + lh / 2} r={46} fill={`url(#${id}-lamp)`} />
                    <path d={`M${lx} ${ly}h${lw}v${lh}h${-lw}z`} fill="#ffe2a0" />
                    <path d={`M${lx + lw / 2} ${ly}v${lh}`} stroke="#5b5a3c" strokeWidth="1" />
                  </g>
                ))}
              </g>
            )}
          </g>
        );
      });

  return (
    <>
      <div className="tn-layer tn-ground">
        <Turning of={ground} fade={DAWN}>
          {(by, turn) => {
            const name = `${id}-far-mask-${turn}`;
            return (
              <svg width={width} height={H} aria-hidden="true">
                <defs>
                  {masks(name, by, width, ({ goal }) => ({
                    cx: plan.xs.get(goal.id)!,
                    cy: horizon + 20 * k,
                    rx: (whole ? 170 : 270) * k,
                    ry: 150 * k,
                  }))}
                </defs>
                <rect x="0" y={horizon - 1} width={width} height={lake * 2} fill={`url(#${id}-water)`} />
                <rect
                  x="0"
                  y={horizon - 1}
                  width={width}
                  height={lake * 2}
                  fill={`url(#${id}-bright)`}
                  opacity={shareIn(by) * 0.72}
                />
                {isFrozen && <g opacity={0.25 + 0.75 * shareIn(by)}>{ice}</g>}
                <path d={`M${ridgeLine}V${horizon + 2}H0z`} fill={dye("#0a2f2b")} />
                {masked("ridge-lit", name, by, width)}
                {farShore}
                {!isFrozen && masked("glints", name, by, width)}
              </svg>
            );
          }}
        </Turning>
      </div>
      <svg className="tn-layer" data-frozen={isFrozen || undefined} width={width} height={horizon + lake * 1.7} aria-hidden="true">
        {sky.map((goal) => {
          const isMain = goal.parentIds.length === 0;
          return (
            <g
              key={goal.id}
              className="tn-mirror"
              data-x={plan.xs.get(goal.id)}
              data-reach={50}
              {...flags(goal)}
              style={{ ...delay(goal, isMain ? 500 : 0), transform: `translateX(${n(plan.xs.get(goal.id)!)}px)` }}
            >
              {Array.from({ length: 8 }, (_, i) => (
                <ellipse
                  key={i}
                  cx={(chance(seedOf(goal.id) + i * 3) - 0.5) * 6 * k}
                  cy={horizon + 4 + (lake * 1.25 * (i + 0.3) ** 1.15) / 8}
                  rx={(2.6 + i * 1.5 + chance(seedOf(goal.id) + i) * 6) * k * (isMain ? 1.9 : 1)}
                  ry={0.9 + i * 0.12}
                  style={{ "--tn-turn": i } as CSSProperties}
                />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="tn-layer tn-ground">
        <Turning of={ground} fade={DAWN}>
          {(by, turn) => {
            const name = `${id}-bank-mask-${turn}`;
            return (
              <svg width={width} height={H} aria-hidden="true">
                <defs>
                  {masks(name, by, width, (thing) => ({
                    cx: thing.x,
                    cy: thing.y - POOL.up * thing.k,
                    rx: POOL.rx * thing.k,
                    ry: POOL.ry * thing.k,
                  }))}
                </defs>
                {by !== ALL && bankDark}
                {masked("bank-lit", name, by, width)}
              </svg>
            );
          }}
        </Turning>
      </div>
      <svg className="tn-layer" width={width} height={H} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-pool`}>
            <stop stopColor="#fff" />
            <stop offset=".42" stopColor="#fff" stopOpacity=".78" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-under`}>
            <stop stopColor={dye("#02100f")} stopOpacity=".6" />
            <stop offset=".5" stopColor={dye("#02100f")} stopOpacity=".28" />
            <stop offset="1" stopColor={dye("#02100f")} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-mist`}>
            <stop stopColor={dye("#a9ceb2")} stopOpacity=".34" />
            <stop offset="1" stopColor={dye("#a9ceb2")} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-water`} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={wet("#1c4d45")} />
            <stop offset=".35" stopColor={wet("#0e3733")} />
            <stop offset="1" stopColor={wet("#062321")} />
          </linearGradient>
          <linearGradient id={`${id}-bright`} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={wet("#9cc4a0")} />
            <stop offset=".3" stopColor={wet("#5f9a82")} />
            <stop offset="1" stopColor={wet("#245f54")} />
          </linearGradient>
          <linearGradient id={`${id}-far`} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={dye("#5a8f75")} />
            <stop offset="1" stopColor={dye("#23564a")} />
          </linearGradient>
          {FOLDS.map((t, i) => (
            <linearGradient
              key={t}
              id={`${id}-fold-${i}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="0"
              y1={horizon + depth * t + lake * (1 - t)}
              y2={horizon + depth * Math.min(1.1, t + 0.42)}
            >
              <stop stopColor={dye(["#7ba884", "#5b8f6d", "#467a5b", "#356a50"][i]!)} />
              <stop offset=".45" stopColor={dye(["#3b7560", "#2c6450", "#245746", "#1c4c3f"][i]!)} />
              <stop offset="1" stopColor={dye("#14403a")} />
            </linearGradient>
          ))}
          <radialGradient id={`${id}-lamp`}>
            <stop stopColor="#ffdc96" stopOpacity=".85" />
            <stop offset=".3" stopColor="#ffcf80" stopOpacity=".3" />
            <stop offset="1" stopColor="#ffcf80" stopOpacity="0" />
          </radialGradient>
          {/* What the light shows of the ground. */}
          <g id={`${id}-ridge-lit`}>
            <path d={`M${ridgeLine}V${horizon + 2}H0z`} fill={`url(#${id}-far)`} />
            <path d={`M${ridgeLine}`} fill="none" stroke={dye("#c6d1a6")} strokeWidth="1.3" opacity=".8" />
            <path
              d={scatter(width / (13 * k), width)
                .map((x, i) => `M${n(x)} ${n(horizon - ridge(x, k) * (0.9 - 0.4 * chance(i)))}l${n(6 * k)} ${n(9 * k)}`)
                .join("")}
              stroke={dye("#17443a")}
              strokeWidth="1.4"
              opacity=".6"
            />
          </g>
          <g id={`${id}-glints`}>
            <path
              d={scatter(width / (9 * k), width)
                .map((x, i) => {
                  const at = chance(i + 9);
                  return `M${n(x)} ${n(horizon + 3 + lake * 1.2 * at)}h${n((5 + 30 * chance(i + 4)) * (0.5 + at))}`;
                })
                .join("")}
              stroke={dye("#d5e2bd")}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity=".4"
            />
          </g>
          <g id={`${id}-bank-lit`}>
            {FOLDS.map((t, i) => (
              <g key={t}>
                <path d={`M${line(width, (x) => fold(t, x))}V${H}H0z`} fill={`url(#${id}-fold-${i})`} />
                <path
                  d={`M${line(width, (x) => fold(t, x))}`}
                  fill="none"
                  stroke={dye("#cfd6ab")}
                  strokeWidth={1 + i * 0.3}
                  opacity={0.75 - i * 0.12}
                />
                {i > 0 && (
                  <path
                    d={hedges(t, i - 1)}
                    fill={dye(["#2f6852", "#285c49", "#205040"][i - 1]!)}
                    stroke={dye("#8fb083")}
                    strokeWidth=".7"
                    strokeOpacity=".5"
                  />
                )}
              </g>
            ))}
            <path d={furrows} fill="none" stroke={dye("#b7c795")} strokeWidth="1.2" opacity=".34" />
            <path
              d={scatter(width / (3.4 * k), width)
                .map((x, i) => {
                  const y = fold(0.03 + 0.95 * chance(i + 2), x);
                  const s = sizeAt(y) * 1.1;
                  return `M${n(x)} ${n(y)}l${n(-2 * s)} ${n(-5 * s)}M${n(x)} ${n(y)}l${n(s)} ${n(-6.5 * s)}M${n(x)} ${n(y)}l${n(3 * s)} ${n(-4 * s)}`;
                })
                .join("")}
              stroke={dye("#b4c79a")}
              strokeWidth="1"
              strokeLinecap="round"
              opacity=".42"
            />
            {snow > 0 && snow < 1 && <path d={patches} fill={paint({ time: 0, light }, "ground", "#b4c79a")} opacity=".6" />}
            {FLECKS.map(({ season, colors }) =>
              colors.map((color, i) => (
                <path
                  key={color}
                  d={scatter(width / (9 * k) + i, width)
                    .map((x, j) =>
                      chance(j * 1.3 + 40) < shareOf(time, season)
                        ? dot(x, fold(0.04 + 0.94 * chance(j + i * 7 + 2), x))
                        : "",
                    )
                    .join("")}
                  fill={color}
                  opacity=".85"
                />
              )),
            )}
            <path d={path} fill={dye("#b9bd97")} />
            <path d={path} fill="none" stroke={dye("#e2dcb4")} strokeWidth="1.2" opacity=".6" />
            {streams.map((d, i) => (
              <path key={i} d={d} fill={wet("#6fa893")} stroke={dye("#d5e2bd")} strokeWidth="1.2" />
            ))}
          </g>
        </defs>
      </svg>
      {shareOf(time, "autumn") > 0.5 && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          <radialGradient id={`${id}-haze`}>
            <stop stopColor={dye("#d5e2bd")} stopOpacity=".62" />
            <stop offset="1" stopColor={dye("#d5e2bd")} stopOpacity="0" />
          </radialGradient>
          {comesOn(today, "mist", 0.5) &&
            scatter(width / (170 * k), width).map((x, i) => (
              <g key={i} {...moves(x, 340 * k)}>
                <Mist i={i} x={x} y={horizon + lake * (0.35 + 0.5 * chance(i * 5 + 1))} k={k} fill={`url(#${id}-haze)`} />
              </g>
            ))}
          {comesOn(today, "geese", 0.25) &&
            views.map((x) => (
              <g key={x} {...moves(x, W)}>
                <Geese x={x} y={horizon - 62 * k} half={W / 2} k={0.85 * k} color={inkIn(look)} />
              </g>
            ))}
        </svg>
      )}
      {things.some(isBehind) && (
        <svg className="tn-layer" width={width} height={H} aria-hidden="true">
          {stand(things.filter(isBehind))}
        </svg>
      )}
      {/* People are apart from what is painted once, behind what stands nearer to you. */}
      <svg className="tn-layer tn-people" width={width} height={H} aria-hidden="true">
        {[...company.values()].map(
          ({ key, box, drawing }) =>
            box && (
              <g key={key} className="tn-come" {...moves((box.left + box.right) / 2, (box.right - box.left) / 2 + 100 * k)}>
                {drawing}
              </g>
            ),
        )}
      </svg>
      <svg className="tn-layer" width={width} height={H} aria-hidden="true">
        {stand(things.filter((thing) => !isBehind(thing)))}
        <g className="tn-all" opacity={share ** 1.4}>
          {scatter(width / (300 * k), width).map((x, i) => (
            <ellipse
              key={i}
              cx={x}
              cy={shore(x) - 2}
              rx={(170 + 150 * chance(i)) * k}
              ry={(9 + 8 * chance(i + 3)) * k}
              fill={`url(#${id}-mist)`}
            />
          ))}
        </g>
      </svg>
      {/* Apart from the valley, which would be painted again with each leaf. */}
      <svg className="tn-layer tn-life" width={width} height={H} aria-hidden="true">
        <radialGradient id={`${id}-smoke`}>
          <stop stopColor={dye("#d5e2bd")} stopOpacity=".5" />
          <stop offset="1" stopColor={dye("#d5e2bd")} stopOpacity="0" />
        </radialGradient>
        {things.map((thing, i) => {
          const { key, goal, x, y, kind, k: s } = thing;
          const flight = flightOf(thing);
          const season = ownSeason(time, seedOf(goal.id));
          return (
            <g
              key={key}
              className="tn-alive"
              {...flags(goal)}
              {...moves(x, flight ? Math.abs(flight.x) * s : 180 * s)}
              style={{ ...delay(goal), transform: `translate(${n(x)}px, ${n(y)}px) scale(${s.toFixed(3)})` }}
            >
              <Life
                id={`${id}-window-${i}`}
                kind={kind}
                seed={seedOf(goal.id)}
                season={season}
                isFar={whole}
                isHome={homes.has(key)}
                smoke={`url(#${id}-smoke)`}
                lamps={LAMPS}
                heron={flight ? { tone: litTone(thing.depth, look, season, kind), to: flight } : undefined}
              />
            </g>
          );
        })}
      </svg>
      {shareOf(time, "spring") > 0.5 && comesOn(today, "swallows", 0.5) && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          {views.map((x) => (
            <g key={x} {...moves(x, W * 0.4)}>
              <Swallows x={x - W * 0.12} y={horizon - 6 * k} w={W * 0.24} h={34 * k} k={2.2 * k} color={inkIn(look)} />
            </g>
          ))}
        </svg>
      )}
      {!isDay && shareOf(time, "summer") > 0.5 && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          <radialGradient id={`${id}-firefly`}>
            <stop stopColor="#cdf082" stopOpacity=".6" />
            <stop offset="1" stopColor="#cdf082" stopOpacity="0" />
          </radialGradient>
          {scatter(Math.min(160, width / (17 * k)), width).map((x, i) => {
            const y = fold(0.05 + 0.6 * chance(i * 5 + 3) ** 2, x);
            const s = sizeAt(y);
            // One that is further than a house or a tree would shine on it.
            const isHidden = things.some((one) => one.y > y && one.y - 90 * one.k < y && Math.abs(one.x - x) < 60 * one.k);
            return (
              !isHidden && (
                <g key={i} {...moves(x, 30 * s)}>
                  <Firefly i={i} x={x} y={y - 6 * s} k={s} glow={`url(#${id}-firefly)`} />
                </g>
              )
            );
          })}
        </svg>
      )}
    </>
  );
});

/** What is seen against the sky: the birds, and what stands on the hill. */
const inkIn = (look: Look) => (look.light === "day" ? "#40564f" : paint(look, "ground", "#04201d"));
type Dye = (color: string) => string;
/** What stands on the hill, another thing in front of each constellation. */
function Landmark({ kind, ink, dye }: { kind: number; ink: string; dye: Dye }) {
  if (kind === 0)
    return (
      // the telescope, on its three legs
      <>
        <path d="M0-52L-20 4M0-52L19 5M0-52L3 8M-11-20H12" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        <path d="M-34-37L-31-29 47-68 41-80z" fill={ink} />
        <path d="M41-83L50-65 59-70 50-88zM-43-33L-34-28-30-34-37-40z" fill={ink} />
        <path d="M-34-37L41-80" stroke={dye("#6d9a80")} strokeWidth="1.3" />
        <circle cy="-54" r="6" fill={ink} />
        <path d="M-104-22H-52M-104-14H-52M-104-34H-52M-104-42H-52M-98 6V-44M-58 6V-44" stroke={ink} strokeWidth="5" />
        <path d="M-106-45H-50" stroke={dye("#6d9a80")} strokeWidth="1.3" />
      </>
    );
  if (kind === 1)
    return (
      // old posts and their wire
      <>
        <path d="M-60 10L-56-46M0 14L-3-50M58 30L61-36" stroke={ink} strokeWidth="7" strokeLinecap="round" />
        <path
          d="M-110-26Q-84-22-57-36Q-28-24-3-38Q30-22 61-26Q90-10 130 4M-110-10Q-84-6-58-20Q-28-8-2-20Q30-4 60-10"
          fill="none"
          stroke={ink}
          strokeWidth="1.7"
        />
        <path d="M-59.5-48L-52-47M-6.5-52L1-51" stroke={dye("#6d9a80")} strokeWidth="1.3" />
      </>
    );
  if (kind === 2)
    return (
      // tall umbels
      <path
        d={[
          [-30, 78, -8],
          [-6, 104, 6],
          [20, 70, 12],
          [40, 50, 10],
        ]
          .map(([x, h, lean]) => {
            const [tx, ty] = [x! + lean!, -h!];
            return `M${x} 12Q${x} ${ty / 2} ${tx} ${ty}${[-14, -8, -2, 4, 10, 15].map((d) => `M${tx} ${ty}Q${tx + d * 0.7} ${ty - 7} ${tx + d} ${ty - 12 + Math.abs(d) * 0.3}m-3 0h6`).join("")}`;
          })
          .join("")}
        fill="none"
        stroke={ink}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    );
  return (
    // a big stone
    <>
      <path d="M-62 18Q-60-18-34-28Q-14-42 12-34Q44-30 54-6Q60 8 58 26z" fill={ink} />
      <path d="M-55-8Q-48-24-33-28Q-14-42 12-34Q32-31 43-20" fill="none" stroke={dye("#6d9a80")} strokeWidth="1.3" />
    </>
  );
}

/** Your lantern, by the telescope: it needs no star, so that the valley is never quite dark. By day, it is out. */
const Lantern = ({ glow, ink }: { glow: string | false; ink: string }) => (
  <>
    {glow && <circle cy="-9" r="58" fill={`url(#${glow})`} />}
    <path d="M-5-17Q0-31 5-17" fill="none" stroke={ink} strokeWidth="1.6" />
    <path d="M-5-17H5L6.5 0H-6.5z" fill={ink} />
    <path d="M-3.5-14.5H3.5L4.5-3H-4.5z" fill={glow ? "#ffe2a0" : "#f7f4e6"} />
    <path d="M0-14.5V-3" stroke="#5b5a3c" />
  </>
);

/** The hill you stand on, under the words, in front of every view. `period`: from the hill of one constellation to the next. */
export const Hill = memo(function Hill({ size, index, period, look, today }: HillProps) {
  const { time, light } = look;
  const dye = (color: string) => paint(look, "hill", color);
  const ink = inkIn(look);
  if (!hasRoom(size)) return null;
  const { w: W, h: H } = size;
  const id = `${light}-${time}-${index}`;
  const snow = shareOf(time, "winter");
  const phone = isPhone(size);
  const pad = 0.3 * W; // on each side, for the slope to go on while the view turns
  const edge = (x: number) => crest(size, x - pad);
  const full = W + 2 * pad;
  const deep = H + 260; // it can rise and go down
  const seed = index * 97;
  const blades = (count: number, at: (i: number) => { x: number; y: number; tall: number }) =>
    Array.from({ length: Math.round(count) }, (_, i) => {
      const { x, y, tall } = at(i);
      const bend = (chance(i + 11 + seed) - 0.35) * tall * 0.55;
      const w = 0.7 + tall * 0.035;
      return `M${n(x - w)} ${n(y + 4)}Q${n(x)} ${n(y - tall * 0.6)} ${n(x + bend)} ${n(y - tall)}Q${n(x + w)} ${n(y - tall * 0.5)} ${n(x + w)} ${n(y + 4)}z`;
    }).join("");
  const { spot, small } = spotOf(size);
  // The lower edge of the snow, on the way back along the crest.
  const underSnow = line(full, (x) => edge(x) + snow * ((phone ? 4 : 7) + 3 * Math.sin(x / 47) + 2 * Math.sin(x / 19)), 10)
    .split("L")
    .toReversed();
  const lamp = spot - 37 * small; // between the bench and the telescope
  return (
    <svg className="tn-hill" style={{ left: index * period - pad }} width={full} height={deep} aria-hidden="true">
      <defs>
        <linearGradient
          id={`tn-hill-${id}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          x2="0"
          y1={voiceTop(size, false) - 30}
          y2={H}
        >
          <stop stopColor={dye("#072623")} />
          <stop offset=".22" stopColor={dye("#051d1b")} />
          <stop offset="1" stopColor={dye("#031211")} />
        </linearGradient>
        <radialGradient id={`tn-glow-${id}`}>
          <stop stopColor="#ffdc96" stopOpacity=".55" />
          <stop offset=".3" stopColor="#ffcf80" stopOpacity=".16" />
          <stop offset="1" stopColor="#ffcf80" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={`translate(${n(pad + spot)} ${n(crest(size, spot) + 2)}) scale(${small})`}>
        <Landmark kind={index % 4} ink={ink} dye={dye} />
        {index === 0 && comesOn(today, "cat", 0.15) && (
          <g className="tn-wild" transform="translate(-72 -46)">
            <Cat ink={ink} rim={dye("#6d9a80")} />
          </g>
        )}
      </g>
      <path d={`M${line(full, edge, 10)}V${deep}H0z`} fill={`url(#tn-hill-${id})`} />
      <path d={`M${line(phone ? full : pad + 0.66 * W, edge, 10)}`} fill="none" stroke={dye("#3d6d5b")} strokeWidth="1.2" opacity=".5" />
      <path
        d={blades(full / (4.5 + 9.5 * snow), (i) => {
          const x = chance(i * 3.7 + seed) * full;
          return { x, y: edge(x), tall: (6 + 17 * chance(i + 5) ** 2) * (phone ? 0.6 : 1) };
        })}
        fill={dye("#062320")}
      />
      {snow > 0 && <path d={`M${line(full, edge, 10)}L${underSnow.join("L")}z`} fill={light === "day" ? "#ffffff" : "#8fb0c2"} opacity=".55" />}
      <g transform={`translate(${n(pad + lamp)} ${n(crest(size, lamp) + 3)}) scale(${small})`}>
        <Lantern glow={light === "night" && `tn-glow-${id}`} ink={ink} />
      </g>
      {/* The slope is thick with grass where no word is written. */}
      {!phone &&
        [0, 1, 2].map((row) => (
          <path
            key={row}
            fill={dye(["#0b322d", "#07261f", "#041917"][row]!)}
            d={blades(full / 7, (i) => {
              // Shorter and shorter towards the words.
              const from = chance(i * 2.9 + seed + row * 31) ** 0.7;
              const x = pad + W * (0.57 + 0.5 * from);
              const thick = Math.min(1, from * 2.6);
              return {
                x,
                y: edge(x) + 12 + row * 34 * thick + 26 * chance(i + row),
                tall: (18 + row * 13 + 28 * chance(i + 7 + row)) * thick,
              };
            })}
          />
        ))}
    </svg>
  );
});
