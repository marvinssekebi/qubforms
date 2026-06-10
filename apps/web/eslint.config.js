import base from "@qub/config/eslint.base.js";

export default [
  ...base,
  {
    ignores: ["src/routeTree.gen.ts", "dist/**"],
  },
];
