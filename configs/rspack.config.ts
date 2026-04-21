import { resolve } from 'node:path';
import { rspack, type Configuration } from '@rspack/core';

const ROOT = resolve(import.meta.dirname, '..');

export function createRspackConfig(app: string): Configuration {
  const appDir = resolve(ROOT, 'apps', app);
  const outDir = resolve(ROOT, 'dist', 'rspack', app);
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
            loader: 'builtin:swc-loader',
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
      new rspack.HtmlRspackPlugin({
        templateContent: `<!doctype html><html><head><meta charset="UTF-8"><title>${app}</title></head><body><div id="root"></div></body></html>`,
      }),
    ],
  };
}
