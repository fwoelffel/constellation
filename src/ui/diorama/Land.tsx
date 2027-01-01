// The valley under the sky: pictures of the ground, and on it a picture of what each star brings. All of it is always there: in the dark by night, where each lit star shows the part under it, and in pencil by day, where each gives its colours to what it brings.
import { memo, type CSSProperties } from "react";
import type { GoalId } from "@/domain/goal";
import { chance, seedOf } from "@/ui/chance";
import type { Company } from "@/ui/company";
import { isByWater } from "@/ui/found";
import { crest, isPhone, voiceTop } from "@/ui/layout";
import { Life, type Lamps } from "@/ui/Life";
import { Firefly, Geese, Mist, Swallows } from "@/ui/Nature";
import { Turning } from "@/ui/Scene";
import { comesOn, ownSeason, shareOf } from "@/ui/season";
import { ALL, isFrozenIn, POOL, spotOf, useLights, valleyOf, type Ground, type LandProps, type Thing } from "@/ui/valley";
import { useSpare } from "./pace";
import { isRainy } from "./Weather";
import { AFLOAT, CLEARING, GROUNDS, groundsOf, isWooded, nameOf, placeOf, sheetOf, shoreAt, SLOTS, STAGE, STANDS, urlOf, useLoaded, type GroundName, type Slot } from "./pictures";
import { roomOn, type Painted } from "./room";

/** For the paths: a tenth of a pixel is enough. */
const n = (value: number) => value.toFixed(1);
/** How long the light of a star takes to spread on the ground, in ms. */
const DAWN = 2800;
/** How wide a mask is, in px: Safari paints all of it, even out of view. A round number, for no seam to show between two when zoomed. */
const STRIP = 400;

/** The windows of the homes, from their foot, at ten units a metre. */
const LAMPS: Lamps = {
  house: [[-18, -21, 11, 12]],
  mill: [[-7, -18, 14, 18]],
  farm: [[-18, -21, 11, 12]],
  observatory: [[-9, -20, 13, 20]],
  cottage: [[-24, -22, 11, 11]],
};
const CHIMNEYS = { house: [18, -93], cottage: [6, -93], farm: [6, -94] } as const;
const CROWNS = { oak: [36, -108, -60], orchard: [58, -58, -34], birches: [40, -84, -46], poplars: [46, -86, -30], willow: [28, -72, -20] } as const;

/** A thing cut out of a sheet, its foot at 0, at ten units a metre. */
function Cut({ sheet, name }: { sheet: string; name: string }) {
  const place = placeOf(sheet, name);
  if (!place) return null;
  const [x, y, w, h, footX, footY, metre] = place.box;
  const f = 10 / metre;
  return (
    <svg x={n(-footX * f)} y={n(-footY * f)} width={n(w * f)} height={n(h * f)} viewBox={`${x} ${y} ${w} ${h}`}>
      <image href={urlOf(sheet)} width={place.size[0]} height={place.size[1]} />
    </svg>
  );
}
/** How far the meadow goes under the horizon, on the stage: on a phone, nothing is drawn further down. */
const MEADOW = GROUNDS.meadow.y + GROUNDS.meadow.h - STAGE.horizon;

