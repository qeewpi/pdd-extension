import babelParser from "@babel/eslint-parser";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import uiHarmony from "./eslint-rules/ui-harmony.mjs";

export default [
  {
    ignores: [
      "dist/**",
      "release/**",
      "node_modules/**",
      "reference/**",
      "public/**",
      "scripts/**",
    ],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        ecmaVersion: "latest",
        sourceType: "module",
        babelOptions: {
          presets: [
            "@babel/preset-typescript",
            ["@babel/preset-react", { runtime: "automatic" }],
          ],
        },
      },
    },
    plugins: {
      "react-hooks": reactHooks,
      "jsx-a11y": jsxA11y,
      "ui-harmony": uiHarmony,
    },
    rules: {
      // React Hook Order (prevents React error #310 deterministically)
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",

      // Generic Accessibility & UX Hygiene (WCAG / Keyboard / ARIA)
      "jsx-a11y/alt-text": "error",
      "jsx-a11y/anchor-is-valid": "warn",
      "jsx-a11y/aria-props": "error",
      "jsx-a11y/aria-proptypes": "error",
      "jsx-a11y/aria-role": "error",
      "jsx-a11y/click-events-have-key-events": "warn",
      "jsx-a11y/interactive-supports-focus": "warn",
      "jsx-a11y/label-has-associated-control": "warn",
      "jsx-a11y/no-autofocus": "warn",
      "jsx-a11y/no-redundant-roles": "warn",
      "jsx-a11y/role-has-required-aria-props": "error",

      // Generic UI/UX & Visual Harmony Rules
      "ui-harmony/no-raw-form-controls": "error",
      "ui-harmony/no-hardcoded-colors": "error",
      "ui-harmony/no-arbitrary-scale-values": "error",
      "ui-harmony/no-undefined-css-tokens": "error",
      "ui-harmony/icon-button-accessible-name": "error",
      "ui-harmony/use-icon-button-primitive": "error",
      "ui-harmony/no-native-title-on-interactive": "error",
      "ui-harmony/tooltip-a11y-parity": "error",
      "ui-harmony/no-single-item-menu": "error",
      "ui-harmony/typography-hierarchy": "error",
      "ui-harmony/no-loading-spinner-button": "error",
      "ui-harmony/prefer-chip-for-toggle-pills": "error",
      "ui-harmony/no-alert-in-group": "error",
      "ui-harmony/explicit-notification-action-color": "error",
    },
  },
  {
    // Theme & token definition files are allowed to declare raw hex palette values
    files: ["src/theme.ts", "src/design-system/**"],
    rules: {
      "ui-harmony/no-hardcoded-colors": "off",
    },
  },
];
