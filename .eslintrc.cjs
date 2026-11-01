/*
 * @Author: lazychun
 * @Date: 2026-09-13 17:38:01
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-13 17:38:01
 */

module.exports = {
  root: true,
  env: {
    browser: true,
    node: true,
    es2022: true,
  },
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
    ecmaFeatures: { jsx: true },
  },
  plugins: ["@typescript-eslint", "import", "react-hooks"],
  rules: {},
};
