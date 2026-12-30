<div align="center">

# Constellation

**Your goals are not a to-do list. They are a sky.**

Every goal is a star. Link the ones that serve each other, and watch constellations light up as you achieve them.

<a href="https://constellation.fwoelffel.me/?sky=demo-sky.json"><img src="docs/try-the-demo.svg" alt="Try the demo" width="196" height="52"></a>

Nothing to install, no account. Or [start your own sky](https://constellation.fwoelffel.me): it stays in your browser.

<a href="https://constellation.fwoelffel.me/?sky=demo-sky.json">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/sky.webp">
    <img src="docs/lighting.webp" alt="Two goals are checked in the notebook. Each star lights up and sends its light to the goal above, until a whole constellation shines.">
  </picture>
</a>

</div>

## Why
Goals set in January are easily forgotten by February. A list shows what is left to do, but not how it fits together, nor how far you have come.

Constellation is made for the few times a year when you look up: set your goals, link them, then come back when you feel like it. One glance tells you where you are. It never nags: no reminders, no notifications.

## What it does
- **Goals that connect.** Break a goal into sub-goals, as deep as you like. One sub-goal can serve several goals: cooking at home helps you run a marathon *and* pay for the trip.
- **Progress without data entry.** Check a star and it lights up. When the last sub-goal is done, the goal above it lights up too, and so on up the sky. Finish a whole constellation, and all of it shines at once.
- **Failure has its place.** Mark a goal as failed: its star dies quietly and leaves an ember, with its links intact. You can always try again.
- **What matters now.** The notebook lists what is overdue, what is due within 30 days and what you can do next.
- **Galaxies.** Group goals by theme, such as health or travel, and look at one at a time.
- **A sky that tidies itself.** Stars find their own place, and one button lays everything out again.
- **Yours.** No account and no tracking. Your sky stays in your browser, or in one file on your own server. Export it whenever you want.
- **In English and in French.** It follows your browser, and the menu changes it.
- **Calm.** One button pauses the sky, “Reduce motion” is respected, and everything works with the keyboard.

![The card of a goal: its due date, its progress, the goal it serves and its sub-goals, while the rest of the sky fades](docs/goal.webp)

## What people can use it for
- **The goals of a year.** Set them in January, light them up as you go, and see in December what the year looked like.
- **A big project.** Moving abroad, writing a book, changing careers: start from the dream, and split it until the next step is obvious.
- **Learning something.** Map a skill as smaller ones, and see which of them unlock the next.
- **Showing where you stand.** Export a sky, put the file next to the app, and open it in read-only mode: `?sky=<address of the file>&readonly=true`. On another site, the file must allow it to be read (CORS). The file also holds the history of your goals, such as old titles and past failures: remove `journal` from it if you would rather not share that.

## On a phone
Open the address in the browser of the phone. Added to the home screen, it opens like an app, without the bars of the browser. The icon always opens your own sky, even if you add it from the address of a shared one.

> **Safari, on a Mac as well as on an iPhone or an iPad, deletes the sky of a site you have not used for a while**: after seven days of browsing without a visit to it. The home screen of a phone is not concerned. If you already have a sky in Safari, export it first: the app on the home screen starts empty, and you import the file there.

Between two devices, export the sky from one and import it into the other, or [host it](#host-your-sky).

## Host your sky
Want the same sky on all your devices? A container serves the app and keeps the sky in one file, on your own server. [How to host it](docs/hosting.md), with a `compose.yaml` to copy.

> **There is no login.** Anyone who can reach the address can read and change the sky. Do not expose it to the Internet: keep it on your network or behind a VPN.

## Develop
You need the version of Node given in `.nvmrc`.

```bash
npm ci
npm run dev
```

Open the address it prints. To see the sky of the pictures above, add `?sky=/docs/demo-sky.json` to it: yours is left alone.

`npm run dev:server` starts the app in server mode, with the sky in `data/sky.json`.

```bash
npm run check
```

checks the code. `npm run test:e2e` runs the tests in a browser, once `npx playwright install` has downloaded the browsers.

The rules for commits, code and tests are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License
[MIT](LICENSE)
