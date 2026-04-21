import { resolve } from 'node:path';
import type { Configuration } from 'webpack';
import HtmlWebpackPlugin from 'html-webpack-plugin';

const ROOT = resolve(import.meta.dirname, '..');

export function createWebpackConfig(app: string): Configuration {
  const appDir = resolve(ROOT, 'apps', app);
  const outDir = resolve(ROOT, 'dist', 'webpack', app);
  return {
    mode: 'production',
    devtool: 'source-map',
    entry: resolve(appDir, 'main.tsx'),
    output: {
      path: outDir,
      filename: '[name].[contenthash].js',
      chunkFilename: '[name].[contenthash].js',
      clean: true,
    },
    resolve: {
      extensions: ['.tsx', '.ts', '.js'],
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          exclude: /node_modules/,
          use: {
            loader: 'swc-loader',
            options: {
              jsc: {
                parser: { syntax: 'typescript', tsx: true },
                transform: {
                  react: { runtime: 'automatic' },
                },
                target: 'es2020',
              },
            },
          },
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        templateContent: `<!doctype html><html><head><meta charset="UTF-8"><title>${app}</title></head><body><div id="root"></div></body></html>`,
      }),
    ],
  };
}
