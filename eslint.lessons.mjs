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
  },
};

export const lessons = [
  { files: ["**/*.{js,mjs,jsx,ts,tsx}"], plugins: { lessons: plugin } },
  { files: ["packages/expo/**/*.{ts,tsx}", "apps/**/*.{ts,tsx}"], rules: { "lessons/kit-uses-core-named-types": "error" } },
];

export { lesson };
