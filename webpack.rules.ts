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
  {
    test: /[/\\]node_modules[/\\].+\.(m?js|node)$/,
    parser: { amd: false },
    resolve: {
      fullySpecified: false,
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
