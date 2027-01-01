// A diorama: the valley as a small world of wood and leaves, with soft shadows. A 3D scene drew its pictures once (`tools/diorama`), and the app puts them together.
import type { Style } from "@/ui/styles";
import css from "./diorama.css?inline";
import { Hill } from "./Hill";
import { Land } from "./Land";
import { Weather } from "./Weather";
import { hillIn, interfaceIn, skyIn, zenithIn } from "./palette";
import { ready } from "./pictures";

export const style: Style = {
  css,
  Land,
  Hill,
  Weather,
  ready,
  skyIn,
  themeIn: zenithIn,
  interfaceIn,
  hillIn,
  // What waits is a pale mist, what is lit a wide warm river.
  milk: {
    cold: { edge: [126, 178, 184], heart: [206, 226, 222], dust: [226, 240, 236], light: 0.26, grain: 0.3 },
    warm: { edge: [255, 166, 112], heart: [255, 230, 182], dust: [255, 246, 222], light: 0.5, grain: 0.75 },
  },
  dust: [222, 232, 220],
  glow: [120, 176, 160],
  snow: { day: [255, 255, 255], night: [213, 236, 244] },
};
