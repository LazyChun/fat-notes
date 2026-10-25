/*
 * @Author: lazychun
 * @Date: 2026-09-13 19:32:05
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-13 19:32:27
 */

import HtmlWebpackPlugin from "html-webpack-plugin";
import { CleanWebpackPlugin } from "clean-webpack-plugin";
import MiniCssExtractPlugin from "mini-css-extract-plugin";
import ForkTsCheckerWebpackPlugin from "fork-ts-checker-webpack-plugin";
import MonacoWebpackPlugin from "monaco-editor-webpack-plugin";

export const plugins = [
  new MonacoWebpackPlugin({
    languages: ["json", "javascript", "typescript", "powershell", "bat", "shell"],
  }),
  new ForkTsCheckerWebpackPlugin({
    logger: "webpack-infrastructure",
  }),
  // Clean output directory
  new CleanWebpackPlugin(),
  // Extract CSS into separate files
  new MiniCssExtractPlugin({
    filename: "[name].[contenthash].css",
    chunkFilename: "[name].[contenthash].css",
    ignoreOrder: true,
  }),
  new HtmlWebpackPlugin({
    template: "./src/frontend/index.html",
  }),
];
