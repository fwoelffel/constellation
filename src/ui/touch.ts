/** The main pointer is a finger: no hover, a keyboard that covers the page, and less precision. */
export const isTouch = () => matchMedia("(pointer: coarse)").matches;
