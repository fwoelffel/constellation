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
- `src/ui/` — React components; does not know the adapters. The sky is told in sentences, whose words are the controls. A phone shows one constellation per screen; “Every star” writes them all on one page, which stays beside the sky from 1000px wide.
  - `App.tsx` measures the page, `Visit.tsx` leads the evening, `Scene.tsx` draws the sky and `Land.tsx` the valley. `layout.ts` says where everything stands, `turn.ts` how the sky turns. `Light.tsx` draws the light of a star, the same in the sky, in a list and in a sentence; `milk.ts` paints the Milky Way along the links by night, once, in colours of its own.
  - `words.ts` writes the sentences, `sentence.tsx` makes their words work. `language.ts` holds the language of the interface, `locales/` its texts.
  - `palette.ts` holds the colours: the valley in daylight, what the season paints again, and what the ambience, day or night, makes of them. `facets.ts` cuts the ground and the trees in flat facets.
  - `Vignette.tsx` draws the small landscapes of the menu, for the goals shown or hidden, the ambiences, the levels of the valley, the seasons and the colours.
  - The valley is drawn at one scale, ten units a metre (`motifs.tsx`). What moves there (`Life.tsx`) comes with the light of a star, unless the menu asks for a valley full of life (`REVEALS` in `season.ts`), and the weather for every sky. `company.ts` draws one scene with people an evening under each constellation, drawn in `People.tsx`: skaters, a sledge or a snowman while the lake is frozen, from 11 December to 18 February, a picnic or a kite in spring, bathers, a rowing boat, a jump from the jetty or a campfire in summer, walkers in autumn. `Nature.tsx` draws the animals and the weather, on some evenings: swallows, geese, fireflies, mist, the flight of the heron and a cat on the bench.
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
- 2026-12-31 · One interface, the sky told in sentences: the classic one and the read-only mode are gone, and so are the places of the stars, which the sky works out by itself. Looking at one galaxy at a time is for later.
- 2026-12-31 · The whole valley can be seen without lighting its stars, if the menu says so: it was the reward of the stars, but the app must be pleasant from the first day.
