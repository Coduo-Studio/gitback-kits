import { expect, test } from "@playwright/test";
import { boxOf, button, detailsField, dragImageOver, emailField, openFeedback, titleField } from "./feedback-page.ts";
import { takePicture } from "./picture.ts";
import { STAGING_URL } from "./servers.ts";

const SPACE_ABOVE_PHONE_KEYBOARD = { width: 390, height: 410 };
const FIRST_MATCH = "Export a board to CSV";
const LAST_MATCH = "Share a read-only copy of a board";

test("WEB-03 I see matches between the details and the buttons, Vote, take it back and send mine anyway", async ({ page }, testInfo) => {
  const dialog = await openFeedback(page);
  await expect(button(dialog, "Send")).toBeDisabled();
  await takePicture(page, testInfo, "feedback-write");

  await titleField(dialog).pressSequentially("Export a board");
  const matches = dialog.getByRole("list", { name: "Posts like this" });
  await expect(matches.getByRole("listitem")).toHaveCount(3);
  const details = detailsField(dialog);
  const matchesHeading = dialog.getByRole("heading", { name: "Someone asked this already" });
  await expect(async () => {
    expect((await boxOf(matchesHeading)).top).toBeGreaterThanOrEqual((await boxOf(details)).bottom);
    const matchesBottom = (await boxOf(matches)).bottom;
    expect(matchesBottom).toBeLessThanOrEqual((await boxOf(button(dialog, "Cancel"))).top);
    expect(matchesBottom).toBeLessThanOrEqual((await boxOf(button(dialog, "Send"))).top);
  }).toPass({ timeout: 5_000 });
  for (const shown of [details, matches, button(dialog, "Cancel"), button(dialog, "Send")]) await expect(shown).toBeInViewport({ ratio: 1 });
  await takePicture(page, testInfo, "feedback-matches");

  await details.fill("I send it to people outside the team.");
  const drag = await dragImageOver(page, testInfo, details);
  await drag.drop();
  await expect(dialog.getByAltText("Attached image")).toBeVisible();
  const firstMatch = matches.getByRole("listitem").filter({ hasText: FIRST_MATCH });
  await firstMatch.getByRole("button").click();
  await expect(firstMatch.getByRole("button")).toHaveText("Voted 15");
  await expect(button(dialog, "Done")).toBeEnabled();
  await expect(button(dialog, "Send mine anyway")).toBeEnabled();
  await takePicture(page, testInfo, "feedback-voted");

  await firstMatch.getByRole("button").click();
  await expect(firstMatch.getByRole("button")).toHaveText("Vote 14");
  await expect(button(dialog, "Send mine anyway")).toHaveCount(0);

  await firstMatch.getByRole("button").click();
  await button(dialog, "Send mine anyway").click();
  await expect(dialog.getByRole("heading", { name: "Feature request sent" })).toBeVisible();
  await expect(dialog).toContainText("Export a board");
});

test("WEB-03 a spinner shows in the title while the first search runs", async ({ page }, testInfo) => {
  const neverAnswer = () => {};
  await page.route("**/api/v1/**", neverAnswer);
  const dialog = await openFeedback(page, { url: STAGING_URL });
  await titleField(dialog).fill("Export");
  await expect(dialog.getByRole("status", { name: "Looking for matches" })).toBeVisible();
  await takePicture(page, testInfo, "feedback-looking");
});

test("WEB-02 I drop an image on the dialog and send it with a bug", async ({ page }, testInfo) => {
  const dialog = await openFeedback(page);
  const drag = await dragImageOver(page, testInfo, detailsField(dialog));
  await expect(dialog.getByText("Drop image")).toBeVisible();
  await takePicture(page, testInfo, "feedback-image-dragged-over");
  await drag.drop();
  await expect(dialog.getByText("Drop image")).toHaveCount(0);
  await expect(dialog.getByAltText("Attached image")).toBeVisible();

  await button(dialog, "Bug").click();
  await titleField(dialog).fill("Dragged card jumps back");
  await detailsField(dialog).fill("Dragging a card to another column puts it back after a second.");
  await expect(dialog.getByAltText("Attached image")).toBeVisible();
  await expect(dialog).toContainText("v1.4.2 · macOS 27.2");
  await takePicture(page, testInfo, "feedback-bug");

  await button(dialog, "Send").click();
  await expect(dialog.getByRole("heading", { name: "Bug report sent" })).toBeVisible();
  await expect(dialog).toContainText("Dragged card jumps back");
});

test("WEB-06 after a post is sent I save an email for replies, then stop the emails", async ({ page }, testInfo) => {
  const dialog = await openFeedback(page);
  await titleField(dialog).fill("Dark mode for the calendar");
  await button(dialog, "Send").click();
  await expect(dialog.getByRole("heading", { name: "Feature request sent" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "View post" })).toBeVisible();
  await takePicture(page, testInfo, "feedback-sent");

  await emailField(dialog).fill("maya@example.com");
  await button(dialog, "Save").click();
  await expect(dialog).toContainText("Replies go to");
  await expect(dialog).toContainText("maya@example.com");
  await takePicture(page, testInfo, "feedback-email-saved");

  await button(dialog, "Stop emails").click();
  await expect(emailField(dialog)).toHaveValue("");
  await expect(dialog).not.toContainText("Replies go to");
});

