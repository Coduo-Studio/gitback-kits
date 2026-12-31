import { createGitbackClient } from "@gitback/core";
import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { Linking, View } from "react-native";
import { FeedbackButton, FeedbackSupportScreen, GitbackProvider, SupportButton } from "..";
import { MATCH_ROWS_TEST_ID } from "../Look/MatchRows";
import { TAB_LABELS } from "../Screen/TabBar";
import { createFakeClient } from "../test/fake-client";

jest.mock("@gitback/core", () => ({ ...jest.requireActual("@gitback/core"), createGitbackClient: jest.fn() }));
jest.mock("react-native-view-shot", () => ({ captureScreen: jest.fn() }));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "2.4.0" }));

const LINK = "https://gitback.us/?ref=acme/app";
const BADGE = { name: "Powered by Gitback.us" };

function fakeBoard(badgeHref: string | null) {
  const fake = createFakeClient();
  fake.board.badgeHref = badgeHref;
  jest.mocked(createGitbackClient).mockReturnValue(fake.client);
  return fake;
}

async function renderModals(badgeHref: string | null) {
  fakeBoard(badgeHref);
  await render(
    <GitbackProvider publishableKey="pk_test">
      <View>
        <FeedbackButton />
        <SupportButton />
      </View>
    </GitbackProvider>,
  );
  return userEvent.setup();
}

test("BADGE-01 in Expo every modal shows Powered by Gitback.us, and a press opens the Board's link", async () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const user = await renderModals(LINK);
  await user.press(screen.getByRole("button", { name: "Send feedback" }));
  await user.press(await screen.findByRole("link", BADGE));
  expect(openURL).toHaveBeenCalledWith(LINK);
  await user.press(screen.getByRole("button", { name: "Cancel" }));
  await user.press(await screen.findByRole("button", { name: "Contact support" }));
  expect(await screen.findByRole("link", BADGE)).toBeOnTheScreen();
});

test("BADGE-01 in Expo a Board whose Plan drops the badge shows none in the modals", async () => {
  const user = await renderModals(null);
  await user.press(screen.getByRole("button", { name: "Send feedback" }));
  await screen.findByRole("button", { name: "Send" });
  expect(screen.queryByRole("link", BADGE)).toBeNull();
});

test("BADGE-01 on the one screen the badge sits above the composer and hides while posts like mine show", async () => {
  const { board } = fakeBoard(LINK);
  board.items.push({ id: "D_text", number: 3, title: "Larger text in the reader", votes: { web: 2, app: 1 } });
  await render(
    <GitbackProvider publishableKey="pk_test">
      <FeedbackSupportScreen />
    </GitbackProvider>,
  );
  const user = userEvent.setup();
  expect(await screen.findByRole("link", BADGE)).toBeOnTheScreen();
  await user.press(screen.getByRole("tab", { name: TAB_LABELS.request }));
  fireEvent.changeText(screen.getByLabelText("Title"), "Bigger text in the reading list");
  await screen.findByTestId(MATCH_ROWS_TEST_ID);
  expect(screen.queryByRole("link", BADGE)).toBeNull();
});
