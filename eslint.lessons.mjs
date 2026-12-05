const lesson = (selector, message) => ({
  meta: { type: "problem", schema: [] },
  create: (context) => ({ [selector]: (node) => context.report({ node, message }) }),
});

export const plugin = {
  rules: {},
};

export const lessons = [{ files: ["**/*.{js,mjs,jsx,ts,tsx}"], plugins: { lessons: plugin } }];

export { lesson };
