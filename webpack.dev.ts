/*
 * @Author: lazychun
 * @Date: 2026-09-13 19:38:22
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-13 19:38:22
 */
import { commonConfig } from "./webpack.common.ts";

const devConfig = {
  ...commonConfig,
  mode: "development",
  devtool: "eval-cheap-module-source-map",
  watch: true, // Enable watch mode
  watchOptions: {
    poll: 1000, // Check for file changes every second
    aggregateTimeout: 500, // Debounce rebuilds when files are saved rapidly
    ignored: /node_modules/, // Ignore files and directories that should not be watched
  },
};

export default devConfig;
