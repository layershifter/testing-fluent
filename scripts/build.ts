import webpack from 'webpack';
import { build as viteBuild } from 'vite';
import { createViteConfig } from '../configs/vite.config';
import { createWebpackConfig } from '../configs/webpack.config';

type Bundler = 'vite' | 'webpack' | 'rspack' | 'all';

async function buildVite(app: string): Promise<void> {
  console.log(`[vite] building ${app}`);
  await viteBuild(createViteConfig(app));
}

function buildWebpack(app: string): Promise<void> {
  console.log(`[webpack] building ${app}`);
  return new Promise((resolvePromise, reject) => {
    webpack(createWebpackConfig(app), (err, stats) => {
      if (err) return reject(err);
      if (!stats) return reject(new Error('webpack: no stats'));
      if (stats.hasErrors()) {
        return reject(new Error(stats.toString({ colors: false, errors: true })));
      }
      console.log(stats.toString({ colors: false, chunks: false, modules: false }));
      resolvePromise();
    });
  });
}

async function main(): Promise<void> {
  const [bundlerArg, app] = process.argv.slice(2);
  if (!bundlerArg || !app) {
    console.error('usage: tsx scripts/build.ts <vite|webpack|rspack|all> <app>');
    process.exit(2);
  }
  const bundler = bundlerArg as Bundler;
  switch (bundler) {
    case 'vite':
      await buildVite(app);
      break;
    case 'webpack':
      await buildWebpack(app);
      break;
    case 'rspack':
    case 'all':
      throw new Error(`bundler '${bundler}' not wired yet`);
    default:
      throw new Error(`unknown bundler: ${bundler}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
