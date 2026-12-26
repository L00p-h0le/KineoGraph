import { defineConfig } from "@playwright/test"

const port = 4123
export default defineConfig({
  testDir: "tests/browser",
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  projects: [
    { name: "site", testIgnore: /drop-in/ },
    { name: "drop-in", testMatch: /drop-in/, dependencies: ["site"], fullyParallel: false },
  ],
  use: { baseURL: `http://localhost:${port}`, channel: "chrome", permissions: ["clipboard-read", "clipboard-write"], colorScheme: "dark" },
  webServer: { command: `node tests/browser/serve.ts ${port}`, url: `http://localhost:${port}/components`, timeout: 120_000 },
})
