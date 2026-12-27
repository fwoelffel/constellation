/** The main pointer is a finger: no hover, a keyboard that covers the page, and less precision. */
export const isTouch = () => matchMedia("(pointer: coarse)").matches;

/** Only the browsers of an iPhone or an iPad know this property. */
export const isIOS = () => CSS.supports("-webkit-touch-callout", "none");
