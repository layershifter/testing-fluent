import { build as viteBuild } from 'vite';
import { createViteConfig } from '../configs/vite.config';

type Bundler = 'vite' | 'webpack' | 'rspack' | 'all';

async function buildVite(app: string): Promise<void> {
  console.log(`[vite] building ${app}`);
  await viteBuild(createViteConfig(app));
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
