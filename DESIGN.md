---
name: Constellation
description: A starry sky where every star is a goal, which lights up once it is achieved.
colors:
  warm: "#fff3d6"
  glow: "#ffe9b8"
  gold: "#ffd98a"
  white-hot: "#fffaea"
  beam: "#a9c4ff"
  todo: "#9db0ea"
  cold: "#8495c4"
  focus: "#8fd0ff"
  amber: "#f5bd5c"
  coral: "#ff8a73"
  ember: "#d14f3b"
  sky-top: "#04060f"
  sky-middle: "#0b1231"
  sky-horizon: "#222c5e"
  panel-top: "#141d3e"
  panel-bottom: "#0f1632"
  list: "#0c1330"
  field: "#0a1026"
  key-top: "#202b56"
  key-bottom: "#161f42"
  edge: "#35427a"
  border: "#2e3a66"
  outline: "#6f80b3"
  text: "#dfe5f7"
  text-bright: "#fbf8ef"
  text-muted: "#a3afd2"
typography:
  tally:
    fontFamily: "system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
  title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
  brand:
    fontFamily: "system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "0.08em"
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  star-title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "13px"
    lineHeight: "14px"
  note:
    fontFamily: "system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  badge:
    fontFamily: "system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 650
    lineHeight: "15px"
rounded:
  corner: "6px"
  group: "8px"
  dialog: "10px"
  pill: "999px"
spacing:
  tight: "8px"
  stack: "12px"
  block: "14px"
  section: "18px"
components:
  key:
    backgroundColor: "{colors.key-top}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.corner}"
    padding: "7px 13px 11px"
  key-hover:
    textColor: "{colors.text-bright}"
  key-primary:
    backgroundColor: "#2a3a74"
    textColor: "{colors.text-bright}"
    rounded: "{rounded.corner}"
    padding: "7px 13px 11px"
  key-danger:
    backgroundColor: "{colors.key-top}"
    textColor: "{colors.coral}"
    rounded: "{rounded.corner}"
    padding: "7px 13px 11px"
  field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text-bright}"
    typography: "{typography.body}"
    rounded: "{rounded.corner}"
    padding: "7px 9px"
  list:
    backgroundColor: "{colors.list}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.group}"
  badge-soon:
    backgroundColor: "{colors.sky-top}"
    textColor: "{colors.amber}"
    typography: "{typography.badge}"
    rounded: "{rounded.pill}"
    padding: "0 6px"
  badge-overdue:
    backgroundColor: "{colors.coral}"
    textColor: "#2a0a04"
    typography: "{typography.badge}"
    padding: "1px 6px 1px 10px"
  dialog:
    backgroundColor: "#18214a"
    textColor: "{colors.text}"
    rounded: "{rounded.dialog}"
    padding: "20px"
    width: "490px"
---

# Design System: Constellation

## Overview

**Creative North Star: "The night observatory"**

The sky is the subject. Around it are discreet instruments, set in the dark: a bar, a panel, a few backlit keys. They stay unlit until they are pointed at, to leave the night to the stars.

Light carries the meaning. A cold, hollow star is waiting; a warm, full star is a goal achieved. A dotted link says there is something left to do, a bright line that it is done. Nothing shines to decorate: if something lights up, it has changed state or it is answering a gesture.

The spirit is retro-futuristic, with very light neon. The effect comes from small lamps and thin lines, never from large bright areas. The interface is always dark, whatever the theme of the system.

**Key Characteristics:**
- A living, night-blue sky, which takes all the room there is.
- Two lights: cold for what is possible, warm for what is accomplished.
- Keys in slight relief, whose lamp opens into two linked stars.
- A single typeface, the one of the system, in small sizes.
- Slow, smooth movements, which can be paused.

## Colors

A deep blue night, lit by a warm light and a cold one. The tokens are named after the CSS variables of `:root`, except `panel-*`, `list` and `key-*`, which name values written in the gradients.

