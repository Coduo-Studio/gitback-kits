import { createGitbackClient } from "@gitback/core";
import { render, screen, userEvent } from "@testing-library/react-native";
import { View } from "react-native";
import { BugReportButton, FeedbackButton, GitbackProvider, type GitbackTheme } from "../src";
import { createFakeClient } from "./fake-client";

export async function renderKit({ theme }: { theme?: GitbackTheme } = {}) {
  const fake = createFakeClient();
  jest.mocked(createGitbackClient).mockReturnValue(fake.client);
  await render(
    <GitbackProvider publishableKey="pk_test" baseUrl="https://board.gitback.test" theme={theme}>
      <View>
        <FeedbackButton />
        <BugReportButton />
      </View>
    </GitbackProvider>,
  );
  return { ...fake, user: userEvent.setup() };
}

export async function openFeedback(theme?: GitbackTheme) {
  const kit = await renderKit({ theme });
  await kit.user.press(screen.getByRole("button", { name: "Send feedback" }));
  return kit;
}

export async function openBugReport(theme?: GitbackTheme) {
  const kit = await renderKit({ theme });
  await kit.user.press(screen.getByRole("button", { name: "Report a bug" }));
  await screen.findByRole("button", { name: "Send" });
  return kit;
}
