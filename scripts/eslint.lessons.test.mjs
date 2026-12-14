import { describe, it } from "vitest";
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { plugin } from "../eslint.lessons.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });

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
