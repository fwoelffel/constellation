// A small model of a valley, in paper: flat facets, pastel by day and dusk by night.
import type { Style } from "@/ui/styles";
import { mix } from "@/ui/season";
import { Hill, Land } from "./Land";
import { hillIn, interfaceIn, skyIn, zenithIn } from "./palette";
import css from "./paper.css?inline";

export const style: Style = {
  css,
  Land,
  Hill,
  skyIn,
  themeIn: zenithIn,
  interfaceIn,
  hillIn: (look) => {
    const { low, high } = hillIn(look);
    return mix(low, high, 0.4);
  },
  // What waits is a lavender mist, what is lit a wide warm river.
  milk: {
    cold: { edge: [150, 144, 214], heart: [220, 214, 244], dust: [236, 230, 250], light: 0.26, grain: 0.3 },
    warm: { edge: [255, 166, 112], heart: [255, 230, 182], dust: [255, 246, 222], light: 0.5, grain: 0.75 },
  },
  dust: [236, 228, 250],
  glow: [214, 160, 206],
  snow: { day: [150, 165, 210], night: [236, 240, 252] },
};
