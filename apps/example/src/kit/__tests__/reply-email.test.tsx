import { fireEvent, screen } from "@testing-library/react-native";
import { FAILURE_LINES } from "../posts";
import { ANSWERED_FAILURES, press, typeTitle } from "../test/acts";
import { openBugReport, openFeedback } from "../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn(async () => Promise.reject(new Error("no window"))) }));

const EMAIL = "sam@example.com";
const typeEmail = (text: string) => fireEvent.changeText(screen.getByLabelText("Email for replies"), text);

async function send(open: typeof openFeedback, status: "written" | "held" = "written") {
  const kit = await open();
  kit.board.nextStatus = status;
  await typeTitle("Bigger text");
  await press(kit.user, "Send");
  await screen.findByLabelText("Email for replies");
  return kit;
}

test.each([
  ["posted feedback", openFeedback, "written", "D_1"],
  ["held feedback", openFeedback, "held", "D_1"],
  ["a posted bug", openBugReport, "written", "I_1"],
] as const)("KIT-04 I save an email for replies to %s and stop it", async (_post, open, status, id) => {
  const { board, user } = await send(open, status);
  await typeEmail(` ${EMAIL} `);
  await press(user, "Save");

  expect(await screen.findByText("Replies go to")).toBeOnTheScreen();
  expect(screen.getByText(EMAIL)).toBeOnTheScreen();
  expect(screen.queryByLabelText("Email for replies")).toBeNull();
  expect([...board.emails]).toEqual([[id, EMAIL]]);

  await press(user, "Stop emails");
  expect(await screen.findByLabelText("Email for replies")).toHaveDisplayValue("");
  expect(screen.queryByText(EMAIL)).toBeNull();
  expect([...board.emails]).toEqual([]);
});

test("KIT-04 Save is off until the email is valid, and Return saves it", async () => {
  const { board } = await send(openFeedback);
  const field = () => screen.getByLabelText("Email for replies");
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  await typeEmail("sam@example");
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  await fireEvent(field(), "submitEditing");
  expect([...board.emails]).toEqual([]);

  await typeEmail(EMAIL);
  expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  await fireEvent(field(), "submitEditing");
  expect(await screen.findByText("Replies go to")).toBeOnTheScreen();
  expect([...board.emails.values()]).toEqual([EMAIL]);
});

test("KIT-04 an email that cannot be saved shows the offline line and stays, and editing it clears the line", async () => {
  const { board, user } = await send(openFeedback);
  board.failures.set("feedback-email-post", ANSWERED_FAILURES.offline);
  await typeEmail(EMAIL);
  await press(user, "Save");

  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.offline);
  expect(screen.getByLabelText("Email for replies")).toHaveDisplayValue(EMAIL);
  await typeEmail(`${EMAIL}.au`);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("KIT-04 emails that cannot be stopped say so and stay on", async () => {
  const { board, user } = await send(openFeedback);
  await typeEmail(EMAIL);
  await press(user, "Save");
  await screen.findByText(EMAIL);
  board.failures.set("feedback-email-delete", ANSWERED_FAILURES.offline);
  await press(user, "Stop emails");

  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE_LINES.offline);
  expect(screen.getByText(EMAIL)).toBeOnTheScreen();
  expect([...board.emails.values()]).toEqual([EMAIL]);
});
