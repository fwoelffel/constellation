---
name: Constellation
description: A starry sky where every star is a goal, which lights up once it is achieved.
colors:
  ivory: "#fff2d4"
  starlight: "#fff6df"
  link-done: "#f3e4b8"
  low: "#ffe6bd"
  refusal: "#ffb199"
  text: "#e9ecd9"
  speech: "#f6f1de"
  act: "#dbe4d0"
  soft: "#c3d2be"
  quiet: "#a9bfae"
  rim: "#c3d8c8"
  dots: "#a5c3b3"
  line: "#7ba491"
  well: "#0b3532"
  panel: "#06292a"
  deep: "#031a1c"
  night: "#041715"
typography:
  speech:
    fontFamily: "Averia Serif Libre, Georgia, serif"
    fontSize: "clamp(21px, 1.86cqw, 30px)"
    fontWeight: 300
    lineHeight: 1.32
  act:
    fontFamily: "Averia Serif Libre, Georgia, serif"
    fontSize: "20px"
    fontWeight: 300
  body:
    fontFamily: "Averia Serif Libre, Georgia, serif"
    fontSize: "17px"
    fontWeight: 300
    lineHeight: 1.5
  star-title:
    fontFamily: "Averia Serif Libre, Georgia, serif"
    fontSize: "15px"
  star-note:
    fontFamily: "Averia Serif Libre, Georgia, serif"
    fontSize: "13px"
rounded:
  corner: "3px"
---

# Design System: Constellation

## Overview

**Creative North Star: "An evening on the hill"**

You sit on a hill, with a lantern, above a valley and its lake. The sky holds your goals, the valley shows what they have brought, and a voice tells you where they stand. It is a place to come back to, not a tool to operate.

Light carries the meaning. A pale ember is waiting; a bright star with long rays is a goal achieved. When a star lights up, so does its place on the ground: a tree gets its colours back, a house its lamp. Someone who would rather have the whole landscape at once can ask for it in the menu; when it is full of life, only the sky still says what is achieved.

**Key Characteristics:**
- A drawn landscape, by day or by night. It follows the theme of the system, until one is chosen in the menu.
- Sentences instead of controls: the words that tell a goal are the way to change it.
- Height is time: the lower a star hangs, the sooner its day.
- One warm light, that of the stars and the lamps, over the greens of the season.
- A single typeface, a soft serif, at the size of a book.
- Slow movements, which can be held still.

## Colors

The variables are named after these tokens, `--tn-ivory` and so on, except `starlight` and `link-done`, which are `--tn-star` and `--tn-done`. The values here are those of a summer night; those of the day are in `classic.css` for the light and the words, in `palette.ts` for the rest, both in `src/ui/styles/classic/`.

### Warm: the light
- **Ivory** (`ivory`): the words that can be pressed, the actions.
- **Starlight** (`starlight`, `link-done`): lit stars, the light that climbs, the links it has followed.
- **Low** (`low`): a date that is near or has passed.

### Green: the night
- **Text** (`text`, `speech`, `act`, `soft`, `quiet`): from the sentence that is told to the detail beside it.
- **Outlines** (`rim`, `dots`, `line`): the ember of a star to light and the ring of a main one, the dots of a link to do, the line under a word. By night, the ember keeps the `rim` of summer: never warm.
- **Grounds** (`well`, `panel`, `deep`, `night`): fields, the menu and “About”, the back of the page, the hill under the words.

### Red
- **Refusal** (`refusal`): the message that says what is wrong.

### Named Rules
**The Season Rule.** The sky, the ground and the greens follow the season of the day that is shown, over twenty days from one to the next (`palette.ts`). The menu can hold a season, or give the interface the colours of another. The light of the stars never changes.

**The Ambience Rule.** The day is another set of colours for the same drawing (`palette.ts`): a pale sky, words in ink, stars in dark amber. What no star has lit is in the dark by night, and in pencil by day, on a ground in full colours: a drawing to colour in. Nothing is veiled in grey. By day the only stars are goals: no dust, no Milky Way, no fireflies, and the lantern is out.

**The One Light Rule.** Warm light says “achieved”, or “you can act here”. The lamps of a valley full of life are the only exception, and somebody chose them. A star to light is never warm inside: short rays grow around its heart with its sub-goals, and stay dim until it is lit.

**The Readable Rule.** By day and by night, text keeps at least 4.5:1 against what is behind it; an outline or a dot that carries meaning, at least 3:1. In forced colours, the drawing and its words keep their own.

### Styles
What this page says holds for every style, but for the colours above and the shapes of the valley, which are those of the classic one. The menu offers the others, each in its folder of `src/ui/styles/`.

