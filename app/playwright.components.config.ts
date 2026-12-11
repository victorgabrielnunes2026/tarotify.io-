import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/components",
  fullyParallel: true,
  workers: 2,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:5174", trace: "retain-on-failure" },
  projects: [
    { name: "components-desktop", use: devices["Desktop Chrome"] },
    {
      name: "components-mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: {
    command: "vite --config tests/ui/vite.config.mjs",
    url: "http://127.0.0.1:5174",
    reuseExistingServer: false,
    timeout: 60000,
  },
});
