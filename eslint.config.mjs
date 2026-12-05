import js from "@eslint/js";
import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactYouMightNotNeedAnEffect from "eslint-plugin-react-you-might-not-need-an-effect";
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import globals from "globals";
import { lessons } from "./eslint.lessons.mjs";

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/.expo/**", "**/dist/**", "**/ios/**", "**/android/**", "**/*.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{js,mjs,jsx,ts,tsx}"],
    languageOptions: { globals: { ...globals.node, ...globals.browser, ...globals.jest } },
    rules: { complexity: ["warn", { max: 20 }] },
  },
  {
    files: ["packages/expo/**/*.{ts,tsx}", "apps/**/*.{ts,tsx}"],
    ...react.configs.flat.recommended,
    settings: { react: { version: "19.3" } },
  },
  {
    files: ["packages/expo/**/*.{ts,tsx}", "apps/**/*.{ts,tsx}"],
    ...react.configs.flat["jsx-runtime"],
  },
  {
    files: ["packages/expo/**/*.{ts,tsx}", "apps/**/*.{ts,tsx}"],
    ...reactYouMightNotNeedAnEffect.configs.recommended,
  },
  comments.recommended,
  { rules: { "@eslint-community/eslint-comments/require-description": "error" } },
  ...lessons,
);
