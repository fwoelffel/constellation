import { mkdirSync } from "node:fs";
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

/** The tag or, without one, the commit. The CI gives them; there are none elsewhere. */
const { GITHUB_REF_TYPE, GITHUB_REF_NAME, GITHUB_SHA = "" } = process.env;
const build = GITHUB_REF_TYPE === "tag" ? GITHUB_REF_NAME : GITHUB_SHA.slice(0, 7);

export default defineConfig({
  plugins: [react(), skyApi],
  define: {
    "import.meta.env.BUILD_NAME": JSON.stringify(build),
    "import.meta.env.BUILD_DAY": JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
});
