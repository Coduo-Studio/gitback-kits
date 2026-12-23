import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";

type OpenOptions = { url?: string; nextAnswer?: "held" | "failed" };

const DRAG_COPIES_THE_FILE = 1;

export const openFeedback = async (page: Page, { url = "/", nextAnswer }: OpenOptions = {}) => {
  await page.goto(url);
  if (nextAnswer) await page.getByLabel("Next answer").selectOption(nextAnswer);
  await page.getByRole("button", { name: "Feedback & Bugs" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Feedback & Bugs" })).toBeVisible();
  return dialog;
};

export const titleField = (dialog: Locator) => dialog.getByRole("textbox", { name: "Title" });
export const detailsField = (dialog: Locator) => dialog.getByRole("textbox", { name: "Details, optional" });
export const emailField = (dialog: Locator) => dialog.getByRole("textbox", { name: "Email for replies" });
export const button = (dialog: Locator, name: string) => dialog.getByRole("button", { name, exact: true });

export const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} is not on the page`);
  return { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height };
};

export const dragImageOver = async (page: Page, testInfo: TestInfo, target: Locator) => {
  const imagePath = testInfo.outputPath("dragged.png");
  await page.screenshot({ path: imagePath });
  const { left, top, right, bottom } = await boxOf(target);
  const browser = await page.context().newCDPSession(page);
    const dragEvent = (type: "dragEnter" | "dragOver" | "drop") =>
    browser.send("Input.dispatchDragEvent", {
      type,
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      data: { items: [], files: [imagePath], dragOperationsMask: DRAG_COPIES_THE_FILE },
    });
  await dragEvent("dragEnter");
  await dragEvent("dragOver");
  return { drop: () => dragEvent("drop") };
};