**Paper** is a small model of the same valley, in flat facets without an outline, lit from the left: the left side of a thing is lighter than the right, and `facets.ts` cuts small facets along larger folds. It is pastel by day and dusk by night: a sky from indigo to mauve, words and outlines in lavender by night, in dark violet by day. The valley is painted once, in daylight; the season changes its paint, the ambience its light. What no star has lit is a bare model in the dark by night, and a drawing in pencil by day, where only the edge of the crowns and the roofs is drawn, not each facet. Its values are in `paper.css` for the light and the words, in `palette.ts` for the rest.

**Diorama** is a cosy model seen from 27 m up: simple shapes in many shades, a light cel shading, wooden houses in detail, and plants that stay low and thick, so as not to hide the view. The sun comes from the left by day, the moon by night. It is made of pictures: the scene is rendered in 3D once, by `tools/diorama`, and the app only places and slides them, as one block.
- **The ground** is a stage 1440 px wide that fits the height of the page: the far shore, a meadow that goes round, and a glen with a river, a path and a clearing. The home of a main star stands in the glen on a computer; a phone, which has less room, only has the meadow, whose bank goes higher over the lake. On a tall phone the horizon is lower, as the meadow is only drawn 258 units deep.
- **What waits for its star** is a dark shape by night, whose windows are not lit, and a white model with pencil edges by day. The ground it stands on is dark too by night, until the light of its star reaches it.
- **The hill** is a tile of grass bent along its edge on a canvas. It fades to one colour under the words, which keep their contrast. By night, the lantern lights what stands next to it.
- **The weather** has petals in spring, leaves in autumn, large flakes by day in winter and a shower one day in six the rest of the year, whose sky stays pale enough for the words. By night, petals, leaves and flakes stay under the hills or small: they must not pass for stars.
- **While its pictures are downloaded**, the season, the light or the style before stays on the page. When the app opens, the ground comes first, then what stands on it. Opening the menu downloads the other seasons and the other light.
- **When the device is slow**, after a rotation under 30 frames a second, there is less rain and fewer fireflies, then none, and the hill is less fine (`pace.ts`). What stands in the valley stays.

Its values are in `diorama.css` for the light and the words, in `palette.ts` for the sky and the hill, in `tools/diorama/look.js` for the pictures.

## Typography

**Font:** Averia Serif Libre, in 300, 400 and 700, served by the app. Titles are measured to be placed, so the sky waits for the typeface, 1.5 s at most.

- **Speech** (300, 21 to 30px): what the voice says. One or two sentences.
- **Act** (20px): the way forward, with its arrow.
- **Body** (300, 17px): what comes after the speech, the words at the top, the other actions.
- **Star title** (15px, bold for a main star) and its **note** (13px): under, over or beside the star.

Below 640px, the speech is 20px, the body 16px and the title of a star 13px.

Weight and colour make the hierarchy more than size. The text of a field is at least 16px, or Safari zooms the page.

## Layout

The sky takes the top of the page, the lake and the valley its middle, and the hill rises under the words. The name and three words (“Every star”, “New star”, “Menu”) stand on the top edge. The voice speaks at the bottom left, over the plain side of the hill, 880px wide at most.

- **Arrival, rest and end** show the whole sky. The **visit** turns towards one constellation at a time.
- **Every star** is a page of its own. From 1000px, it stays beside the sky and takes up to 42% of the width.
- **One galaxy** keeps the same views. A sentence above the others names it, with the way back to all of them.
- **Below 640px**, a phone: one constellation per screen, whose stars are also written under it. The hill stays low, for the valley to be seen at every step: its words take 210px, and the list is a **drawer** that slides up over the sky. A short line on its edge says that there is more, and opens it. The hill only comes higher for what does not fit: the page of a star, one being written, a long sentence.

### Named Rules
**The Forty-Four Rule.** What can be touched offers 44px. Where stars are close, each keeps the place around it, so that a press on one never opens another.

**The Name Rule.** A name never covers a star or another name if there is room elsewhere, and stays off the shore. From afar, only the main stars, and those whose day is near, keep theirs.

**The Whole Valley Rule.** The landscape slides or fades as one piece. It is never stretched. One block slides, never its layers one by one: browsers let them drift apart, and a bridge leaves its river.

**The Level Ground Rule.** What is drawn as one piece stands on level ground across its whole width, not only under its middle: on a slope, one side hangs in the air. It is moved to where the ground is level, never tilted or bent to follow it. On the hill, `spotOf` of `valley.tsx` gives that place to every style.

## Elevation & Depth

Depth is that of a landscape: sky, far hills, lake, valley, hill, words. There are no shadows under controls and no raised surfaces. Names have a soft halo, dark by night and pale by day, to be read over the sky. The menu, and “About” which it opens, are the only panels, with a 1px line around them.

## Components

