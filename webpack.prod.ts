/*
 * @Author: lazychun
 * @Date: 2026-09-13 19:31:21
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-13 19:31:21
 */
import { commonConfig } from "./webpack.common.ts";
import TerserWebpackPlugin from "terser-webpack-plugin";

const prodConfig = {
  ...commonConfig,
  mode: "production",
  plugins: [
    ...(commonConfig.plugins || [
      // Minify JS
      new TerserWebpackPlugin({
        // Minify JS
        test: /\.js(\?.*)?$/i,
        // Run in parallel with multiple processes
        parallel: true,
        terserOptions: {
          // Remove comments
          output: { comments: false },
          compress: {
            // Strip console.log / console.info
            pure_funcs: ["console.log", "console.info"],
          },
        },
        // Do not extract comments into a separate file
        extractComments: false,
      }),
    ]),
  ],
};

export default prodConfig;
