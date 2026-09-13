/*
 * @Author: lazychun
 * @Date: 2026-09-13 19:29:42
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-13 19:29:42
 */
import type { ModuleOptions } from "webpack";
import MiniCssExtractPlugin from "mini-css-extract-plugin";

export const rules: Required<ModuleOptions>["rules"] = [
  {
    test: /\.svg$/,
    use: [
      {
        loader: "file-loader",
        options: { name: "[name][hash].[ext]", outputPath: "images/" },
      },
    ],
  },
  // Add support for native node modules
  {
    // We're specifying native_modules in the test because the asset relocator loader generates a
    // "fake" .node file which is really a cjs file.
    test: /native_modules[/\\].+\.node$/,
    use: "node-loader",
  },
  {
    test: /[/\\]node_modules[/\\].+\.(m?js|node)$/,
    parser: { amd: false },
    resolve: {
      fullySpecified: false,
    },
    use: {
      loader: "@vercel/webpack-asset-relocator-loader",
      options: {
        outputAssetBase: "native_modules",
      },
    },
  },
  {
    test: /\.(ts|tsx)?$/,
    exclude: /(node_modules|\.webpack)/,
    use: {
      loader: "ts-loader",
      options: {
        transpileOnly: true,
      },
    },
  },

  //

  {
    test: /\.css$/,
    use: [MiniCssExtractPlugin.loader, , { loader: "css-loader" }],
  },
  {
    test: /\.less$/i,
    use: [
      MiniCssExtractPlugin.loader,
      {
        loader: "css-loader",
        options: {
          modules: true,
          sourceMap: true,
        },
      },
      {
        loader: "less-loader",
      },
    ],
  },
];
