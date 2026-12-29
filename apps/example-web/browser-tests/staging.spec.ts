import { expect, test, type Locator } from "@playwright/test";
import { button, detailsField, dragImageOver, emailField, openFeedback, titleField } from "./feedback-page.ts";
import { takePicture } from "./picture.ts";
import { STAGING_KEY } from "./servers.ts";

const STAGING_ANSWER_TIMEOUT_MS = 20_000;
const POSTED_BY = "Sent by apps/example-web/browser-tests/staging.spec.ts.";
test.skip(!STAGING_KEY, "Set GITBACK_STAGING_KEY to the staging test Board's publishable key.");

const uniqueTitle = (what: string) => `Browser test ${what} ${new Date().toISOString()}`;

const sendAndSeeScreen = async (dialog: Locator, sentOrHeldHeading: string, title: string) => {
  await button(dialog, "Send").click();
  await expect(dialog.getByRole("heading", { name: sentOrHeldHeading })).toBeVisible({ timeout: STAGING_ANSWER_TIMEOUT_MS });
  await expect(dialog).toContainText(title);
};

test("WEB-08 on staging I send a feature request", async ({ page }, testInfo) => {
  const title = uniqueTitle("feature request");
  const dialog = await openFeedback(page);
  await titleField(dialog).fill(title);
  await detailsField(dialog).fill(POSTED_BY);
  await sendAndSeeScreen(dialog, "Feature request sent", title);
  await takePicture(page, testInfo, "feature-request-sent");
});

test("WEB-08 on staging I send a bug with an image", async ({ page }, testInfo) => {
  const title = uniqueTitle("bug");
  const dialog = await openFeedback(page);
  await button(dialog, "Bug").click();
  await titleField(dialog).fill(title);
  await detailsField(dialog).fill(POSTED_BY);
  const drag = await dragImageOver(page, testInfo, detailsField(dialog));
  await drag.drop();
  await expect(dialog.getByAltText("Attached image")).toBeVisible();
  await sendAndSeeScreen(dialog, "Bug report sent", title);
  await takePicture(page, testInfo, "bug-sent");
});

test("WEB-08 on staging I send feedback, save an email for replies, then stop the emails", async ({ page }, testInfo) => {
  const title = uniqueTitle("feedback");
  const dialog = await openFeedback(page);
  await button(dialog, "Feedback").click();
  await titleField(dialog).fill(title);
  await detailsField(dialog).fill(POSTED_BY);
  await sendAndSeeScreen(dialog, "Feedback sent", title);

  await emailField(dialog).fill("browser-test@example.com");
  await button(dialog, "Save").click();
  await expect(dialog).toContainText("Replies go to", { timeout: STAGING_ANSWER_TIMEOUT_MS });
  await expect(dialog).toContainText("browser-test@example.com");
  await takePicture(page, testInfo, "feedback-email-saved");

  await button(dialog, "Stop emails").click();
  await expect(emailField(dialog)).toHaveValue("", { timeout: STAGING_ANSWER_TIMEOUT_MS });
  await expect(dialog).not.toContainText("Replies go to");
});
