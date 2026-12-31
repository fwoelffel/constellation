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

export default defineConfig({
  plugins: [react(), skyApi],
  define: {
    "import.meta.env.BUILD_NUMBER": JSON.stringify(process.env.GITHUB_RUN_NUMBER ?? ""), // of the CI; none elsewhere
    "import.meta.env.BUILD_DAY": JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
});
