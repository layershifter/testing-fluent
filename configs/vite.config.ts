import { resolve } from 'node:path';
import react from '@vitejs/plugin-react-swc';
import type { InlineConfig } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');

export function createViteConfig(app: string): InlineConfig {
  const appDir = resolve(ROOT, 'apps', app);
  const outDir = resolve(ROOT, 'dist', 'vite', app);
  return {
    root: appDir,
    configFile: false,
    plugins: [react()],
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: true,
      target: 'es2020',
    },
    logLevel: 'info',
  };
}
