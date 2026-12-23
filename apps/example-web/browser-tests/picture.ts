import type { Page, TestInfo } from "@playwright/test";

export const takePicture = (page: Page, testInfo: TestInfo, state: string) =>
  page.screenshot({ path: `test-results/pictures/${state}-${testInfo.project.name}.png`, animations: "disabled" });
