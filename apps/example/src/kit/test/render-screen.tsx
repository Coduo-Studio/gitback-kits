import { createGitbackClient } from "@gitback/core";
import { render, userEvent } from "@testing-library/react-native";
import { FeedbackSupportScreen, GitbackProvider, type FeedbackSupportScreenProps, type GitbackAction, type GitbackTheme } from "..";
import { createFakeClient } from "./fake-client";

type ScreenOptions = FeedbackSupportScreenProps & { actions?: readonly GitbackAction[]; theme?: GitbackTheme };

export async function renderScreen({ actions, theme, ...screenProps }: ScreenOptions = {}) {
  const fake = createFakeClient();
  jest.mocked(createGitbackClient).mockReturnValue(fake.client);
  await render(
    <GitbackProvider publishableKey="pk_test" actions={actions} theme={theme}>
      <FeedbackSupportScreen {...screenProps} />
    </GitbackProvider>,
  );
  return { ...fake, user: userEvent.setup() };
}
