import { defineConfig } from "@playwright/test";
import { SAMPLE_DATA_ENV, SAMPLE_DATA_PORT, SAMPLE_DATA_URL, STAGING_ENV, STAGING_PORT, STAGING_URL } from "./browser-tests/servers.ts";

const STAGING_TESTS = "staging.spec.ts";
const WIDE_DARK = { viewport: { width: 1280, height: 800 }, colorScheme: "dark" } as const;

export default defineConfig({
  testDir: "./browser-tests",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: SAMPLE_DATA_URL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "wide-dark", testIgnore: STAGING_TESTS, use: WIDE_DARK },
    { name: "wide-light", testIgnore: STAGING_TESTS, use: { ...WIDE_DARK, colorScheme: "light" } },
    {
      name: "phone",
      testIgnore: STAGING_TESTS,
      use: { viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true, isMobile: true },
    },
    { name: "staging", testMatch: STAGING_TESTS, use: { ...WIDE_DARK, baseURL: STAGING_URL, trace: "off" } },
  ],
  webServer: [
    {
      command: `pnpm dev --port ${SAMPLE_DATA_PORT} --strictPort`,
      url: SAMPLE_DATA_URL,
      env: SAMPLE_DATA_ENV,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm dev --mode staging --port ${STAGING_PORT} --strictPort`,
      url: STAGING_URL,
      env: STAGING_ENV,
      reuseExistingServer: false,
    },
  ],
});