test("WEB-06 a held post says it waits for the team and has no link", async ({ page }, testInfo) => {
  const dialog = await openFeedback(page, { nextAnswer: "held" });
  await titleField(dialog).fill("Dark mode for the calendar");
  await button(dialog, "Send").click();
  await expect(dialog).toContainText("It will be public once the team approves it.");
  await expect(dialog.getByRole("link", { name: "View post" })).toHaveCount(0);
  await takePicture(page, testInfo, "feedback-held");
});

test("WEB-06 a failed send says so and keeps what I wrote and the matches", async ({ page }, testInfo) => {
  const dialog = await openFeedback(page, { nextAnswer: "failed" });
  await titleField(dialog).fill("Export a board");
  await detailsField(dialog).fill("I send it to people outside the team.");
  await expect(dialog.getByRole("listitem")).toHaveCount(3);
  await button(dialog, "Send").click();
  await expect(dialog.getByRole("alert")).toHaveText("Couldn't send. Try again.");
  await expect(button(dialog, "Try again")).toBeEnabled();
  await expect(titleField(dialog)).toHaveValue("Export a board");
  await expect(detailsField(dialog)).toHaveValue("I send it to people outside the team.");
  await expect(dialog.getByRole("listitem")).toHaveCount(3);
  await takePicture(page, testInfo, "feedback-failed");
});

test("WEB-06 above a phone's keyboard a failed send keeps the title, its line and the buttons in view, and I can scroll to the last match", async ({
  page,
  isMobile,
}, testInfo) => {
  test.skip(!isMobile, "only a phone has a keyboard over the page");
  await page.setViewportSize(SPACE_ABOVE_PHONE_KEYBOARD);
  const dialog = await openFeedback(page, { nextAnswer: "failed" });
  await titleField(dialog).fill("Export a board");
  await expect(dialog.getByRole("listitem")).toHaveCount(3);
  await button(dialog, "Send").click();

  const alwaysInView = [
    dialog.getByRole("heading", { name: "Feedback & Bugs" }),
    dialog.getByRole("alert"),
    button(dialog, "Cancel"),
    button(dialog, "Try again"),
  ];
  for (const shown of alwaysInView) await expect(shown).toBeInViewport({ ratio: 1 });
  const lastMatch = dialog.getByRole("listitem").filter({ hasText: LAST_MATCH });
  await expect(lastMatch).not.toBeInViewport({ ratio: 1 });
  await takePicture(page, testInfo, "feedback-failed-above-keyboard");

  await detailsField(dialog).hover();
  await page.mouse.wheel(0, 1_000);
  await expect(lastMatch).toBeInViewport({ ratio: 1 });
  for (const shown of alwaysInView) await expect(shown).toBeInViewport({ ratio: 1 });
  await takePicture(page, testInfo, "feedback-last-match-above-keyboard");
});

test("WEB-01 what I typed stays when I change the type, and only Bug shows the app version and OS", async ({ page }) => {
  const dialog = await openFeedback(page);
  await titleField(dialog).fill("The calendar is quick now");
  await detailsField(dialog).fill("Thank you.");
  for (const type of ["Bug", "Feedback"]) {
    await button(dialog, type).click();
    await expect(button(dialog, type)).toHaveAttribute("aria-pressed", "true");
    await expect(titleField(dialog)).toHaveValue("The calendar is quick now");
    await expect(detailsField(dialog)).toHaveValue("Thank you.");
    await expect(dialog.getByText("v1.4.2 · macOS 27.2")).toHaveCount(type === "Bug" ? 1 : 0);
  }
  await button(dialog, "Send").click();
  await expect(dialog.getByRole("heading", { name: "Feedback sent" })).toBeVisible();
});

test("WEB-04 after a reload the email I saved fills the field for my next post, and Support", async ({ page }) => {
  const sendPost = async () => {
    const dialog = await openFeedback(page);
    await titleField(dialog).fill("Dark mode for the calendar");
    await button(dialog, "Send").click();
    await expect(dialog.getByRole("heading", { name: "Feature request sent" })).toBeVisible();
    return dialog;
  };
  const first = await sendPost();
  await emailField(first).fill("maya@example.com");
  await button(first, "Save").click();
  await expect(first).toContainText("Replies go to");

  const next = await sendPost();
  await expect(emailField(next)).toHaveValue("maya@example.com");
  await button(next, "Done").click();
  await page.getByRole("button", { name: "Support" }).click();
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Your email" })).toHaveValue("maya@example.com");
});
