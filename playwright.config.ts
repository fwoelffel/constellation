import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4310";
const serverURL = "http://127.0.0.1:4311";
// ENGINES="firefox webkit" (Safari's engine) runs the same tests elsewhere.
const engines = (process.env.ENGINES ?? "chromium").split(" ") as "chromium"[];
// The sky of the server mode: never data/. The workers get it from here too.
process.env.SKY_FOLDER ??= mkdtempSync(join(tmpdir(), "constellation-"));

// The built app of the browser mode, for the tests of its service worker.
process.env.BUILT_FOLDER ??= mkdtempSync(join(tmpdir(), "constellation-built-"));

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  reporter: "list",
  // The machines of the CI are slow, and not always as slow: animations take longer to end there, and so do long journeys.
  timeout: process.env.CI ? 90_000 : 30_000,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  use: {
    baseURL,
    locale: "en-GB",
    timezoneId: "Europe/Paris",
    colorScheme: "dark", // the night, with its fireflies; the tests of the day ask for it
    viewport: { width: 1280, height: 800 },
  },
  projects: [
    ...engines.map((name) => ({ name, testIgnore: "**/e2e/server/**", use: { browserName: name } })),
    // One worker: these tests share the file of one server.
    { name: "server", testDir: "e2e/server", workers: 1, use: { browserName: engines[0]!, baseURL: serverURL } },
  ],
  webServer: [
    {
      command: "npm run dev -- --host 127.0.0.1 --port 4310 --strictPort",
      url: baseURL,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build -- --outDir "${process.env.BUILT_FOLDER}" --emptyOutDir && npm run build:server && node dist-server/main.js "${process.env.SKY_FOLDER}" 4311`,
      url: serverURL,
      reuseExistingServer: false,
    },
  ],
});
