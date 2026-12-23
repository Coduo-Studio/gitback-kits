import { defineConfig } from "@playwright/test";

const SAMPLE_DATA_URL = "http://localhost:5173";

export default defineConfig({
  testDir: "./browser-tests",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: SAMPLE_DATA_URL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "wide-dark", use: { viewport: { width: 1280, height: 800 }, colorScheme: "dark" } },
    { name: "wide-light", use: { viewport: { width: 1280, height: 800 }, colorScheme: "light" } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true } },
  ],
  webServer: { command: "pnpm dev --port 5173 --strictPort", url: SAMPLE_DATA_URL, reuseExistingServer: !process.env.CI },
});
