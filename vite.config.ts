import { execSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** "npm run dev:server": the sky is kept in data/sky.json. */
const skyApi: Plugin = {
  name: "sky-api",
  configureServer(server) {
    if (server.config.mode !== "server") return;
    mkdirSync("data", { recursive: true });
    let api: Promise<ReturnType<typeof import("./src/server/sky-api").createSkyApi>> | undefined;
    server.middlewares.use("/api/sky", async (request, response) => {
      api ??= server.ssrLoadModule("/src/server/sky-api.ts").then((module) => module.createSkyApi("data"));
      await (await api)(request, response);
    });
  },
};

/** The service worker of the browser mode, with the list of its files. The server mode does without: its server already lets them be kept for good. */
const serviceWorker: Plugin = {
  name: "service-worker",
  apply: (_, { command, mode }) => command === "build" && mode !== "server",
  generateBundle(_, bundle) {
    const files = JSON.stringify(Object.keys(bundle).map((name) => `/${name}`));
    const source = readFileSync(new URL("./src/service-worker.js", import.meta.url), "utf8").replace("__FILES__", () => files);
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  },
};

/** The tag or, without one, the commit, with "-dirty" when files have changed since. */
function nameBuild() {
  const { GITHUB_REF_TYPE, GITHUB_REF_NAME, GITHUB_SHA } = process.env; // of the CI: its Docker image is built without Git
  if (GITHUB_SHA) return GITHUB_REF_TYPE === "tag" ? GITHUB_REF_NAME : GITHUB_SHA.slice(0, 7);
  const git = 'git describe --tags --exact-match --dirty || git describe --always --exclude="*" --abbrev=7 --dirty';
  try {
    return execSync(git, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return ""; // neither the CI nor Git
  }
}

export default defineConfig({
  plugins: [react(), skyApi, serviceWorker],
  define: {
    "import.meta.env.BUILD_NAME": JSON.stringify(nameBuild()),
    "import.meta.env.BUILD_DAY": JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
});
