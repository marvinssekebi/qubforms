import base from "@qub/config/eslint.base.js";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  ...base,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    ignores: ["src/routeTree.gen.ts", "dist/**"],
  },
];
