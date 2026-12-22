import { describe, it } from "vitest";
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { plugin } from "../eslint.lessons.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });

const JSX = { parserOptions: { ecmaFeatures: { jsx: true } } };

const cases = {
  "kit-uses-core-named-types": {
    invalid: [
      {
        code: 'import type { components } from "@gitback/core"; type Match = components["schemas"]["__shared"]["$defs"]["FeedbackMatch"];',
        errors: 1,
      },
    ],
    valid: [{ code: 'import type { FeedbackMatch } from "@gitback/core"; type Match = FeedbackMatch;' }],
  },
  "web-journey-test-asserts-client-call": {
    invalid: [
      {
        code: `test("WEB-03 Back returns to my typed text", async () => {
          const { user } = renderFeedback();
          await user.click(await screen.findByRole("button", { name: "Back" }));
          expect(message()).toHaveValue(EXPORT_IDEA);
        });`,
        errors: 1,
      },
      { code: 'test.each(tabs)("WEB-01 the %s tab", async () => { expect(message()).toHaveValue("x"); });', errors: 1 },
    ],
    valid: [
      {
        code: `test("WEB-03 Back returns to my typed text", async () => {
          const { user, calls } = renderFeedback();
          await user.click(await screen.findByRole("button", { name: "Back" }));
          expect(message()).toHaveValue(EXPORT_IDEA);
          expect(calls.post).not.toHaveBeenCalled();
        });`,
      },
      { code: 'test("WEB-05 x", async () => { expect.soft(sendToSupport).toHaveBeenCalledTimes(1); });' },
      { code: 'test("renders the heading", () => { expect(heading()).toBeInTheDocument(); });' },
    ],
  },
  "web-test-acts-through-user-event": {
    invalid: [
      { code: 'fireEvent.change(screen.getByLabelText("Image"), { target: { files: [file] } });', errors: 1 },
      { code: "fireEvent.paste(message(), { clipboardData: { files: [file] } });", errors: 1 },
    ],
    valid: [
      { code: 'user.upload(screen.getByLabelText("Image"), file);' },
      { code: "fireEvent.dragOver(message(), { dataTransfer: { files: [] } }); fireEvent.drop(message(), { dataTransfer: { files: [file] } });" },
    ],
  },
  "kit-dialog-steps-draw-their-own-close": {
    invalid: [{ code: '<DialogContent aria-describedby={undefined} className="gap-0" />', languageOptions: JSX, errors: 1 }],
    valid: [
      { code: '<DialogContent showCloseButton={false} aria-describedby={undefined} className="gap-0" />', languageOptions: JSX },
    ],
  },
};

describe("lessons", () => {
  it("every lesson has red and green fixtures, and every fixture has a lesson", () => {
    for (const name of Object.keys(plugin.rules)) {
      const c = cases[name];
      if (!c?.invalid?.length || !c?.valid?.length) {
        throw new Error(`lessons/${name} needs at least one invalid (red) and one valid (green) case`);
      }
    }
    for (const name of Object.keys(cases)) {
      if (!plugin.rules[name]) throw new Error(`cases.${name} has no rule in eslint.lessons.mjs`);
    }
  });

  for (const [name, rule] of Object.entries(plugin.rules)) {
    if (cases[name]) tester.run(name, rule, cases[name]);
  }
});
