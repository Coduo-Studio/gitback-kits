const lesson = (selector, message) => ({
  meta: { type: "problem", schema: [] },
  create: (context) => ({ [selector]: (node) => context.report({ node, message }) }),
});

export const plugin = {
  rules: {
    "kit-uses-core-named-types": lesson(
      "ImportDeclaration[source.value='@gitback/core'] > ImportSpecifier[imported.name='components']",
      "Import a named type from @gitback/core (FeedbackMatch, PostStatus, GitbackErrorKind) instead of indexing its generated components. Missing one? Export it from core.",
    ),
    "web-journey-test-asserts-client-call": lesson(
      "CallExpression:matches([callee.name='test'], [callee.callee.object.name='test'])[arguments.0.value=/^WEB-/]:not(:has(CallExpression:matches([callee.name='expect'], [callee.object.name='expect']) > .arguments:matches(Identifier[name='sendToSupport'], MemberExpression[object.name='calls'], MemberExpression[object.object.object.name='calls'])))",
      "A WEB journey test also asserts what the client was called with, or that it was not called: expect(calls.post) or expect(sendToSupport). From #10, F2.",
    ),
    "web-test-acts-through-user-event": lesson(
      "MemberExpression[object.name='fireEvent']:not([property.name=/^(drag|drop)/])",
      "Act through @testing-library/user-event (user.upload, user.paste, user.click). fireEvent is only for drag and drop, which user-event cannot do. From #10, F2.",
    ),
    "kit-dialog-steps-draw-their-own-close": lesson(
      "JSXOpeningElement[name.name='DialogContent']:not(:has(JSXAttribute[name.name='showCloseButton']))",
      "DialogContent draws its X on every step, and the sent and held screens have none. Pass showCloseButton={false} and render StepClose in the steps that need it. From #10, F3.",
    ),
  },
};

export const lessons = [
  { files: ["**/*.{js,mjs,jsx,ts,tsx}"], plugins: { lessons: plugin } },
  { files: ["packages/expo/**/*.{ts,tsx}", "apps/**/*.{ts,tsx}"], rules: { "lessons/kit-uses-core-named-types": "error" } },
  { files: ["apps/example-web/src/**/*-dialog.test.tsx"], rules: { "lessons/web-journey-test-asserts-client-call": "error" } },
  { files: ["apps/example-web/src/**/*.test.{ts,tsx}"], rules: { "lessons/web-test-acts-through-user-event": "error" } },
  { files: ["apps/example-web/src/kit/**/*.tsx"], rules: { "lessons/kit-dialog-steps-draw-their-own-close": "error" } },
];

export { lesson };
