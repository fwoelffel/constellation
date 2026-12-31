// The first style: smooth shapes, in the greens of a summer night.
import type { Style } from "@/ui/styles";
import css from "./classic.css?inline";
import { Hill, Land } from "./Land";
import { greensIn, paint, skyIn } from "./palette";

export const style: Style = {
  css,
  Land,
  Hill,
  skyIn,
  themeIn: ({ light }) => (light === "day" ? "#a9d2ee" : "#031a1c"),
  interfaceIn: greensIn,
  hillIn: (look) => paint(look, "hill", "#041715"),
  // What waits is a pale mist, what is lit a wide warm river.
  milk: {
    cold: { edge: [126, 178, 184], heart: [206, 226, 222], dust: [226, 240, 236], light: 0.26, grain: 0.3 },
    warm: { edge: [255, 166, 112], heart: [255, 230, 182], dust: [255, 246, 222], light: 0.5, grain: 0.75 },
  },
  dust: [222, 232, 205],
  glow: [126, 176, 128],
  snow: { day: [168, 185, 212], night: [236, 244, 248] },
};
