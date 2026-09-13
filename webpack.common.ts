/*
 * @Author: lazychun
 * @Date: 2026-09-13 19:38:30
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-13 19:43:43
 */

import type { Configuration } from "webpack";
import path, { dirname } from "path";
import { fileURLToPath } from "url";
import { rules } from "./webpack.rules.ts";
import { plugins } from "./webpack.plugins.ts";

const __filename = fileURLToPath(import.meta.url); // Absolute path of the current file
const __dirname = dirname(__filename); // Absolute path of the directory containing this file

export const commonConfig: Configuration = {
  /**
   * This is the main entry point for your application, it's the first file
   * that runs in the main process.
   */
  entry: "./src/frontend/app/App",
  // Put your normal webpack config below here
  module: {
    rules,
  },
  plugins,
  output: {
    uniqueName: "web",
    path: path.resolve(__dirname, "dist/static/web"),
    clean: true,
    publicPath: "auto",
    filename: "[name].[contenthash].js",
    chunkFilename: "[name].[contenthash].js",
  },
  resolve: {
    extensions: [".js", ".ts", ".jsx", ".tsx", ".css", ".json"],
    alias: {
      "@": path.resolve(__dirname, "src/frontend/"),
      components: path.resolve(__dirname, "src/frontend/components/index"),
      enums: path.resolve(__dirname, "src/frontend/enums/index"),
      hooks: path.resolve(__dirname, "src/frontend/hooks/index"),
      reducers: path.resolve(__dirname, "src/frontend/reducers/"),
      utils: path.resolve(__dirname, "src/frontend/utils/index"),
      contexts: path.resolve(__dirname, "src/frontend/contexts/index"),
      localforage: path.resolve(__dirname, "src/frontend/utils/localforage.ts"),
      pluginSdk: path.resolve(__dirname, "src/frontend/pluginSdk"),
    },
  },
};
