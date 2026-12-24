import { MAX_EMAIL_LENGTH, MAX_SUPPORT_MESSAGE_LENGTH } from "@gitback/core";
import { fireEvent, screen } from "@testing-library/react-native";
import { FAILURE_LINES } from "../posts";
import { ANSWERED_FAILURES, modalToClose, press } from "../test/acts";
import { openSupport } from "../test/render-kit";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));

const MESSAGE = "My subscription doesn't show on my second phone";
const EMAIL = "sam@example.com";

const typeMessage = (text: string) => fireEvent.changeText(screen.getByLabelText("Message"), text);
const typeEmail = (text: string) => fireEvent.changeText(screen.getByLabelText("Your email"), text);
const send = () => screen.getByRole("button", { name: "Send" });

test("SUP-02 Support cannot be sent without a message and a valid email", async () => {
  await openSupport();
  expect(send()).toBeDisabled();
  await typeMessage(MESSAGE);
  expect(send()).toBeDisabled();
  await typeEmail("sam@example");
  expect(send()).toBeDisabled();
  await typeEmail(EMAIL);
  expect(send()).toBeEnabled();
  await typeMessage("  \n ");
  expect(send()).toBeDisabled();
});

test("SUP-02 after sending, Support says where the reply goes, and Done closes", async () => {
  const { board, user } = await openSupport();
  await typeMessage(` ${MESSAGE}\n`);
  await typeEmail(` ${EMAIL} `);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Message sent" })).toBeOnTheScreen();
  expect(screen.getByText(`We'll reply to ${EMAIL}.`)).toBeOnTheScreen();
  expect(board.supportMessages).toEqual([{ message: MESSAGE, email: EMAIL }]);
  await press(user, "Done");
  await modalToClose();
});

test.each([
  ["over the limit", FAILURE_LINES["over-limit"]],
  ["offline", FAILURE_LINES.offline],
] as const)("SUP-02 Support answered with %s keeps the message and email, and Send sends them again", async (answer, line) => {
  const { board, user } = await openSupport();
  board.failures.set("support", ANSWERED_FAILURES[answer]);
  await typeMessage(MESSAGE);
  await typeEmail(EMAIL);
  await press(user, "Send");

  expect(await screen.findByRole("alert")).toHaveTextContent(line);
  expect(screen.getByLabelText("Message")).toHaveDisplayValue(MESSAGE);
  expect(screen.getByLabelText("Your email")).toHaveDisplayValue(EMAIL);
  await press(user, "Send");
  expect(await screen.findByRole("header", { name: "Message sent" })).toBeOnTheScreen();
  expect(board.supportMessages).toEqual([{ message: MESSAGE, email: EMAIL }]);
});

test("SUP-02 Support has no details and no screenshot, and its fields stop at the server's limits", async () => {
  await openSupport();
  expect(screen.queryByLabelText("Details")).toBeNull();
  expect(screen.queryByRole("button", { name: "Add screenshot" })).toBeNull();
  expect(screen.getByLabelText("Message")).toHaveProp("maxLength", MAX_SUPPORT_MESSAGE_LENGTH);
  expect(screen.getByLabelText("Your email")).toHaveProp("maxLength", MAX_EMAIL_LENGTH);
});

test("SUP-02 when the confirmation mail did not go out, Support still says Message sent and says so", async () => {
  const { board, user } = await openSupport();
  board.supportMailed = false;
  await typeMessage(MESSAGE);
  await typeEmail(EMAIL);
  await press(user, "Send");

  expect(await screen.findByRole("header", { name: "Message sent" })).toBeOnTheScreen();
  expect(screen.getByText(`We'll reply to ${EMAIL}. We couldn't email you a confirmation.`)).toBeOnTheScreen();
  expect(board.supportMessages).toEqual([{ message: MESSAGE, email: EMAIL }]);
});
