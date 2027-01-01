// The hill you stand on, under the words, in front of every view: its grass, bent along the edge, and what stands there. Drawn once, on a canvas of its own.
import { memo, useEffect, useRef } from "react";
import type { IsoDate } from "@/domain/goal";
import { crest, hasRoom, isPhone, liftOf, voiceTop, type Size } from "@/ui/layout";
import { Cat } from "@/ui/Nature";
import { between, comesOn, type Look } from "@/ui/season";
import { spotOf } from "@/ui/valley";
import { isRainy } from "./Weather";
import { useSpare } from "./pace";
import { hillIn, washIn } from "./palette";
import { groundsOf, placeOf, sheetOf, urlOf } from "./pictures";

/** The grass on its picture, two pixels for one of the page: it goes round, and its edge is this far under its top. */
const GRASS = { w: 720, h: 300, edge: 18, row: 225 };
/** What stands on each hill in turn, and how far from the lantern's side, in px. */
const LANDMARKS = [
  [["bench", -105], ["scope", 0]],
  [["posts", -90]],
  [["umbels", -20]],
  [["boulder", -10]],
] as const;
/** How much there is above the edge for them, in px. */
const TALL = 135;

/** Safari takes over half a second to draw the grass of one hill, column after column, from an image, and some milliseconds from a bitmap. */
const bitmapOf = async (src: string) => {
  const image = Object.assign(new Image(), { src });
  await image.decode();
  return createImageBitmap(image);
};
/** Those of the last look, which every hill shares. */
let kept: Readonly<{ key: string; all: Promise<ImageBitmap[]> }> | undefined;
const pictures = (urls: readonly string[]) => {
  const key = urls.join(" ");
  if (kept?.key === key) return kept.all;
  const all = Promise.all(urls.map(bitmapOf));
  const mine = (kept = { key, all });
  all.catch(() => kept === mine && (kept = undefined)); // the next hill tries again
  return all;
};
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

type Drawing = Readonly<{ size: Size; index: number; look: Look; isRain: boolean; pad: number; top: number; scale: number }>;
function draw(pen: CanvasRenderingContext2D, { size, index, look, isRain, pad, top, scale }: Drawing, grass: readonly ImageBitmap[], sheet: ImageBitmap | null) {
  const { w: W } = size;
  const H = size.h + liftOf(size);
  const [full, phone] = [W + 2 * pad, isPhone(size)];
  const edge = (x: number) => crest(size, x - pad);
  pen.setTransform(scale, 0, 0, scale, 0, -top * scale);
  pen.clearRect(0, top, full, H - top);

  const { spot, small } = spotOf(size);
  if (sheet) {
    const name = sheetOf(between(look.time)[0], look.light);
    for (const [what, aside] of [...LANDMARKS[index % LANDMARKS.length]!, ["lantern", -50] as const]) {
      const at = pad + spot + aside * small;
      const [x, y, w, h, footX, footY, metre] = (placeOf(name, look.light === "night" ? `${what}-on` : what) ?? placeOf(name, what))!.box;
      const f = (80 * small) / metre;
      if (what === "lantern" && look.light === "night") {
        const light = pen.createRadialGradient(at, edge(at) - 14 * small, 0, at, edge(at) - 14 * small, 90 * small);
        light.addColorStop(0, "#ffdc9666");
        light.addColorStop(0.3, "#ffcf801c");
        light.addColorStop(1, "#ffcf8000");
        pen.fillStyle = light;
        pen.fillRect(at - 90 * small, edge(at) - 104 * small, 180 * small, 180 * small);
      }
      pen.drawImage(sheet, x, y, w, h, at - footX * f, edge(at) + 4 * small - footY * f, w * f, h * f);
    }
  }

  // The colour of the slope first: there is a hill even without its picture.
  pen.beginPath();
  pen.moveTo(0, H);
  for (let x = 0; x <= full; x += 6) pen.lineTo(x, edge(x) + (grass.length > 0 ? 6 : 0));
  pen.lineTo(full, H);
  pen.fillStyle = hillIn(look);
  pen.fill();
  if (grass.length === 0) return;

  // Column after column, each one lower or higher but never stretched.
  const [k, shares] = [phone ? 0.75 : 1, groundsOf("hill", look)];
  for (const [i, image] of grass.entries()) {
    pen.globalAlpha = shares[i]!.share;
    const lowest = Math.ceil((H - top) / (GRASS.row * k));
    for (let row = lowest; row >= 0; row--)
      for (let x = 0; x < full; x += 2) {
        const y = edge(x) - GRASS.edge * k + row * GRASS.row * k;
        if (y > H) continue;
        const u = Math.min((x / k + index * 211 + row * 313) % GRASS.w, GRASS.w - 2 / k);
        pen.drawImage(image, u * 2, 0, 4 / k, GRASS.h * 2, x, y, 2, GRASS.h * k);
      }
  }
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = "source-atop";
  if (isRain && look.light === "day") {
    pen.fillStyle = "rgb(70 92 92 / .3)"; // wet
    pen.fillRect(0, top, full, H - top);
  }

  // Pale by day and dark by night where the words are: the grass fades under them.
  const { color, share } = washIn(look);
  const [w, h] = [96, 64];
  const wash = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const soft = wash.getContext("2d")!;
  const image = soft.createImageData(w, h);
  const [from, to] = [voiceTop(size, false) - (phone ? 26 : 58), voiceTop(size, false) + (phone ? 40 : 78)];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [x, y] = [((i + 0.5) / w) * full - pad, top + ((j + 0.5) / h) * (H - top)];
      const near = phone ? 1 : 1 - smooth((x / W - 0.45) / 0.55);
      image.data.set([...color, 255 * share * near * smooth((y - from) / (to - from))], (j * w + i) * 4);
    }
  soft.putImageData(image, 0, 0);
  pen.drawImage(wash, 0, top, full, H - top);
  if (look.light === "night") {
    // The lantern lights the grass around it.
    const at = pad + spot - 50 * small;
    const light = pen.createRadialGradient(at, edge(at) + 8 * small, 0, at, edge(at) + 8 * small, 100 * small);
    light.addColorStop(0, "#ffbe6440");
    light.addColorStop(0.35, "#ffb05014");
    light.addColorStop(1, "#ffb05000");
    pen.fillStyle = light;
    pen.fillRect(at - 100 * small, edge(at) - 92 * small, 200 * small, 200 * small);
  }
  pen.globalCompositeOperation = "source-over";
}