export const Land = memo(function Land(props: LandProps) {
  const { plan, sky, today, look, reveal } = props;
  const spare = useSpare();
  const { isNew, ground, shareLit, delay, flags } = useLights(props);
  const { time, light } = look;
  const { size, width, horizon, scale: k, whole } = plan;
  const { w: W, h: H } = size;
  const phone = isPhone(size);
  const isDay = light === "day";
  const id = `${whole ? "tn-whole" : "tn-near"}-${light}-${time}`; // two of them are there at once while one fades
  const depth = H - horizon;
  /** How large the stage is on this page. */
  const s = phone ? (whole ? Math.max(0.7, (voiceTop(size, false) - horizon) / MEADOW) : 1) : depth / STAGE.deep;
  const down = (y: number) => horizon + (y - STAGE.horizon) * s;
  /** On a phone, the near bank goes higher over the lake: the words leave it little room. */
  const rise = phone && !whole ? 18 : 0;
  /** Where the meadow starts, from each of these places on: it goes with the glen that comes next, for their banks to meet. */
  const starts = [{ from: 0, start: phone || !whole ? 0 : W - STAGE.width * s }];
  const alongMeadow = (x: number) => (x - (starts.findLast(({ from }) => x >= from) ?? starts[0]!).start) / s;
  const shore = (x: number) => down(shoreAt(alongMeadow(x))) - rise;
  const fold = (t: number, x: number) => shore(x) * (1 - t) + H * t;
  /** As the stage is seen from 27 m, but for its far banks, which are higher than the lake and so nearer. */
  const sizeAt = (y: number) => {
    const at = Math.max(0, y - horizon) / s;
    return s * Math.max((at / 270) * (1 + 0.45 * Math.max(0, 1 - at / 258)), 0.42 + at / 770);
  };

  /** The glens, by the place of their left edge: where a home stands in the open, and at the right of the whole valley. */
  const glens: number[] = [];
  const settle = (thing: Thing, [u, y, metre]: Slot, left: number): Thing => ({ ...thing, x: left + (u - GROUNDS.glen.x) * s, y: down(y), k: (metre * s) / 10, depth: (y - STAGE.horizon) / STAGE.deep });
  /** What can still be seen there above the hill and the bench, which is there on one side of the hill in four, for a thing of this constellation. */
  const lowAt = (x: number, stop: number) => {
    const seen = whole ? x : x - plan.stops[stop]!.centre + W / 2;
    const { spot, small } = spotOf(size);
    const isBehindBench = (whole || plan.stops[stop]!.hill % 4 === 0) && seen > spot - 125 * small && seen < spot + 80 * small;
    return Math.min(H - 14, crest(size, seen) - (isBehindBench ? 70 * small : 6));
  };
  /** Up on the strip of land above the hill, and the bench, of the first evening view: the whole valley is planned for a lower hill. */
  const lift = (thing: Thing): Thing => {
    const x = whole ? thing.x : thing.x - plan.stops[thing.stop]!.centre + W / 2;
    const [top, low, planned] = [shore(thing.x), lowAt(thing.x, thing.stop), Math.max(thing.y, Math.min(H - 14, crest(size, x, whole) - 8))];
    if (thing.y <= top || low >= planned) return thing;
    const y = top + (thing.y - top) * Math.max(0.12, (low - top) / (planned - top));
    return { ...thing, y, k: (thing.k * sizeAt(y)) / sizeAt(thing.y), depth: (y - horizon) / depth };
  };
  /** Whether a tree of the ground is before the lake there. */
  const isHidden = (x: number) => {
    const left = glens.find((one) => x > one + 80 * s && x < one + 680 * s);
    return left === undefined ? isWooded("meadow", alongMeadow(x)) : isWooded("glen", (x - left) / s + GROUNDS.glen.x);
  };
  /** What the pictures of the ground show, once it is known where they are. */
  const paint = (meadow: readonly (readonly number[])[], glen: readonly (readonly number[])[]): Painted[] => {
    const at = (left: number) => ([u, y, half, high]: readonly number[]): Painted => ({ x: left + u! * s, y: down(y!) - rise, half: half! * s, high: high! * s });
    const w = GROUNDS.meadow.w * s;
    return [
      ...starts.flatMap(({ from, start }, i) => {
        const to = starts[i + 1]?.from ?? width;
        const first = Math.floor((from - start) / w);
        return Array.from({ length: Math.floor((to - start) / w) - first + 1 }, (_, j) => start + (first + j) * w)
          .flatMap((left) => meadow.map(at(left)))
          .filter(({ x }) => x >= from && x < to && !glens.some((left) => x > left + 105 * s && x < left + 660 * s));
      }),
      ...glens.flatMap((left) => glen.map(at(left - GROUNDS.glen.x * s))),
    ];
  };
  /** The valley with its streams, once `arrange` is done. */
  let room!: ReturnType<typeof roomOn>;
  /** Puts these where the ground keeps a place for them, if they fit, then finds room for the others: first what has to be by the water, then the widest. */
  const settleAll = (all: readonly Thing[], wanted: (thing: Thing) => Thing, fixed: ReadonlyMap<Thing, Thing> = new Map()): readonly Thing[] => {
    room = roomOn(
      {
        s,
        up: (y) => STAGE.horizon + (y + rise - horizon) / s,
        down: (y) => down(y) - rise,
        shore,
        sizeAt,
        low: lowAt,
        sides: (stop) => (whole ? [2, W - 2] : [plan.stops[stop]!.x0 + 2, plan.stops[stop]!.x0 + plan.stops[stop]!.w - 2]),
        painted: paint(STANDS.meadow, STANDS.glen),
        afloat: paint(AFLOAT, []),
      },
      glens.map((left) => ({ ground: "glen", left: left - GROUNDS.glen.x * s })),
    );
    const found = new Map([...fixed].filter(([, thing]) => room.keep(thing)));
    const rankOf = ({ kind }: Thing) => (kind === "bridge" ? 0 : isByWater(kind) ? 1 : LAMPS[kind] ? 2 : 3);
    for (const thing of all.filter((one) => !found.has(one)).toSorted((a, b) => rankOf(a) - rankOf(b))) found.set(thing, room.place(fixed.get(thing) ?? wanted(thing), fixed.get(thing)?.y));
    return all.map((thing) => found.get(thing)!);
  };
  const clearings = (host: Thing) =>
    glens
      .map((left) => ({ x: left + (CLEARING[0] - GROUNDS.glen.x) * s, y: down(CLEARING[1]), k: (CLEARING[2] * s) / 10 }))
      .filter(({ x }) => (whole ? Math.abs(x - host.x) < 340 * s : Math.abs(x - plan.stops[host.stop]!.centre) < W / 2));
  const isRain = isRainy(today, look);
  const isOut = (who: Company) => !isRain || who === "walkers" || who === "passer";
  /** The glen is full of trees and fences, but for its clearing. */
  const isRough = ({ x }: { x: number }) => glens.some((left) => x > left + 100 * s && x < left + GROUNDS.glen.w * s);
  const arrange: Ground["arrange"] = (all) => {
    if (phone) {
      // The meadow starts where most of what stands by the water finds the lake.
      const bay = STAGE.horizon + (crest(size, W / 2) - 28 + rise - horizon) / s; // no deeper, or the hill would hide the ground
      const wet = all.filter(({ kind }) => isByWater(kind));
      const startOf = (start: number) => wet.reduce((sum, { x }) => sum + (isWooded("meadow", (x - start) / s) ? 40 : 0) - Math.min(shoreAt((x - start) / s), bay), 0);
      const start = Array.from({ length: 60 }, (_, i) => -30 * i * s).reduce((best, one) => (startOf(one) < startOf(best) ? one : best), 0);
      const before = all.map(({ x }) => shore(x));
      starts[0] = { from: 0, start };
      return settleAll(
        all.map((thing, i) => ({ ...thing, y: thing.y + shore(thing.x) - before[i]! })),
        lift,
      );
    }
    if (!whole) {
      const lefts = new Map(all.filter(({ isHome }) => isHome).map((home) => [home.stop, home.x - (SLOTS.home[0] - GROUNDS.glen.x) * s]));
      glens.push(...lefts.values());
      const before = all.map(({ x }) => shore(x));
      glens.forEach((left, i) => (starts[i] = { from: i === 0 ? 0 : glens[i - 1]! + GROUNDS.glen.w * s * 0.55, start: left - GROUNDS.glen.x * s }));
      const turned = new Map(all.map(({ key, x }, i) => [key, shore(x) - before[i]!])); // the bank is no longer the one they were placed on
      return settleAll(
        all,
        (thing) => lift({ ...thing, y: thing.y + turned.get(thing.key)! }),
        new Map(all.filter(({ isHome }) => isHome).map((home) => [home, settle(home, SLOTS.home, lefts.get(home.stop)!)])),
      );
    }
    const left = W - (STAGE.width - GROUNDS.glen.x) * s;
    glens.push(left);
    const homes = all.filter(({ kind, x }) => LAMPS[kind] && x > left).toSorted((a, b) => b.x - a.x);
    const slots = [SLOTS.near, SLOTS.home, SLOTS.mid, SLOTS.far];
    return settleAll(all, lift, new Map(homes.slice(0, slots.length).map((home, i) => [home, settle(home, slots[i]!, left)])));
  };
  const afloat = () => (isFrozenIn(time) ? [] : paint(AFLOAT, []));
  const { things, company, homes, views, isBehind, flightOf, moves, isFrozen } = valleyOf(props, { shore, lake: down(STAGE.lake), isHidden, fold, sizeAt, lamps: LAMPS, glow: `url(#${id}-lamp)`, arrange, clearings, isRough, isTaken: (at) => room.isTaken(at), afloat, isOut });
  const brooks = room.streams.filter(({ ground: kind }) => kind === "brook").map(({ left }) => left + GROUNDS.brook.x * s);

  /** Places drawn at random, the same at each drawing. */
  const scatter = (count: number, w: number) => Array.from({ length: Math.round(count) }, (_, i) => chance(i * 3.7 + count) * w);

  /** A ground at each of these places. */
  const picture = (name: GroundName, lefts: readonly number[], state = "") => {
    const { y, w, h } = GROUNDS[name];
    return groundsOf(`${name}${state}`, look).map(({ url, share }) => (
      <g key={url} opacity={share}>
        {lefts.map((x) => (
          <image key={x} href={url} x={Math.round(x)} y={n(down(y) - (name === "far" ? 0 : rise))} width={Math.ceil(w * s) + 1} height={n(h * s)} preserveAspectRatio="none" />
        ))}
      </g>
    ));
  };
  const top = down(GROUNDS.far.y);
  const shores = Array.from({ length: Math.ceil(width / (GROUNDS.far.w * s)) }, (_, i) => i * GROUNDS.far.w * s);
  const bank = (state = "") => (
    <>
      {starts.map(({ from, start }, i) => {
        const [to, w] = [starts[i + 1]?.from ?? width, GROUNDS.meadow.w * s];
        const first = Math.floor((from - start) / w);
        const lefts = Array.from({ length: Math.floor((to - start) / w) - first + 1 }, (_, j) => start + (first + j) * w);
        return (
          <svg key={from} x={from} y={top} width={to - from} height={H - top} viewBox={`${from} ${top} ${to - from} ${H - top}`}>
            {picture("meadow", lefts, state)}
          </svg>
        );
      })}
      {picture("glen", glens, state)}
      {/* A brook starts at the edge of the lake. */}
      <g clipPath={`url(#${id}-land)`}>{picture("brook", brooks, state)}</g>
    </>
  );

  const strips = Array.from({ length: Math.ceil(width / STRIP) }, (_, i) => i);
  // Under every lit star, a wide and soft pool where the light shows. With all of them lit, nothing is left in the dark.
  const masks = (name: string, by: string, at: (thing: Thing) => { cx: number; cy: number; rx: number; ry: number }) => {
    if (by === ALL) return null;
    const shown = new Set(JSON.parse(by) as GoalId[]);
    const part = shareLit(shown.size);
    const pools = things.filter(({ goal }) => shown.has(goal.id)).map((thing) => ({ key: thing.key, ...at(thing) }));
    return strips.map((i) => {
      const strip = { x: i * STRIP, y: top, width: STRIP, height: H - top };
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
  const masked = (drawing: string, name: string, by: string) =>
    by === ALL ? <use href={`#${id}-${drawing}`} /> : strips.map((i) => <use key={i} href={`#${id}-${drawing}`} mask={`url(#${name}-${i})`} />);

  const stand = (some: readonly Thing[]) =>
    some
      .toSorted((a, b) => a.y - b.y)
      .map((thing) => {
        const { key, goal, x, y, kind, k: scale } = thing;
        const season = ownSeason(time, seedOf(goal.id));
        const [sheet, name] = [sheetOf(season, light), nameOf(kind, season)];
        const lamp = !isDay && placeOf(sheet, `${name}-on`);
        const heron = kind === "reeds" && season !== "winter" && flightOf(thing) === null;
        return (
          <g
            key={key}
            className="tn-find"
            {...flags(goal)}
            data-shown={!!reveal || undefined}
            {...(isBehind(thing) && isNew(goal) && { "data-tonight": true })} // it may just have come here, which would light it at once
            style={{ ...delay(goal), transform: `translate(${n(x)}px, ${n(y)}px) scale(${scale.toFixed(3)})` }}
          >
            <g className={isDay ? "tn-waits tn-sketch" : "tn-waits"}>
              <Cut sheet={`waiting-${light}`} name={kind} />
              {kind === "mill" && <Cut sheet={`waiting-${light}`} name="sails" />}
            </g>
            <g className="tn-shown">
              <Cut sheet={sheet} name={name} />
              {heron && (
                <g transform="translate(14 1)">
                  <Cut sheet={sheet} name="heron" />
                </g>
              )}
            </g>
            {lamp && (
              <g className="tn-lamp">
                <Cut sheet={sheet} name={`${name}-on`} />
              </g>
            )}
          </g>
        );
      });

  const grounds = ["far", "meadow", ...(glens.length > 0 ? ["glen"] : []), ...(brooks.length > 0 ? ["brook"] : [])];
  const hasGround = useLoaded([...grounds, ...(ground === ALL ? [] : grounds.map((name) => `${name}-dark`))].flatMap((name) => groundsOf(name, look).map(({ url }) => url)));
  const hasThings = useLoaded([
    urlOf(`waiting-${light}`),
    ...[...new Set(sky.map(({ id: star }) => sheetOf(ownSeason(time, seedOf(star)), light)))].map(urlOf),
  ]);

  return (
    <div className="tn-stage" data-ground={hasGround || undefined} data-there={(hasGround && hasThings) || undefined}>
      <div className="tn-layer tn-ground">
        <Turning of={ground} fade={DAWN}>
          {(by, turn) => {
            const [far, near] = [`${id}-far-mask-${turn}`, `${id}-bank-mask-${turn}`];
            return (
              <svg style={{ position: "absolute", top }} width={width} height={H - top} viewBox={`0 ${top} ${width} ${H - top}`} aria-hidden="true">
                <defs>
                  <clipPath id={`${id}-land`}>
                    {brooks.map((left) => (
                      <path key={left} d={`M${n(left)} ${H}${Array.from({ length: 33 }, (_, i) => left + (i * GROUNDS.brook.w * s) / 32).map((x) => `L${n(x)} ${n(shore(x))}`).join("")}V${H}z`} />
                    ))}
                  </clipPath>
                  {masks(far, by, ({ goal }) => ({ cx: plan.xs.get(goal.id)!, cy: horizon + 20 * k, rx: (whole ? 170 : 270) * k, ry: 150 * k }))}
                  {masks(near, by, (thing) => ({ cx: thing.x, cy: thing.y - POOL.up * thing.k, rx: POOL.rx * thing.k * 1.5, ry: POOL.ry * thing.k * 1.5 }))}
                  <g id={`${id}-far`}>{picture("far", shores)}</g>
                  <g id={`${id}-bank`}>{bank()}</g>
                </defs>
                {by !== ALL && picture("far", shores, "-dark")}
                {masked("far", far, by)}
                {by !== ALL && bank("-dark")}
                {masked("bank", near, by)}
              </svg>
            );
          }}
        </Turning>
      </div>
      <svg className="tn-layer" data-frozen={isFrozen || undefined} width={width} height={down(570)} aria-hidden="true">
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
              {Array.from({ length: isHidden(plan.xs.get(goal.id)!) ? 0 : 8 }, (_, i) => {
                const y = down(524) + (30 * s * (i + 0.3) ** 1.15) / 8;
                if (y > shore(plan.xs.get(goal.id)!) - 2 * s) return null; // the bank of a phone is higher
                return (
                  <ellipse
                    key={i}
                    cx={(chance(seedOf(goal.id) + i * 3) - 0.5) * 6 * k}
                    cy={y}
                    rx={(2.6 + i * 1.5 + chance(seedOf(goal.id) + i) * 6) * k * (isMain ? 1.9 : 1)}
                    ry={0.9 + i * 0.12}
                    style={{ "--tn-turn": i } as CSSProperties}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <svg className="tn-layer" width={0} height={0} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-pool`}>
            <stop stopColor="#fff" />
            <stop offset=".42" stopColor="#fff" stopOpacity=".78" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-lamp`}>
            <stop stopColor="#ffdc96" stopOpacity=".85" />
            <stop offset=".3" stopColor="#ffcf80" stopOpacity=".3" />
            <stop offset="1" stopColor="#ffcf80" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
      {(shareOf(time, "autumn") > 0.5 || isRain || (!isDay && shareOf(time, "summer") > 0.5)) && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          <radialGradient id={`${id}-haze`}>
            <stop stopColor={isDay ? "#fffaf0" : "#8fbcbc"} stopOpacity={isDay ? 0.62 : 0.34} />
            <stop offset="1" stopColor={isDay ? "#fffaf0" : "#8fbcbc"} stopOpacity="0" />
          </radialGradient>
          {(isRain || comesOn(today, "mist", 0.5)) &&
            scatter(width / (170 * k), width).map((x, i) => (
              <g key={i} {...moves(x, 340 * k)}>
                <Mist i={i} x={x} y={down(524 + 26 * chance(i * 5 + 1))} k={k} fill={`url(#${id}-haze)`} />
              </g>
            ))}
          {shareOf(time, "autumn") > 0.5 && comesOn(today, "geese", 0.25) &&
            views.map((x) => (
              <g key={x} {...moves(x, W)}>
                <Geese x={x} y={horizon - 62 * k} half={W / 2} k={1.15 * k} color={isDay ? "#40564f" : "#06181b"} />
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
      </svg>
      {/* The sails turn on their own layer, for nothing to be painted again. */}
      <div className="tn-layer" aria-hidden="true">
        {things.map(({ key, goal, kind, x, y, k: scale }) => {
          const sheet = sheetOf(ownSeason(time, seedOf(goal.id)), light);
          const sails = kind === "mill" && placeOf(sheet, "sails");
          if (!sails) return null;
          const [left, high, w, h, footX, footY, metre] = sails.box;
          const f = (10 * scale) / metre;
          return (
            <div key={key} className="tn-sails" {...flags(goal)} data-shown={!!reveal || undefined} {...moves(x, 180 * scale)} style={{ ...delay(goal), left: x - footX * f, top: y - footY * f, width: w * f, height: h * f }}>
              <i style={{ background: `url("${urlOf(sheet)}") ${-left * f}px ${-high * f}px / ${sails.size[0] * f}px auto` }} />
            </div>
          );
        })}
      </div>
      {/* Apart from the valley, which would be painted again with each leaf. */}
      <svg className="tn-layer tn-life" data-spare={spare} width={width} height={H} aria-hidden="true">
        <radialGradient id={`${id}-smoke`}>
          <stop stopColor={isDay ? "#ffffff" : "#b9d3cf"} stopOpacity={isDay ? 0.95 : 0.6} />
          <stop offset="1" stopColor={isDay ? "#ffffff" : "#b9d3cf"} stopOpacity="0" />
        </radialGradient>
        {things.map((thing, i) => {
          const { key, goal, x, y, kind, k: scale } = thing;
          const flight = flightOf(thing);
          const season = ownSeason(time, seedOf(goal.id));
          const at = { ...delay(goal), transform: `translate(${n(x)}px, ${n(y)}px) scale(${scale.toFixed(3)})` };
          return (
            <g key={key}>
              <g className="tn-alive" {...flags(goal)} {...moves(x, flight ? Math.abs(flight.x) * scale : 180 * scale)} style={at}>
                <Life
                  id={`${id}-window-${i}`}
                  kind={kind}
                  seed={seedOf(goal.id)}
                  season={season}
                  isFar={whole}
                  isHome={homes.has(key)}
                  smoke={`url(#${id}-smoke)`}
                  lamps={LAMPS}
                  chimneys={CHIMNEYS}
                  crowns={CROWNS}
                  heron={flight ? { tone: { wood: "#5b4636", pale: isDay ? "#e6ebec" : "#9db6bb", shade: isDay ? "#7d96a3" : "#4c6a74" }, to: flight } : undefined}
                />
              </g>
            </g>
          );
        })}
      </svg>
      {shareOf(time, "spring") > 0.5 && comesOn(today, "swallows", 0.5) && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          {views.map((x) => (
            <g key={x} {...moves(x, W * 0.4)}>
              <Swallows x={x - W * 0.12} y={horizon - 6 * k} w={W * 0.24} h={34 * k} k={(whole ? 3.4 : 2.6) * k} color={isDay ? "#40564f" : "#06181b"} />
            </g>
          ))}
        </svg>
      )}
      {!isDay && shareOf(time, "summer") > 0.5 && (
        <svg className="tn-layer tn-wild" width={width} height={H} aria-hidden="true">
          <radialGradient id={`${id}-firefly`}>
            <stop stopColor="#f3ffa6" />
            <stop offset=".17" stopColor="#ecff86" stopOpacity=".9" />
            <stop offset=".26" stopColor="#d8f57a" stopOpacity=".3" />
            <stop offset="1" stopColor="#cdf082" stopOpacity="0" />
          </radialGradient>
          {scatter(Math.min(160, width / (12 * k)) * [1, 0.33, 0][spare]!, width).map((x, i) => {
            const y = fold(0.05 + 0.6 * chance(i * 5 + 3) ** 2, x);
            const scale = Math.max(0.5, sizeAt(y));
            return (
              <g key={i} {...moves(x, 30 * scale)}>
                <Firefly i={i} x={x} y={y - 6 * scale} k={scale} glow={`url(#${id}-firefly)`} />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
});
