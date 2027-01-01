<div align="center">

# Constellation

**Your goals are not a to-do list. They are a sky.**

Every goal is a star, above a valley in the dark. Light one when you achieve it: its light climbs to the goals it serves, and the land below comes to life.

<a href="https://constellation.fwoelffel.me/?sky=demo-sky.json"><img src="docs/try-the-demo.svg" alt="Try the demo" width="196" height="52"></a>

Nothing to install, no account. Or [start your own sky](https://constellation.fwoelffel.me): it stays in your browser.

<a href="https://constellation.fwoelffel.me/?sky=demo-sky.json">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/sky.webp">
    <img src="docs/lighting.webp" alt="Night over a valley and its lake. A star is lit: its light climbs to the goal above, which lights up in turn, and a farm and an orchard come out of the dark on the ground.">
  </picture>
</a>

</div>

## Why
Goals set in January are easily forgotten by February. A list shows what is left to do, but not how it fits together, nor how far you have come.

Constellation is made for the few times a year when you look up: set your goals, link them, then come back when you feel like it. It never nags: no reminders, no notifications.

## An evening under your sky
You arrive on a hill, above a valley and its lake. A few sentences tell you what has changed since your last visit, and which dates are drawing near. The lower a star hangs, the sooner its day.

Then the visit goes from one constellation to the next, and asks about what matters now. Is it done? Light the star. Its light climbs to the goals it serves, and something comes out of the dark in the valley: an old oak, a jetty on the lake, a windmill with a lamp at its door. By the time every star is lit, you can see the whole valley.

![The sky turned to one constellation. Below it, sentences tell the date of the open star, what it helps and which stars help it; the words that can be pressed are underlined.](docs/goal.webp)

## What it does
- **Sentences, not forms.** The words that tell your goals are also the way to change them: press a date, a title or a link, right where you read it.
- **Goals that connect.** Break a goal into smaller ones, as deep as you like. One star can help several: cooking at home helps you run a marathon *and* pay for the trip.
- **Progress without data entry.** When the last star that helps a goal is lit, the goal lights up too, and so on up the sky.
- **Failure has its place.** A star that failed goes back to dust, and keeps its links. You can always try again.
- **Every star, in writing.** The whole sky on one page, beside the landscape on a large screen. It is also the quickest place to write many at once.
- **Galaxies.** Gather goals by theme, such as health or travel: put a star in one from its own page, and look at one galaxy alone when you want to.
- **A look ahead.** Let the days pass, and see which stars touch the horizon, and when.
- **A living valley.** It follows the seasons, by day or by night like the theme of the system: skaters on the frozen lake, picnics in spring, fireflies and swallows on some evenings. It comes to life as your stars light up or, if you would rather enjoy it at once, all of it from the first day.
- **Three styles.** Smooth hills in the greens of a summer night, a small paper model, pastel by day and dusk by night, or a cosy diorama of wooden houses and thick grass. The menu goes from one to the other.
- **A sky to show.** Hide your goals from the menu: the stars and the valley stay, without a word about what they stand for.
- **Yours.** No account and no tracking. Your sky stays in your browser, or in one file on your own server. Export it whenever you want.
- **In English and in French.** It follows your browser, and the menu changes it.
- **Calm.** You can hold the valley still, “Reduce motion” is respected, and everything works with the keyboard.

## What people can use it for
- **The goals of a year.** Set them in January, light them up as you go, and see in December what the year looked like.
- **A big project.** Moving abroad, writing a book, changing careers: start from the dream, and split it until the next step is obvious.
- **Learning something.** Map a skill as smaller ones, and see which of them unlock the next.
- **Showing where you stand.** Export your sky, publish the file on a site that lets others read it (CORS), and share `https://constellation.fwoelffel.me/?sky=<address of the file>`. Whoever opens it can try things out, but nothing they change is kept. The file also holds the history of your goals, such as old titles and past failures: open it in a text editor and delete its `journal` entry if you would rather not share that.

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
