# Host your sky
A container serves the app and keeps the sky in a file, `sky.json`, so that you find it on all your devices.

> **There is no login.** Anyone who can reach the address can read and change the sky. Do not expose it to the Internet: keep it on your network or behind a VPN.

An example of `compose.yaml` with Traefik. Replace the domain name and the network with yours:

```yaml
services:
  constellation:
    image: ghcr.io/fwoelffel/constellation:latest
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
docker compose up -d --pull always
```

- **Keep HTTPS**: over plain HTTP, browsers refuse to create goals.
- **Keep the `Host` rule and do not publish the port**: this is what stops another site, open in your browser, from reaching your sky.
- **On ARM**, such as a Raspberry Pi: the published image is for x86-64 only. Replace the `image` line with `build: https://github.com/fwoelffel/constellation.git#main`, and update with `docker compose up -d --build`.
- **Another user**: add `user: "1234:1234"` to the service, and give them the folder.
- **Going back to a version**: replace `latest` with one of the [published versions](https://github.com/fwoelffel/constellation/pkgs/container/constellation). For any other commit, replace the `image` line with `build: https://github.com/fwoelffel/constellation.git#` followed by its full hash.
- **Editing the file by hand**: the app shows the new content as soon as you come back to the page.
- **Moving an existing sky**: export it from the old address, then import it into the new one.
- **Backups**: none are made. A deletion is final.
