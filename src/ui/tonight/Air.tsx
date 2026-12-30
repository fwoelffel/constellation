// Airglow and dust, painted once: they carry no meaning, so they stay out of the way.
import { useEffect, useRef, useState } from "react";
import { chance } from "../chance";

function paintDust(count: number, thin: number) {
  const tile = Object.assign(document.createElement("canvas"), { width: 1800, height: 900 });
  const pen = tile.getContext("2d")!;
  for (let i = 0; i < count; i++) {
    const [x, y] = [chance(i * 1.7 + 1), chance(i * 2.3 + 5)];
    // A river of finer dust crosses the sky.
    const river = Math.exp(-(((y - 0.42 - 0.24 * Math.sin(x * 6.283)) / 0.16) ** 2));
    if (chance(i * 5.1 + 2) > thin + river * (1 - thin)) continue;
    const strong = chance(i * 3.3 + 7) ** 5;
    pen.fillStyle = `rgba(222, 232, 205, ${0.14 + strong * 0.5})`;
    const size = 0.8 + strong * 1.1;
    pen.fillRect(x * 1800, y * 900, size, size);
  }
  return `url(${tile.toDataURL()})`;
}

/** The dust and the river of stars, which comes out as yours light up. Their trails take over while the sky turns. */
export function Dust() {
  const [[dust, river]] = useState(() => [paintDust(2300, 0.28), paintDust(9000, 0)]);
  return (
    <>
      <div className="tn-still" aria-hidden="true">
        <div className="tn-dust" style={{ backgroundImage: dust }} />
        <div className="tn-river" style={{ backgroundImage: river }} />
      </div>
      <canvas className="tn-trails" aria-hidden="true" hidden />
    </>
  );
}

export function Air() {
  const glow = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paper = glow.current!.getContext("2d")!;
    const image = paper.createImageData(240, 120);
    const wave = (x: number, y: number) =>
      Math.sin(x * 0.045 + y * 0.12) +
      Math.sin(x * 0.021 - y * 0.19 + 2) +
      Math.sin(x * 0.083 + y * 0.05 + 5) * 0.6 +
      Math.sin(y * 0.41 + Math.sin(x * 0.03) * 3) * 0.8;
    for (let y = 0; y < 120; y++)
      for (let x = 0; x < 240; x++) {
        const at = (y * 240 + x) * 4;
        image.data.set([126, 176, 128, Math.max(0, (wave(x, y) + 1.2) * 13 * (y / 120) ** 1.5 + (chance(at) - 0.5) * 3)], at);
      }
    paper.putImageData(image, 0, 0);
  }, []);
  return (
    <canvas ref={glow} className="tn-glow" width={240} height={120} aria-hidden="true" />
  );
}
