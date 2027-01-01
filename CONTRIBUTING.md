# Contributing

For people and coding agents alike. `CLAUDE.md` imports this file; it also holds the architecture, the commands and the decisions.

## Before you start
- **A feature**: read `PRODUCT.md` first. Constellation is a personal tool, and "Lasting limits" lists what it will not do. From outside, open an issue before writing code.
- **Anything visible**: read `DESIGN.md` first, and use the vocabulary of `PRODUCT.md` (star, galaxy, valley…) in the interface and in the code.

## Branches
- Trunk-based: short branches from `main`, named `<type>/<topic>` with the types below, such as `feat/due-dates`.
- Every change goes through a pull request, squashed into `main` once it is up to date and the CI has passed.

## Commits
[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `<type>(<scope>): <subject>`

| Type | For |
| --- | --- |
| `feat` | something new for the person using the app or hosting it |
| `fix` | a bug they could meet |
| `perf` | same behaviour, faster or lighter |
| `refactor` | same behaviour, other code |
| `test` | tests only |
| `docs` | documentation only |
| `build` | dependencies, Vite, Docker image |
| `ci` | GitHub workflows |
| `chore` | the rest |

- **Scope**: the layer, when the change sits in one: `domain`, `application`, `adapters`, `ui`, `server`. Otherwise none.
- **Subject**: in English, imperative, lower case, no full stop, 72 characters at most for the whole line. It says what changes for the user or the reader, not which files moved.
- **Body**: optional, a line or two on why. Leave out what the diff or the README already says.
- **Trailers**: only `BREAKING CHANGE:` and issue references. Tools and agents do not sign.
- **Breaking** (`!` after the type or scope, and a `BREAKING CHANGE:` line saying what to do): a saved or exported sky no longer opens, a URL parameter changes meaning, or a host has to change their setup.
- **One commit, one change**, which passes `npm run check` on its own. A refactoring that prepares a feature is its own commit, before it.

```text
feat(ui): let the sky be paused
fix(server): refuse a sky larger than the limit
build: update Vite to 8.5
feat(adapters)!: keep one file per galaxy
```

## Code
- **Everything is in English**: code, documents, commit messages. The texts of the interface are in `src/ui/locales/en.json` and `fr.json`, never in a component: `t("common.cancel")`, of `src/ui/language.ts`. Call it while rendering, never in a constant of a module: the language can change.
- **A text is a whole sentence**, with `{{names}}` for what varies and `_one` / `_other` for the plural, so that each language keeps its own word order. When something in it can be pressed, `tell` of `src/ui/words.ts` puts it in its place. A test checks that both files have the same keys and names.
- **Rules of goals and links live in `src/domain/`**, as pure functions that return a `Result`. The interface shows the refusal; it does not decide it.
- **Skies already saved must keep opening.** A new field is optional, `parseSky` checks it, and a test opens a sky without it.
- **Sentences built from data** go in `src/ui/wording.ts`.
- **What stands or lives in the valley goes through nothing**: not the water, not what is painted, not one another. Before adding or moving a thing, people, animals or boats:
  - what a star brings gets its place from `roomOn` of `src/ui/diorama/room.ts`, with the width it has in the scene (`sizes` of `places.json`);
  - find the place of who lives there with `rinkOf` (on the lake), `walkOf` (along it), `patchOf` (on the ground) or `runOf` (a slope) of `src/ui/valley.tsx`, never with coordinates of your own, and check all of their way, with their width and height, not only its middle;
  - the code only knows of what is painted in a picture what it is told: `tools/diorama/valley.js` lists the trees, the fences, the boats and the streams, which `make.mjs` writes in `places.json`, and `src/ui/diorama/Land.tsx` gives them to the valley in its `Ground` (`lake`, `isTaken`, `afloat`, `isHidden`, `isRough`, `clearings`). Something new on a picture is declared there too;
  - when there is no room, they do not come: another scene does;
  - test it on many skies in `src/ui/diorama/Land.test.tsx`, then look at the whole way, not one moment of it, near and from afar, on a computer and on a phone.
- **Accessibility is part of the change**: keyboard, visible focus, a name for screen readers, "Reduce motion", and no state given by colour alone.
- **Dependencies**: the latest versions of Node (`.nvmrc`, `engines`, Docker, CI) and of every package. An exception goes in "Decisions" of `CLAUDE.md` with its reason, and is lifted as soon as possible. Dependabot proposes the updates, and the CI merges the minor ones once it has passed. Major versions and GitHub Actions wait for a review. `.nvmrc` and `engines` are not covered: change them by hand along with the Docker image. The server has no dependency, and the app only React and i18next: adding one is a decision to note there too.
- **No secrets** in the code, the tests or the demo sky.

## Tests
- A fix starts with a test that fails without it.
- **Unit tests** sit next to the file (`goal.test.ts`) and cover the logic. **Playwright tests** (`e2e/*.e2e.ts`) cover what only a browser shows: focus, layout, storage, gestures. Reuse `e2e/helpers.ts`.
- In Playwright, wait for a state, not for a fixed time: CI is much slower than your computer. A fixed pause is only for the gesture itself (a finger held still, an animation interrupted) or to show that nothing moves. Find elements by role and name.
- Locally, Playwright reuses whatever already runs on port 4310, even the app of another worktree. `CI=1` makes it start its own, or fail if the port is taken.
- For layout, focus or touch, also run `ENGINES="chromium firefox webkit" npm run test:e2e`: Safari and Firefox have broken there before.

## Before you merge
1. `npm run check` and `npm run test:e2e` exit with 0. A change to documents only can leave out the second.
2. Every document the change makes wrong is updated in the same commit: `README.md`, `PRODUCT.md`, `DESIGN.md`, `CLAUDE.md`.
3. If the interface no longer looks like the pictures of the README, retake them from `docs/demo-sky.json`: 1440 × 860 at double density, with the clock set to 15 May 2027. The animation, `docs/lighting.webp`, lights “Have three friends read it” when the visit reaches “Publish a short story”: 1280 px wide, 15 frames a second, encoded with `img2webp -kmin 1 -kmax 4 -lossy -q 75`. `docs/goal.webp` shows “Run a half marathon” open during the visit.
4. What was not checked is said in the pull request, or to the person who asked for the change.