### Words
Three shapes in a sentence, and no button around them:
- **A star**, in its quotes, on a thin line: opens it.
- **A value**, on dots: a date, a title, a link. Pressed, it becomes a field where it stands.
- **A deed**, after its mark, in 400: “Light it”, “Undo”.

The way on is a **path**: a word and an arrow, which moves a little when it is pointed at. The keyboard focus is a 2px outline, 3px away; inside a sentence, a 3px underline on a tinted ground. Both are white by night and dark by day.

### Stars
- **To light:** a pale ember in a cold mist. A main star has a thin ring around it.
- **Lit:** four rays as fine as needles and a halo, twice as many rays for a main star. By night, some are a little warmer or cooler, as real stars are.
- **Failed:** gone back to dust: a ring of cold grains around an empty heart. Never red.
- **Shared** with another constellation: shown there again, in a thin ring with a companion on it.
- **Open:** a dotted orbit, with one satellite for each star that helps it.

A star grows with the number of its sub-goals, up to about twice its size.

### Links
A slight curve: dots when there is something left to do, a line once done, a few dots that never meet when failed. By night, a piece of Milky Way lies along it, a pale mist that turns to a river of gold once the light has passed; a failed star has none. The light always climbs from the sub-goal to its parent.

### Valley
Each star has its thing on the ground: a building for a main star, a tree, an animal or a boat for the others. Until its star is lit, only its shape shows. Everything is drawn at one scale, ten units a metre. One scene with people at most comes under each constellation.

The menu says how much of it is there without waiting for the stars, by day and by night:
- **As the stars light up**, unless another is chosen: each brings its thing, its lamp, its reflection and its people.
- **In full colour**: everything is there, but only what is lit has a lamp, a reflection, smoke or people.
- **Full of life**: all of it, whatever is lit.

### Hidden goals
The sky and the valley stay as they are, without names on the stars. One sentence says that the goals are hidden and where to show them again, with a word to turn to the constellations or back to the whole sky. The top edge only keeps the name and “Menu” or, on a phone, the dots, which number the constellations instead of naming them. On a computer, the hill is low under the whole sky.

### Pictures of the menu
The style, once there are two of them, whether the goals can be read, the ambiences, how much of the valley is there, the seasons and the colours are chosen among small round landscapes, one line for each: a valley in each style, stars with something written under them or not, a house by a lake, by day and by night, a home and firs, with their star, in colour or with somebody, the same tree through the year, and a land painted with one colour. The automatic one is a slice of each, where there is one. A ring marks the one that is chosen, and its name is written above. They are drawn in flat facets, and in daylight but for the night and the stars, unlike the valley (`Vignette.tsx`).

### Refusals and troubles
A refusal is a sentence next to the word it is about, and what was typed stays. Taking out a star or replacing the sky asks first, in a sentence that says what is kept. The rest happens at once, and can be undone until the next change.

## Motion

One idea: the light climbs. A star flares, its light runs along the link, its parent answers when it arrives, then the ground lights up.

- **A turn of the sky:** 1.7s, `cubic-bezier(0.45, 0.02, 0.15, 1)`, the valley along with it. Let go by a hand, the sky keeps its speed, then slows down.
- **Light along a link:** 0.9s. **A star that lights up:** 1.9s, 3.4s for a main one.
- **What arrives or answers:** `--tn-ease`, without a bounce.

### Named Rules
**The Rest Rule.** What moves without being asked to animates `transform` and `opacity`, and only in view: out of it, things are not even painted. “Hold the valley still” stops it, `prefers-reduced-motion` removes it.

**The Safari Rule.** Masks and gradients that change are slow to paint in Safari and Firefox. What fades keeps its own layer, and is painted once. The Milky Way is a few pictures painted ahead (`milk.ts`), only moved as the sky turns.

## Do's and Don'ts

### Do:
- **Do** write a sentence before drawing a control. It gives a fact or offers an action.
- **Do** back up every colour that carries meaning with a shape or a word.
- **Do** check a change of the landscape by day and by night, at the three levels of the valley, in the four seasons, on a phone, and in Safari and Firefox.
- **Do** look at both feet of what you place, on a phone, a tablet and a computer, and at what stands on the hill of each constellation: there are four in the diorama. Something wider on the hill also goes in the test of `styles/Land.test.tsx`.
- **Do** reuse the words of `sentence.tsx` and the drawings of the `motifs.tsx` of the style before making new ones.

### Don't:
- **Don't** turn the app into a game of rewards: no badges, no points, no confetti, no streaks to keep.
- **Don't** congratulate, and don't give feelings to the stars: the landscape holds the poetry.
- **Don't** draw anything that could be taken for a star: the dust, the snow and the lamps stay apart.
- **Don't** add another card or panel, or a drop shadow.