type HillProps = { size: Size; index: number; period: number; look: Look; today: IsoDate };
export const Hill = memo(function Hill({ size, index, period, look, today }: HillProps) {
  const paper = useRef<HTMLCanvasElement>(null);
  const spare = useSpare();
  const isRain = isRainy(today, look);
  const { w: W } = size;
  const H = size.h + liftOf(size); // there is grass under it too when it comes higher
  const pad = Math.round(0.3 * W); // on each side, for the slope to go on while the view turns
  const top = voiceTop(size, false) - 20 - TALL;
  useEffect(() => {
    const canvas = paper.current;
    if (!canvas) return;
    // No finer than the pictures, nor than a graphics card holds for a dozen of hills.
    const scale = Math.min(spare === 2 ? 1 : 2, devicePixelRatio, Math.sqrt(4.2e6 / ((W + 2 * pad) * (H - top))));
    const drawing = { size, index, look, isRain, pad, top, scale };
    Object.assign(canvas, { width: (W + 2 * pad) * scale, height: (H - top) * scale });
    const pen = canvas.getContext("2d")!;
    draw(pen, drawing, [], null);
    let isGone = false;
    const urls = [urlOf(sheetOf(between(look.time)[0], look.light)), ...groundsOf("hill", look).map(({ url }) => url)];
    pictures(urls).then(
      ([sheet, ...grass]) => !isGone && draw(pen, drawing, grass, sheet!),
      () => {}, // the slope stays plain
    );
    return () => {
      isGone = true;
      canvas.width = 0; // its memory is free at once
    };
  }, [size, index, look, isRain, pad, top, W, H, spare]);
  if (!hasRoom(size)) return null;
  const { spot, small } = spotOf(size);
  return (
    <div className="tn-hill" style={{ left: index * period - pad, width: W + 2 * pad, height: H + 260 }}>
      <canvas ref={paper} style={{ position: "absolute", top, width: "100%", height: H - top }} />
      <div style={{ position: "absolute", top: H, bottom: 0, width: "100%", background: hillIn(look) }} />
      {index === 0 && comesOn(today, "cat", 0.15) && (
        <svg className="tn-wild" style={{ position: "absolute", top: crest(size, spot - 105 * small) - 52 * small, left: pad + spot - 134 * small, overflow: "visible" }} width="1" height="1">
          <g data-moves="resting" transform={`scale(${small * 0.8})`}>
            <Cat ink={look.light === "day" ? "#c4703a" : "#4d3528"} rim={look.light === "day" ? "#eda868" : "#a5714a"} />
          </g>
        </svg>
      )}
    </div>
  );
});
