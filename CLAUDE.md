# Constellation

A starry sky where every star is a goal, which lights up once it is achieved. A personal tool first. What the product is and is not: `PRODUCT.md`. How it looks: `DESIGN.md`.

## Stack
Vite, React, i18next, TypeScript, Vitest, Playwright. No account, no environment variable. Two modes, chosen at build time:
- **browser** (default): front end only, the sky stays in the browser;
- **server** (`--mode server`, Docker image): a small Node server without dependencies keeps the sky in `sky.json`.

## Architecture
Hexagonal: dependencies point towards the domain, and Oxlint enforces it.
- `src/domain/` — goals, links, rules of the graph, progress and journal. No framework.
- `src/application/` — use cases and ports.
- `src/adapters/` — implementations of the ports (memory, localStorage, server).
- `src/ui/` — React components; does not know the adapters. The sky is told in sentences, whose words are the controls. A phone shows one constellation per screen, whose list is a drawer over a low hill (`Handle` in `Tour.tsx`, `liftOf` in `layout.ts`); “Every star” writes them all on one page, which stays beside the sky from 1000px wide.
  - `App.tsx` measures the page, `Visit.tsx` leads the evening, `Scene.tsx` draws the sky. `layout.ts` says where everything stands, `turn.ts` how the sky turns. `Light.tsx` draws the light of a star, the same in the sky, in a list and in a sentence; `milk.ts` paints the Milky Way along the links by night, once, in the colours of the style. `found.ts` chooses what each star brings to the valley, `season.ts` knows the seasons.
  - `styles/` holds the looks of the app, each in a folder that is downloaded only once it is chosen: the valley, its hill and the colours. `styles/index.ts` says what a style decides, and how to add one; `dressing.ts` goes from one to another. The menu offers them from the second one on. What a style draws outside React, it frees when its components leave the page.
  - `words.ts` writes the sentences, `sentence.tsx` makes their words work. `language.ts` holds the language of the interface, `locales/` its texts.
  - `Vignette.tsx` draws the small landscapes of the menu, for the styles, the goals shown or hidden, the ambiences, the levels of the valley, the seasons and the colours.
  - In `styles/classic/`, the style the app opens in, `Land.tsx` draws the valley, and `palette.ts` and `classic.css` hold the colours. The valley is drawn once, in those of a summer night: the other seasons, and the day, take the place of each by how light it is.
  - `styles/paper/` draws the same valley as a small paper model. `palette.ts` paints it in daylight, then applies the season and the light; `facets.ts` cuts the ground and the trees in flat facets. The tests of `styles/Land.test.tsx` run on every style.
  - `styles/diorama/` places pictures of a 3D scene. `images/` and `places.json`, which says where each thing is on its sheet and how the ground goes, are both written by `tools/diorama`: never edit them by hand. `pictures.ts` reads them, `Hill.tsx` draws the grass under the words on a canvas, `Weather.tsx` what falls, and `pace.ts` lowers the quality when the frames are slow.
  - The valley is drawn at one scale, ten units a metre (`motifs.tsx`). `valley.tsx` says where everything stands and what is lit, for every style: a style only gives it its ground. What moves there (`Life.tsx`) comes with the light of a star, unless the menu asks for a valley full of life (`REVEALS` in `season.ts`), and the weather for every sky. `company.ts` draws one scene with people an evening under each constellation, drawn in `People.tsx`: skaters, a sledge or a snowman while the lake is frozen, from 11 December to 18 February, a picnic or a kite in spring, bathers, a rowing boat, a jump from the jetty or a campfire in summer, walkers in autumn. `Nature.tsx` draws the animals and the weather, on some evenings: swallows, geese, fireflies, mist, the flight of the heron and a cat on the bench.
- `tools/diorama/` — draws the pictures of the diorama style with Three.js, in a browser with a graphics card. Neither the build nor the CI runs it. `look.js` holds the colours and the light, `homes.js`, `plants.js` and `things.js` the models, `valley.js` the grounds, `render.js` takes the pictures. `drawn.json` marks what each picture was drawn from, written by `make.mjs`: a unit test fails when the scene has changed since.
- `src/server/` — the server: the app and `/api/sky`. Nothing imports it; it reuses `parseSky`.
- `src/main.tsx` — assembly.
- `public/` — the icons and the manifest, for the home screen of a phone, and the licence of the typeface.

## URL parameter
- `?sky=<path or URL>`: shows that JSON file (the one of the "Export" button) without touching the sky of the browser: what is changed there is not kept. Another site must allow it to be read (CORS).

## Commands
- `npm run check` — lint, types and unit tests
- `npm run test:e2e` — the Playwright tests, in Chromium; the CI also runs them in Firefox and WebKit. `npx playwright install` downloads the browsers
- `npm run dev`; in server mode, `npm run dev:server` (sky in `data/`)
- `npm run build` — the browser mode, which the CI publishes from `main` to https://constellation.fwoelffel.me (GitHub Pages)
- `cd tools/diorama && npm install && node make.mjs [part of a name]` — draws the pictures of the diorama style again, such as `glen-green-day`, or all of them in some minutes
- `npm run build:server` — app and server, as in the `Dockerfile`, whose image the CI publishes from `main` to `ghcr.io/fwoelffel/constellation`

## Contributing
Commit format, branches, code, tests and what to check before merging:

@CONTRIBUTING.md

## Decisions
- 2026-12-26 · Vite rather than Next.js: the app needs no server.
- 2026-12-27 · Optional personal server, still without Next.js: it only keeps one file.
- 2026-12-27 · Oxlint rather than ESLint: typescript-eslint does not support TypeScript 7.
- 2026-12-29 · A journal beside the sky rather than event sourcing: it touches less code, and cannot make the sky wrong.
- 2026-12-30 · i18next, with one JSON file per language, rather than both languages side by side in the code: the texts are read and corrected in one place, for some 25 kB more to download. Without react-i18next: `main.tsx` renders the whole app again when the language changes.
- 2026-12-31 · One interface, the sky told in sentences: the classic one and the read-only mode are gone, and so are the places of the stars, which the sky works out by itself.
- 2026-12-31 · The whole valley can be seen without lighting its stars, if the menu says so: it was the reward of the stars, but the app must be pleasant from the first day.
- 2026-12-31 · Several looks in one app rather than one build for each: the goals and the sentences stay the same code, and a look can be tried without loading the page again, which would lose a sky the browser does not keep. A style that is not kept in the end is deleted.
- 2026-12-31 · The diorama style shows pictures rendered beforehand rather than a live 3D scene: 7 million triangles take over a second an image on a recent Mac, far from the 60 a second of a phone that turns. Three.js is a dependency of the tool only, and the app has no graphics context to lose. The pictures are kept in the repository, for the build to need neither Three.js nor a graphics card.
- 2027-01-01 · The pictures of the diorama in AVIF, without WebP beside: a third lighter, and the browsers that cannot read it cannot open the menu either (`popover`). Only the tool needs sharp to write them.
- 2027-01-01 · A galaxy looked at alone is its goals and all that helps them, as a sky of its own (`skyOf`), whose links to the rest are cut: with its goals only, a star could say “two of three” with the third out of sight; with whole constellations, one shared star would bring back another galaxy. It is never kept: a part of the sky, found weeks later, would pass for all of it.
