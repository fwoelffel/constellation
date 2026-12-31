// The valley under the sky, like a small painted model. All of it is always there: bare by night, where each lit star shows the part under it, and in pencil by day, where each gives its colours to what it brings.
import { memo, type CSSProperties } from "react";
import type { GoalId } from "@/domain/goal";
import { chance, seedOf } from "@/ui/chance";
import { crest, hasRoom, isPhone, ridge } from "@/ui/layout";
import { crown, crownShades, SHADES, shadesOf, skin, type Skin } from "./facets";
import { FALLING, Life } from "@/ui/Life";
import { isByWater } from "@/ui/found";
import type { HillProps, LandProps } from "@/ui/styles";
import { LAMPS, Motif, plumageIn } from "./motifs";
import { airIn, bareGround, bareThing, bright, groundTone, hillIn, PAPER, paintsIn, PENCIL, shaded, thingTone, type Tone } from "./palette";
import { Cat, Firefly, Geese, Mist, Swallows } from "@/ui/Nature";
import { Turning } from "@/ui/Scene";
import { comesOn, mix, ownSeason, shareOf, type Season } from "@/ui/season";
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
  const { isNew, ground, share, shareLit, shareIn, delay, flags } = useLights(props);
  const { time, light } = look;
  const isDay = light === "day";
  const paints = paintsIn(time);
  const on = groundTone(light);
  const air = airIn(light);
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
  /** Each slope in facets, under the crest of the next one. The nearer, the larger. */
  const slopes = FOLDS.map((t, i) => {
    const long = (FOLDS[i + 1] ?? 1) + 0.06 - t;
    return skin({ width, cell: (46 + 24 * i) * k, rows: [0, 0.3, 0.64, 1].map((part) => t + part * long), at: fold, seed: 300 * i, fall: 0.7 });
  });
  const grass = FOLDS.map((_, i) =>
    shadesOf(mix(paints.grass[1]!, paints.grass[2]!, 0.35 + 0.2 * i), mix(paints.grass[0]!, paints.grass[1]!, 0.26 * i)),
  );
  /** Bushes along the crest of a slope, in stretches: their shape, or their side in the light. */
  const hedges = (t: number, seed: number, isLight = false) =>
    scatter(width / (15 * k), width)
      .map((x, i) => {
        if (Math.sin(x / (210 * k) + seed * 5) < 0.1) return "";
        const y = fold(t, x) + 2;
        const r = sizeAt(y) * (4 + 6 * chance(i * 2.3 + seed));
        const top = `M${n(x - r)} ${n(y)}l${n(r * 0.24)} ${n(-r * 0.8)} ${n(r * 0.66)} ${n(-r * 0.36)}`;
        return isLight ? `${top} ${n(r * 0.2)} ${n(r * 0.6)}z` : `${top} ${n(r * 0.76)} ${n(r * 0.4)} ${n(r * 0.34)} ${n(r * 0.76)}z`;
      })
      .join("");
  /** A flower or a leaf in the grass, smaller than the head of who stands there. */
  const dot = (x: number, y: number) => {
    const r = sizeAt(y) * 0.95;
    return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
  };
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
  const hills = skin({ width, cell: 25 * k, rows: [0, 0.42, 1], at: (t, x) => horizon + 2 - (ridge(x, k) + 2) * (1 - t), seed: 1500, fall: 0.3, relief: 0.3 });
  const farShades = shadesOf(paints.hills[1]!, paints.hills[0]!);
  const water = skin({ width, cell: 84 * k, rows: [0, 0.1, 0.24, 0.42, 0.68, 1], at: (t) => horizon - 1 + lake * 2 * t, seed: 1800, fall: 0.8, relief: 0.24 });
  const waterShades = shadesOf(paints.water[1]!, paints.water[0]!);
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

  /** A surface in facets, down to `foot`. Each has a thin line of its own colour, for no gap to show between two. */
  const faceted = ({ paths, edge }: Skin, shades: readonly string[], tone: Tone, foot: number) => (
    <>
      <path d={`M${edge}V${n(foot)}H0z`} fill={tone(shades[Math.floor(SHADES / 3)]!)} />
      {paths.map((d, i) => {
        const color = tone(shades[i]!);
        return <path key={i} d={d} fill={color} />;
      })}
    </>
  );
  // Ice, with the snow blown over it and the tracks of the skates.
  const ice = (
    <>
      <rect x="0" y={horizon - 1} width={width} height={lake * 2} fill={on("#d9e8f4")} opacity=".6" />
      {scatter(width / (110 * k), width).map((x, i) => {
        const [y, r] = [horizon + 8 + lake * 1.15 * chance(i + 5), (40 + 70 * chance(i)) * k];
        return <path key={i} d={`M${n(x - r)} ${n(y)}l${n(r * 0.7)}-3 ${n(r * 0.8)} 1 ${n(r * 0.5)} 2 ${n(-r)} 3z`} fill={on("#ffffff")} opacity=".5" />;
      })}
      <path
        d={scatter(width / (34 * k), width)
          .map((x, i) => {
            const [r, bow] = [(16 + 46 * chance(i + 2)) * k, 2 + 5 * chance(i + 6)];
            return `M${n(x - r)} ${n(horizon + 10 + lake * 1.15 * chance(i + 14))}q${n(r)} ${n(i % 2 ? bow : -bow)} ${n(2 * r)} 0`;
          })
          .join("")}
        fill="none"
        stroke={on("#ffffff")}
        strokeWidth=".9"
        strokeLinecap="round"
        opacity=".7"
      />
    </>
  );
  /** The far shore, with trees so small that they give the lake its size. */
  const farShore = (tone: Tone) => {
    const [dark, pale] = [mix(paints.hills[1]!, "#3f7566", 0.55), mix(paints.hills[1]!, "#7fae8c", 0.5)];
    const trees = scatter(width / (4.5 * k), width).map((x, i) => [x, foothill(x) + 1, k * (4 + 9 * chance(i + 3) ** 2)] as const);
    return (
      <>
        <path d={`M${line(width, foothill, 16)}V${horizon + 1}H0z`} fill={tone(dark)} />
        <path d={trees.map(([x, y, h]) => `M${n(x - h * 0.3)} ${n(y)}L${n(x)} ${n(y - h)}L${n(x + h * 0.3)} ${n(y)}z`).join("")} fill={tone(dark)} />
        <path d={trees.map(([x, y, h]) => `M${n(x - h * 0.3)} ${n(y)}L${n(x)} ${n(y - h)}V${n(y)}z`).join("")} fill={tone(pale)} />
      </>
    );
  };
  const bankBare = (
    <>
      {slopes.map((slope, i) => (
        <g key={i}>
          {faceted(slope, grass[i]!, bareGround, H)}
          {i > 0 && <path d={hedges(FOLDS[i]!, i - 1)} fill={bareGround(shaded(paints.bushes))} />}
        </g>
      ))}
      <path d={path} fill={bareGround(paints.path)} opacity=".8" />
      {streams.map((d, i) => (
        <path key={i} d={d} fill={bareGround(paints.water[1]!)} />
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
              <g className="tn-sketch" stroke={PENCIL}>
                <Motif kind={kind} seed={seedOf(goal.id)} tone={() => PAPER} season={season} isHeronAway={isAway} />
              </g>
            ) : (
              <Motif kind={kind} seed={seedOf(goal.id)} tone={bareThing(far)} season={season} isHeronAway={isAway} />
            )}
            <g className="tn-shown">
              <Motif kind={kind} seed={seedOf(goal.id)} tone={thingTone(look, far)} season={season} isHeronAway={isAway} />
            </g>
            {lamps && (
              <g className="tn-lamp">
                {lamps.map(([lx, ly, lw, lh]) => (
                  <g key={lx}>
                    <circle cx={lx + lw / 2} cy={ly + lh / 2} r={46} fill={`url(#${id}-lamp)`} />
                    <path d={`M${lx} ${ly}h${lw}v${lh}h${-lw}z`} fill="#ffe2a0" />
                    <path d={`M${lx + lw / 2} ${ly}v${lh}`} stroke="#7a4f3a" strokeWidth="1" />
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
                {by !== ALL && faceted(water, waterShades, bareGround, horizon + lake * 2)}
                <g opacity={shareIn(by) ** 0.6}>{faceted(water, waterShades, on, horizon + lake * 2)}</g>
                {isFrozen && <g opacity={0.25 + 0.75 * shareIn(by)}>{ice}</g>}
                {by !== ALL && faceted(hills, farShades, bareGround, horizon + 2)}
                {by !== ALL && farShore(bareGround)}
                {masked("far-lit", name, by, width)}
                <path d={`M${line(width, (x) => horizon + ridge(x, k) * 0.5, 16)}V${horizon}H0z`} fill={on(paints.hills[1]!)} opacity=".3" />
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
                {by !== ALL && bankBare}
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
            <stop stopColor={air.shadow} stopOpacity={light === "day" ? 0.36 : 0.6} />
            <stop offset=".5" stopColor={air.shadow} stopOpacity={light === "day" ? 0.16 : 0.28} />
            <stop offset="1" stopColor={air.shadow} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-mist`}>
            <stop stopColor={air.mist} stopOpacity=".3" />
            <stop offset="1" stopColor={air.mist} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-lamp`}>
            {/* In daylight, a lamp only warms its window. */}
            <stop stopColor="#ffdc96" stopOpacity={light === "day" ? 0.5 : 0.85} />
            <stop offset=".3" stopColor="#ffc873" stopOpacity={light === "day" ? 0.12 : 0.34} />
            <stop offset="1" stopColor="#ffc873" stopOpacity="0" />
          </radialGradient>
          {/* What the light shows of the ground. */}
          <g id={`${id}-far-lit`}>
            {faceted(hills, farShades, on, horizon + 2)}
            {farShore(on)}
          </g>
          <g id={`${id}-glints`}>
            <path
              d={scatter(width / (9 * k), width)
                .map((x, i) => {
                  const at = chance(i + 9);
                  return `M${n(x)} ${n(horizon + 3 + lake * 1.2 * at)}h${n((5 + 30 * chance(i + 4)) * (0.5 + at))}`;
                })
                .join("")}
              stroke={air.mist}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity=".5"
            />
          </g>
          <g id={`${id}-bank-lit`}>
            {slopes.map((slope, i) => (
              <g key={i}>
                {faceted(slope, grass[i]!, on, H)}
                <path d={`M${slope.edge}`} fill="none" stroke={on(bright(paints.grass[0]!, 0.5))} strokeWidth={1.2 + i * 0.3} opacity=".7" />
                {i > 0 && (
                  <>
                    <path d={hedges(FOLDS[i]!, i - 1)} fill={on(shaded(paints.bushes, 0.16))} />
                    <path d={hedges(FOLDS[i]!, i - 1, true)} fill={on(bright(paints.bushes, 0.24))} />
                  </>
                )}
              </g>
            ))}
            <path
              d={scatter(width / (8 * k), width)
                .map((x, i) => {
                  const y = fold(0.03 + 0.95 * chance(i + 2), x);
                  const s = sizeAt(y) * 1.2;
                  return `M${n(x - s)} ${n(y)}l${n(-1.6 * s)} ${n(-5 * s)} ${n(2.4 * s)} ${n(3 * s)} ${n(0.8 * s)} ${n(-5 * s)} ${n(1.2 * s)} ${n(5 * s)} ${n(2.4 * s)} ${n(-2.6 * s)} ${n(-1.8 * s)} ${n(4.6 * s)}z`;
                })
                .join("")}
              fill={on(mix(paints.grass[2]!, paints.bushes, 0.5))}
              opacity=".7"
            />
            {snow > 0 && snow < 1 && <path d={patches} fill={on("#ffffff")} opacity=".75" />}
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
                  fill={on(color)}
                  opacity=".9"
                />
              )),
            )}
            <path d={path} fill={on(paints.path)} />
            <path d={path} fill="none" stroke={on(bright(paints.path, 0.5))} strokeWidth="1.4" opacity=".7" />
            {streams.map((d, i) => (
              <path key={i} d={d} fill={on(mix(paints.water[0]!, paints.water[1]!, 0.45))} stroke={on(bright(paints.water[0]!))} strokeWidth="1.4" />
            ))}
          </g>
        </defs>
      </svg>
      {shareOf(time, "autumn") > 0.5 && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          <radialGradient id={`${id}-haze`}>
            <stop stopColor={air.mist} stopOpacity=".62" />
            <stop offset="1" stopColor={air.mist} stopOpacity="0" />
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
                <Geese x={x} y={horizon - 62 * k} half={W / 2} k={0.85 * k} color={air.ink} />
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
          <stop stopColor={air.mist} stopOpacity=".5" />
          <stop offset="1" stopColor={air.mist} stopOpacity="0" />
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
                heron={flight ? { tone: plumageIn(thingTone(look, thing.depth)), to: flight } : undefined}
              />
            </g>
          );
        })}
      </svg>
      {shareOf(time, "spring") > 0.5 && comesOn(today, "swallows", 0.5) && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          {views.map((x) => (
            <g key={x} {...moves(x, W * 0.4)}>
              <Swallows x={x - W * 0.12} y={horizon - 6 * k} w={W * 0.24} h={34 * k} k={2.2 * k} color={air.ink} />
            </g>
          ))}
        </svg>
      )}
      {light === "night" && shareOf(time, "summer") > 0.5 && (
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

/** What stands on the hill, another thing in front of each constellation. */
function Landmark({ kind, tone }: { kind: number; tone: Tone }) {
  const [wood, beam, metal, brass] = ["#b27c52", "#7a4f3a", "#7288b4", "#e2b04a"] as const;
  if (kind === 0)
    return (
      // the telescope, on its three legs, and the bench
      <>
        <path d="M0-52L-20 4M0-52L19 5M0-52L3 8M-11-20H12" fill="none" stroke={tone(beam)} strokeWidth="4" strokeLinecap="round" />
        <path d="M-34-37L-31-29 47-68 41-80z" fill={tone(shaded(metal, 0.2))} />
        <path d="M-34-37L-32.5-33 44-74 41-80z" fill={tone(bright(metal))} />
        <path d="M41-83L50-65 59-70 50-88zM-43-33L-34-28-30-34-37-40z" fill={tone(brass)} />
        <path d="M45.5-74L50-65 59-70 54.5-79z" fill={tone(shaded(brass))} />
        <circle cy="-54" r="6" fill={tone(brass)} />
        <path d="M-98 6V-44M-58 6V-44" stroke={tone(beam)} strokeWidth="5" />
        <path d="M-104-22H-52M-104-14H-52M-104-34H-52M-104-42H-52" stroke={tone(wood)} strokeWidth="5.4" />
        <path d="M-104-24H-52M-104-36H-52M-104-44H-52" stroke={tone(bright(wood))} strokeWidth="1.4" />
      </>
    );
  if (kind === 1)
    return (
      // old posts and their wire
      <>
        <path
          d="M-110-26L-84-25-57-36-28-28-3-38 30-26 61-26 95-13 130 4M-110-10L-84-9-58-20-28-12-2-20 30-9 60-10"
          fill="none"
          stroke={tone(shaded(beam))}
          strokeWidth="1.7"
        />
        <path d="M-60 10L-56-46M0 14L-3-50M58 30L61-36" stroke={tone(beam)} strokeWidth="8" />
        <path d="M-62 10L-58-46M-2 14L-5-50M56 30L59-36" stroke={tone(wood)} strokeWidth="4" />
      </>
    );
  if (kind === 2) {
    const umbels = ([
      [-30, 78, -8],
      [-6, 104, 6],
      [20, 70, 12],
      [40, 50, 10],
    ] as const).map(([x, h, lean]) => ({ x, tx: x + lean, ty: -h }));
    return (
      // tall umbels
      <>
        <path
          d={umbels.map(({ x, tx, ty }) => `M${x} 12L${x} ${ty / 2} ${tx} ${ty}${[-14, -5, 5, 15].map((d) => `M${tx} ${ty}L${tx + d} ${ty - 10}`).join("")}`).join("")}
          fill="none"
          stroke={tone("#5f9e62")}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={umbels.flatMap(({ tx, ty }) => [-14, -5, 5, 15].map((d) => `M${tx + d - 5} ${ty - 9}l2-5 6 0 2 5z`)).join("")}
          fill={tone("#fbf3ea")}
        />
      </>
    );
  }
  const shades = crownShades([shaded("#b8b2be", 0.5), "#b8b2be", "#f0edf2"]);
  return crown(-3, 0, 62, 38, 11, 9).map((d, i) => d && <path key={i} d={d} fill={tone(shades[i]!)} />); // a big stone
}

/** Your lantern, by the telescope: it needs no star, so that the valley is never quite dark. By day, it is out. */
const Lantern = ({ glow, isOn, tone }: { glow: string; isOn: boolean; tone: Tone }) => (
  <>
    {isOn && <circle cy="-9" r="58" fill={`url(#${glow})`} />}
    <path d="M-5-17L-3-25H3L5-17" fill="none" stroke={tone("#7a4f3a")} strokeWidth="1.8" />
    <path d="M-5-17H5L6.5 0H-6.5z" fill={tone("#7a4f3a")} />
    <path d="M-3.5-14.5H3.5L4.5-3H-4.5z" fill={isOn ? "#ffe2a0" : tone("#cfdbe8")} />
    <path d="M0-14.5V-3" stroke={tone("#7a4f3a")} />
  </>
);

/** The hill you stand on, under the words, in front of every view. `period`: from the hill of one constellation to the next. */
export const Hill = memo(function Hill({ size, index, period, look, today }: HillProps) {
  if (!hasRoom(size)) return null;
  const { w: W, h: H } = size;
  const { time, light } = look;
  const { high, low } = hillIn(look);
  const paints = paintsIn(time);
  const [on, tone, air] = [groundTone(light), thingTone(look, 1), airIn(light)];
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
      const w = 1 + tall * 0.05;
      return `M${n(x - w)} ${n(y)}L${n(x + bend)} ${n(y - tall)} ${n(x + w)} ${n(y)} ${n(x)} ${n(y + 5 + tall * 0.3)}z`;
    }).join("");
  const { spot, small } = spotOf(size);
  const lamp = spot - 37 * small; // between the bench and the telescope
  const slope = skin({
    width: full,
    cell: phone ? 60 : 92,
    rows: [0, 0.05, 0.13, 0.23, 0.35, 0.49, 0.65, 0.82, 1],
    at: (t, x) => edge(x) + (deep - Math.min(edge(x), H)) * t,
    seed: seed + 2100,
    fall: 0.5,
  });
  const shades = shadesOf(low, high);
  /** The grass on it, from the light one to the one in the shade. */
  const green = (t: number) => (light === "day" ? mix(paints.grass[1]!, mix(paints.grass[2]!, "#3f6f66", 0.3), t) : mix(mix("#37447a", paints.grass[2]!, 0.16), low, t));
  return (
    <svg className="tn-hill" style={{ left: index * period - pad }} width={full} height={deep} aria-hidden="true">
      <defs>
        <radialGradient id={`tn-glow-${id}`}>
          <stop stopColor="#ffdc96" stopOpacity=".55" />
          <stop offset=".3" stopColor="#ffcf80" stopOpacity=".16" />
          <stop offset="1" stopColor="#ffcf80" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={`translate(${n(pad + spot)} ${n(crest(size, spot) + 2)}) scale(${small})`}>
        <Landmark kind={index % 4} tone={tone} />
        {index === 0 && comesOn(today, "cat", 0.15) && (
          <g className="tn-wild" transform="translate(-72 -46)">
            <Cat ink={air.ink} rim={light === "day" ? "#8f84ad" : "#7d76b0"} />
          </g>
        )}
      </g>
      <path
        d={blades(full / (6 + 9 * snow), (i) => {
          const x = chance(i * 3.7 + seed) * full;
          return { x, y: edge(x), tall: (6 + 17 * chance(i + 5) ** 2) * (phone ? 0.6 : 1) };
        })}
        fill={green(0.35)}
      />
      <path d={`M${slope.edge}V${deep}H0z`} fill={shades[Math.floor(SHADES / 3)]} />
      {slope.paths.map((d, i) => (
        <path key={i} d={d} fill={shades[i]} />
      ))}
      <path d={`M${slope.edge}`} fill="none" stroke={snow > 0 ? on(mix(high, "#ffffff", snow)) : high} strokeWidth={1.4 + 3 * snow} strokeLinejoin="round" />
      <g transform={`translate(${n(pad + lamp)} ${n(crest(size, lamp) + 3)}) scale(${small})`}>
        <Lantern glow={`tn-glow-${id}`} isOn={light === "night"} tone={tone} />
      </g>
      {/* The slope is thick with grass where no word is written. */}
      {!phone &&
        [0, 1, 2].map((row) => (
          <path
            key={row}
            fill={green(0.2 + row * 0.3)}
            d={blades(full / 9, (i) => {
              // Shorter and shorter towards the words.
              const from = chance(i * 2.9 + seed + row * 31) ** 0.7;
              const x = pad + W * (0.63 + 0.44 * from);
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
