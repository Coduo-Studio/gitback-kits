import { expect, test } from "@playwright/test";
import { takePicture } from "./picture.ts";

test("WEB-05 I open Support, send a message and see where the reply goes", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Support" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Message" }).fill("I was charged twice this month.");
  await dialog.getByRole("textbox", { name: "Your email" }).fill("maya@example.com");
  await expect(dialog.getByRole("button", { name: "Send" })).toBeInViewport({ ratio: 1 });
  await takePicture(page, testInfo, "support-written");

  await dialog.getByRole("button", { name: "Send" }).click();
  await expect(dialog).toContainText("maya@example.com");
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  await takePicture(page, testInfo, "support-sent");
});
