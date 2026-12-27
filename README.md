# Constellation

**Your goals are not a to-do list. They are a sky.**

Every goal is a star. Link the ones that serve each other, and watch constellations light up as you achieve them.

**[Try the demo](https://constellation.fwoelffel.me/?sky=demo-sky.json)**, or [start your own sky](https://constellation.fwoelffel.me): it stays in your browser.

![A sky of goals: achieved ones shine in gold, the others wait to be lit, and the notebook lists what comes next](docs/sky.webp)

## Why
Goals set in January are easily forgotten by February. A list shows what is left to do, but not how it fits together, nor how far you have come.

Constellation is made for the few times a year when you look up: set your goals, link them, then come back when you feel like it. One glance tells you where you are. It never nags: no reminders, no notifications.

## What it does
- **Goals that connect.** Break a goal into sub-goals, as deep as you like. One sub-goal can serve several goals: cooking at home helps you run a marathon *and* pay for the trip.
- **Progress without data entry.** Check a star and it lights up. When the last sub-goal is done, the goal above it lights up too, and so on up the sky.
- **What matters now.** The notebook lists what is overdue, what is due within 30 days and what you can do next.
- **Galaxies.** Group goals by theme, such as health or travel, and look at one at a time.
- **A sky that tidies itself.** Stars find their own place, and one button lays everything out again.
- **Yours.** No account and no tracking. Your sky stays in your browser, or in one file on your own server. Export it whenever you want.
- **Calm.** One button pauses the sky, “Reduce motion” is respected, and everything works with the keyboard.

![The card of a goal: its due date, its progress, the goal it serves and its sub-goals, while the rest of the sky fades](docs/goal.webp)

## What people can use it for
- **The goals of a year.** Set them in January, light them up as you go, and see in December what the year looked like.
- **A big project.** Moving abroad, writing a book, changing careers: start from the dream, and split it until the next step is obvious.
- **Learning something.** Map a skill as smaller ones, and see which of them unlock the next.
- **Showing where you stand.** Export a sky, put the file next to the app, and open it in read-only mode: `?sky=<address of the file>&readonly=true`. On another site, the file must allow it to be read (CORS).

## Try it
You need the version of Node given in `.nvmrc`.

```bash
npm ci
npm run dev
```

Open the address it prints: the sky is yours to fill, and it is kept in the browser. To look around first, add `?sky=/docs/demo-sky.json` to the address. It opens the sky of the pictures above and leaves yours alone.

## On a phone
Open the address in the browser of the phone. Added to the home screen, it opens like an app, without the bars of the browser. The icon always opens your own sky, even if you add it from the address of a shared one.

> **Safari, on a Mac as well as on an iPhone or an iPad, deletes the sky of a site you have not used for a while**: after seven days of browsing without a visit to it. The home screen of a phone is not concerned. If you already have a sky in Safari, export it first: the app on the home screen starts empty, and you import the file there.

Between two devices, export the sky from one and import it into the other, or [host it](#host-your-sky).

## Host your sky
A container serves the app and keeps the sky in a file, `sky.json`, so that you find it on all your devices.

> **There is no login.** Anyone who can reach the address can read and change the sky. Do not expose it to the Internet: keep it on your network or behind a VPN.

An example of `compose.yaml` with Traefik. Replace the domain name and the network with yours:

```yaml
services:
  constellation:
    build: https://github.com/fwoelffel/constellation.git#main
    restart: unless-stopped
    volumes:
      - ./data:/data
    networks: [proxy]
    labels:
      - traefik.enable=true
      - traefik.http.routers.constellation.rule=Host(`constellation.example.lan`)
      - traefik.http.routers.constellation.tls=true
      - traefik.http.services.constellation.loadbalancer.server.port=8080
networks:
  proxy:
    external: true
```

Before the first start, create the folder of the sky and give it to the user of the container (1000):

```bash
mkdir -p data && sudo chown 1000:1000 data
```

Then start it. The same command updates it:

```bash
docker compose up -d --build
```

- **Keep HTTPS**: over plain HTTP, browsers refuse to create goals.
- **Keep the `Host` rule and do not publish the port**: this is what stops another site, open in your browser, from reaching your sky.
- **Another user**: add `user: "1234:1234"` to the service, and give them the folder.
- **Going back to a version**: replace `#main` with the full hash of a commit.
- **Editing the file by hand**: the app shows the new content as soon as you come back to the page.
- **Moving an existing sky**: export it from the old address, then import it into the new one.
- **Backups**: none are made. A deletion is final.

## Develop
```bash
npm run dev:server
```

starts the app in server mode, with the sky in `data/sky.json`.

```bash
./scripts/check.sh
```

checks the code. `E2E=1 ./scripts/check.sh` adds the tests in a browser.

The rules for commits, code and tests are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License
[MIT](LICENSE)