### Primary
The warm light: what is accomplished.
- **Starlight** (`warm`, #fff3d6): the star of a checked box, the links and titles of done goals, the total of the notebook.
- **Glow** (`glow`, #ffe9b8): the heart of a star's halo, the shards of its explosion.
- **Golden halo** (`gold`, #ffd98a): the edge of the halos, the aura of a finished constellation.
- **White-hot** (`white-hot`, #fffaea): the brightest point, at the heart of a star, a lit satellite or a pulse.

### Secondary
The cold light: what can be done.
- **Beam** (`beam`, #a9c4ff): the lamp of the keys, the edge of a key that is pointed at, the selected choice.
- **Dots** (`todo`, #9db0ea): the dots of the links to do, the outline of unlit satellites.
- **Cold steel** (`cold`, #8495c4): the ring of a star to do, orbits, underlines.
- **Focus mark** (`focus`, #8fd0ff): the outline of the keyboard focus, and nothing else.

### Tertiary
The signals, kept for time and danger.
- **Amber** (`amber`, #f5bd5c): a due date that is close, status messages.
- **Coral** (`coral`, #ff8a73): overdue, refused, deleted.

### Ember
- **Ember** (`ember`, #d14f3b): the heart of a failed star, its satellite and its “Failed” box, and nothing else. Darker than coral, because a failure asks for nothing; no darker, to keep 3:1.

### Neutral
- **Zenith, night, horizon** (`sky-top` #04060f, `sky-middle` #0b1231, `sky-horizon` #222c5e): the gradient of the sky, from top to bottom.
- **Panel** (`panel-top` #141d3e, `panel-bottom` #0f1632): the background of the open card.
- **Hollow** (`field` #0a1026, `list` #0c1330): fields and lists, darker than the panel.
- **Key** (`key-top` #202b56, `key-bottom` #161f42, `edge` #35427a): the gradient and edge of the keys.
- **Hairline** (`border`, #2e3a66): separators, the edge of dialogs.
- **Field outline** (`outline`, #6f80b3): the edge of fields and drop-down lists.
- **Text** (`text` #dfe5f7, `text-bright` #fbf8ef, `text-muted` #a3afd2): regular, emphasised, secondary.

### Named Rules
**The Two Lights Rule.** Warm says "done", cold says "possible". A button is never golden, a goal to do is never warm.

**The Own Light Rule.** Only its own check fully lights a star. The halo of a parent grows with its sub-goals, but stops at half (0.5) until the parent is checked.

**The Readable at Night Rule.** Text keeps at least 4.5:1 against its background; an outline or a dot that carries meaning, at least 3:1. `todo` stays opaque to meet this over the lightest part of the sky.

## Typography

**Body Font:** system-ui (with sans-serif)

**Character:** A single typeface, neutral and familiar, so that the sky keeps the character. Hierarchy comes from weight and colour more than from size.

### Hierarchy
- **Tally** (600, 22px): the number of goals done, at the top of the notebook. The only large figure.
- **Brand** (600, 15px, 0.08em; 0.04em on a narrow screen): the name "Constellation" in the bar. On a phone held upright, only screen readers get it.
- **Title** (600, 15px): the title of a card.
- **Body** (400, 14px): regular text, fields, keys, choices. This is the base, `1rem`.
- **Label** (400, 13px): secondary text (`--small`), in `text-muted`: labels, section headings, notes. The rows of a list have the same size, in `text`.
- **Star title** (13px, line-height 14px): the name under the star, three lines at most; 650 for a main goal. It keeps its size on screen when zooming out.
- **Note** (400, 12px): a detail under a row or a choice.
- **Badge** (650, 11px, line-height 15px): the due date beside a star.

### Named Rules
**The Sixteen for Fingers Rule.** On touch screens, the text of fields and drop-down lists goes up to 16px, or Safari zooms the page.

## Layout

A top bar of at least 56px, then the sky, which takes all the rest. One card at a time opens in a 320px panel on the right. The controls of the sky (pause, zoom) sit in its bottom corners, 12px from the edges.

The rhythm is tight: 8px between related elements, 12px between the fields of a form, 14px before a block, 18px before a section. A card has a margin of 14px at the top, 18px on the sides and 24px at the bottom.

- **1180px and below:** the messages go under the buttons of the bar.
- **760px and below:** the buttons of the bar keep only their icon, except "New goal", and "Galaxies" joins the menu.
- **760px and below held upright, or 559px and below:** the panel goes under the sky and takes at most 55% of the height. A phone on its side keeps it on the right: it lacks height, not width.
- **520px and below:** the bar loses the name of the app, and fits on one row.
- **Low window** (340px high and below, or 480px on a narrow screen): the page scrolls. On a narrow screen, the sky keeps at least 140px. The messages stay at the bottom of the screen.

### Named Rules
**The Forty-Four Rule.** On touch screens, everything that can be touched offers at least 44px, even if the sensitive area has to extend around a smaller drawing. In the sky, a tap goes to the nearest star within 24px.

**The Whole Sky First Rule.** On touch screens, the sky opens on all its stars and stays framed when the room changes, until the hand moves it. A finger pulls a star by its light alone: anywhere else, it moves the sky.

**The Quiet Keyboard Rule.** On touch screens, opening something to read it puts the focus on its heading, not in a field: the keyboard would hide it. Only what starts by typing, such as a new goal, opens it.

## Elevation & Depth

Depth comes from tones first: the sky at the back, the panel a little lighter, the fields and lists sunk into it. Shadows are short and kept for what can be handled.

### Shadow Vocabulary
- **Key** (`inset 0 1px #ffffff14, 0 2px 4px #02041080`): a light edge at the top, a short shadow below.
- **Pressed key** (`inset 0 2px 5px #020410b3`, moved down by 1px): while pressed.
- **Sunken field** (`inset 0 2px 5px #02041099`): every input of a card.
- **Lit lamp** (`drop-shadow(0 0 3px var(--beam))`): on the lamp alone, never on the whole key.

In the sky, depth is that of a photograph. The open goal and what is linked to it stay sharp; the rest falls back into a blur (2px then 4.5px) and darkens.

### Named Rules
**The Useful Relief Rule.** Only what can be pressed or filled in has relief. Panels, lists and dialogs have no drop shadow.

## Shapes

Everything starts from the circle and the thin line: stars, satellites, boxes and lamps are round, linked by lines. A done star takes four tapered branches; the same shape is used as a check mark.

Corners are slightly rounded: 6px for what is clicked or filled in (`--corner`), 8px for what groups (lists, controls of the sky), 10px for dialogs. Borders are 1px, except the rings of the boxes (1.5px).

Icons are drawn on a 16px grid, with a single 1.5px line with round ends, unfilled. A parent that is checked with its sub-goals is a diamond instead of a circle.

## Components

### Buttons
Backlit keys: unlit at rest, they light up when pointed at.
- **Shape:** 6px corners, `edge` border, gradient from `key-top` to `key-bottom`, padding of 7px 13px 11px. The thicker bottom holds the lamp.
- **Lamp:** a 5px `beam` dot. On hover and focus, it opens into two linked stars over almost the whole width, and stays so while its menu is open.
- **Hover / Focus:** the edge lightens towards `beam` and the text becomes `text-bright`, in 180ms (`--quick`). The keyboard adds a 2px `focus` outline, 2px away. Hover styles go under `(hover: hover)`: after a tap, a phone would leave them on.
- **Active:** the key goes down by 1px.
- **Disabled:** 0.45 opacity, lamp closed.
- **Primary:** a lighter gradient, a glow from below, text at 600, the lamp always open. Only one per area: the bar, the open card, the empty sky.
- **Danger:** text and lamp in `coral`, on the same background as the others.
- **Icon alone:** an accessible name and a tooltip are required. In a list, the key has no background or lamp until it is hovered.

### Chips
Due dates, beside the star.
- **Soon:** a pill with an `amber` outline, on `sky-top`.
- **Overdue:** a solid `coral` tag, pointed on the left, with dark text. The shape changes with the colour, which is therefore never alone in saying it.

### Cards / Containers
- **Card:** it fills the panel, without a frame or shadow of its own. Title and "Close" button at the top, where they stay on touch screens while the card scrolls.
- **List:** `list` background, 1px border, 8px corners, rows of at least 42px (46px on touch screens). A hairline separates the rows; a warm glow comes from the left when a row is done.
- **Sub-goals:** a vertical line links their boxes, like the links of the sky, and takes the light of the checked ones.
- **Separator:** a hairline ending in two dots, like two linked stars.

### Inputs / Fields
- **Style:** sunk into the panel, `field` background, 1px `outline` border, 6px corners. The label is always visible above.
- **Focus:** a 2px `focus` outline.
- **Error:** a `coral` border and a `coral` message under the field, tied to it for screen readers (`Refusal`). The focus goes to the field to correct.
- **Boxes:** a 20px ring. Once checked, it gives way to a warm star that turns as it appears. A single choice keeps the ring and gets a `beam` dot, and the “Failed” box an `ember` one.
- **Adding to a list:** a field and its "+" key (`AddField`).

### Navigation
The bar holds the name, the choice of the galaxy, the messages and the actions of the sky. Those that are not needed every time (tidy, import, export, read only, language, the other interface) fold into a menu at its end, where their names are written. The lamp of the notebook stays open as long as it is shown.

### Dialogs
For deletions and replacements only. 490px wide, to hold three keys on one line. "Cancel" comes first and gets the focus; the dangerous action is last.

### Stars
A cold, hollow ring as long as the goal is to do, a four-branched star with a warm halo once it is done. A failed star is a small, full `ember` dot, without a halo. A star grows with the number of its sub-goals, up to three times.

### Satellites
One per sub-goal, each on its own tilted orbit. Unlit, it is a small ring; lit, a bright dot followed by a trail, without a halo; failed, a plain `ember` dot.

### Links
They go from the centre of one star to the centre of the other, and the light always climbs from the sub-goal to its parent.
- **To do:** dots that drift slowly, sometimes overtaken by a messenger.
- **Done:** a `warm` line with a slow swell running along it.
- **Failed:** a thin, still `cold` line. Nothing climbs any more.

### Motion
One idea: the light climbs. A checked star flares up and sends a pulse along its links; its parent answers when the pulse arrives.
- **Answer to a gesture:** 180ms (`--quick`).
- **Arrival:** `cubic-bezier(0.16, 1, 0.3, 1)` (`--arrive`), without a bounce.
- **Death of a star:** 2.2s, once, when a goal fails. It swells into a red giant, sheds its envelope and leaves its heart to cool. No shards and no pulse: only a deleted star explodes.
- **Trip of a pulse:** 620ms (`--travel`), `cubic-bezier(0.4, 0, 0.6, 1)` (`--run`).

### Named Rules
**The Rest Rule.** What moves without being asked to only animates `transform` and `opacity`, in loops of at least 17s for the turn of a satellite and one minute for the dots. It only moves in view: hidden, an animation costs as much. The pause button stops it, `prefers-reduced-motion` removes it.

## Do's and Don'ts

### Do:
- **Do** keep the sky in the foreground: the controls stay dark and on its edges.
- **Do** use `warm`, `glow`, `gold` and `white-hot` only for what is accomplished.
- **Do** use the variables of `:root` for any colour that already has a name.
- **Do** back up every colour that carries meaning with a shape, a text or an icon.
- **Do** give 44px to every touch target and a 2px `focus` outline to every keyboard target.
- **Do** reuse `AddField`, `Refusal`, `Icon`, `Card` and `ConfirmDialog` before writing a new element.

### Don't:
- **Don't** turn the app into a game of rewards: no badges to earn, no points, no confetti, no streaks to keep.
- **Don't** add space scenery: no photo of a galaxy, no planet, no rocket. Everything that looks like a star is a goal; the dust in the background stays too small to be mistaken for one.
- **Don't** put a halo around a key, a card or a satellite.
- **Don't** enlarge a text to draw attention to it: use weight or `text-bright`.
- **Don't** place more than one primary key per area.
- **Don't** use `coral` or `amber` to decorate.
