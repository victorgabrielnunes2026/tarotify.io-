import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 2,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:8787", trace: "retain-on-failure" },
  projects: [
    { name: "worker-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "worker-mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: { command: "npm run preview:cloudflare", url: "http://127.0.0.1:8787", reuseExistingServer: !process.env.CI, timeout: 120000 },
});
