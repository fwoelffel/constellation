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
- `src/ui/` — React components; does not know the adapters. `language.ts` holds the language of the interface, `locales/` its texts.
- `src/ui/tonight/` — the next interface, shown by `?tonight`: the sky told in sentences, whose words are the controls. A phone shows one constellation per screen; “Every star” writes them all on one page, which stays beside the sky from 1000px wide. It replaces the current one once it can do as much. Its valley is drawn at one scale, ten units a metre (`motifs.tsx`); what moves there (`Life.tsx`) comes with the light of a star, and the weather for every sky; `company.ts` draws one scene with people an evening under each constellation, drawn in `People.tsx`: skaters, a sledge or a snowman while the lake is frozen, from 11 December to 18 February, a picnic or a kite in spring, bathers, a rowing boat, a jump from the jetty or a campfire in summer, walkers in autumn. `Nature.tsx` draws the animals and the weather, on some evenings: swallows, geese, fireflies, mist, the flight of the heron and a cat on the bench.
- `src/server/` — the server: the app and `/api/sky`. Nothing imports it; it reuses `parseSky`.
- `src/main.tsx` — assembly.
- `public/` — the icons and the manifest, for the home screen of a phone, and the licence of the typeface of `src/ui/tonight/`.

## URL parameters
- `?sky=<path or URL>`: shows that JSON file (the one of the "Export" button) without touching the sky of the browser. Another site must allow it to be read (CORS).
- `?tonight`: the next interface, on the same sky. “Tonight view” and “Classic view”, in the menu of each, go from one to the other; the browser keeps that choice, which `?tonight` or `?tonight=false` overrides. Not there yet: read only (the current interface answers), and one galaxy at a time.
- `?readonly=true`: read only. "Read only", in the menu of the bar, turns it on or off.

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
