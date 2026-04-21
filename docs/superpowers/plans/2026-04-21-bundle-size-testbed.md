# Bundle-size Testbed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single pnpm project that compiles the same React 19 + Fluent UI v9 app with Vite, Webpack (swc-loader), and Rspack, then reports per-chunk bundle sizes and verifies that `tabster` lives only in lazy chunks.

**Architecture:** One `package.json`, one shared `tsconfig.json`, one `src`-like tree under `apps/<app>/`, three bundler config factories under `configs/`, two Node scripts under `scripts/` (`build.ts` dispatcher + `report.ts` reporter). Build invocations use each bundler's programmatic API via `tsx`, so configs stay in TypeScript and paths stay explicit.

**Tech Stack:** pnpm · TypeScript · React 19 · `@fluentui/react-components` v9 · Vite + `@vitejs/plugin-react-swc` · Webpack + `swc-loader` + `@swc/core` · `@rspack/core` · `source-map-explorer` · `tsx` · Node `zlib`.

---

## File Structure

```
testing-fluent/
├── package.json                       # create in Task 1
├── pnpm-lock.yaml                     # auto-generated
├── tsconfig.json                      # create in Task 1
├── .gitignore                         # create in Task 1
├── apps/
│   └── menu-app/
│       ├── index.html                 # create in Task 2
│       ├── main.tsx                   # create in Task 2
│       ├── App.tsx                    # create in Task 2
│       └── LazyMenu.tsx               # create in Task 2
├── configs/
│   ├── vite.config.ts                 # create in Task 3 (factory)
│   ├── webpack.config.ts              # create in Task 4 (factory)
│   └── rspack.config.ts               # create in Task 5 (factory)
├── scripts/
│   ├── build.ts                       # create in Task 3, extended in 4/5/6
│   └── report.ts                      # create in Task 7, extended in 8/9/10
└── dist/                              # generated, gitignored
    ├── vite/<app>/
    ├── webpack/<app>/
    ├── rspack/<app>/
    └── report-<app>.json
```

Each config file exports a factory `createConfig(app: string)` that resolves all paths relative to the project root and returns a bundler-native config object. `scripts/build.ts` imports these factories and invokes each bundler's programmatic API. Keeping configs as factories avoids CLI-vs-TS-config loader complications and keeps dispatch logic in one place.

---

## Task 1: Initialize the project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`

- [ ] **Step 1: Create `package.json`**

Write `package.json`:

```json
{
  "name": "testing-fluent",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build:vite": "tsx scripts/build.ts vite",
    "build:webpack": "tsx scripts/build.ts webpack",
    "build:rspack": "tsx scripts/build.ts rspack",
    "build": "tsx scripts/build.ts all",
    "report": "tsx scripts/report.ts"
  },
  "dependencies": {
    "@fluentui/react-components": "^9.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@rspack/core": "^1.0.0",
    "@swc/core": "^1.7.0",
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react-swc": "^3.7.0",
    "html-webpack-plugin": "^5.6.0",
    "source-map-explorer": "^2.5.3",
    "swc-loader": "^0.2.6",
    "tsx": "^4.19.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "webpack": "^5.94.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "isolatedModules": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "allowSyntheticDefaultImports": true,
    "types": ["node"]
  },
  "include": ["apps", "configs", "scripts"]
}
```

- [ ] **Step 3: Create `.gitignore`**

```
node_modules
dist
pnpm-lock.yaml.bak
.DS_Store
```

- [ ] **Step 4: Install dependencies**

Run: `pnpm install`
Expected: installs cleanly, creates `pnpm-lock.yaml` and `node_modules`. No peer-dep errors. If any version in `package.json` above fails to resolve on the current registry, bump to the latest available major within the same range and rerun.

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.json .gitignore pnpm-lock.yaml
git commit -m "chore: initialize project with bundler toolchains and Fluent deps"
```

(The git repo is already initialized in the current working tree — no `git init` needed.)

---

## Task 2: Create the `menu-app` source

**Files:**
- Create: `apps/menu-app/index.html`
- Create: `apps/menu-app/main.tsx`
- Create: `apps/menu-app/App.tsx`
- Create: `apps/menu-app/LazyMenu.tsx`

- [ ] **Step 1: Create `apps/menu-app/index.html`** (Vite entry; Webpack/Rspack use an inline template in their configs)

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>menu-app</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 2: Create `apps/menu-app/main.tsx`**

```tsx
import { createRoot } from 'react-dom/client';
import { App } from './App';

const container = document.getElementById('root');
if (!container) throw new Error('#root not found');
createRoot(container).render(<App />);
```

- [ ] **Step 3: Create `apps/menu-app/App.tsx`**

```tsx
import { lazy, Suspense } from 'react';
import { FluentProvider, webLightTheme, Button, Input } from '@fluentui/react-components';

const LazyMenu = lazy(() =>
  import('./LazyMenu').then((m) => ({ default: m.LazyMenu })),
);

export const App = () => (
  <FluentProvider theme={webLightTheme}>
    <Button>Click me</Button>
    <Input placeholder="Type..." />
    <Suspense fallback={null}>
      <LazyMenu />
    </Suspense>
  </FluentProvider>
);
```

- [ ] **Step 4: Create `apps/menu-app/LazyMenu.tsx`**

```tsx
import {
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  Button,
} from '@fluentui/react-components';

export const LazyMenu = () => (
  <Menu>
    <MenuTrigger disableButtonEnhancement>
      <Button>Open menu</Button>
    </MenuTrigger>
    <MenuPopover>
      <MenuList>
        <MenuItem>Item 1</MenuItem>
        <MenuItem>Item 2</MenuItem>
        <MenuItem>Item 3</MenuItem>
      </MenuList>
    </MenuPopover>
  </Menu>
);
```

- [ ] **Step 5: Verify types**

Run: `pnpm exec tsc --noEmit`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add apps/menu-app
git commit -m "feat(menu-app): add minimal Fluent app with lazy menu"
```

---

## Task 3: Vite config + build dispatcher skeleton

**Files:**
- Create: `configs/vite.config.ts`
- Create: `scripts/build.ts`

- [ ] **Step 1: Create `configs/vite.config.ts`** as a factory

```ts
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
```

- [ ] **Step 2: Create `scripts/build.ts` with a Vite-only skeleton**

```ts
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
```

- [ ] **Step 3: Run the Vite build**

Run: `pnpm build:vite menu-app`
Expected: exits 0. `dist/vite/menu-app/index.html`, at least one JS chunk, and a matching `.map` file all exist.

- [ ] **Step 4: Verify output shape**

Run: `ls dist/vite/menu-app`
Expected: contains `index.html` and an `assets/` directory with `.js`, `.js.map`, and at least two JS files (the main bundle plus a lazy chunk for `LazyMenu`).

- [ ] **Step 5: Commit**

```bash
git add configs/vite.config.ts scripts/build.ts
git commit -m "feat(build): add Vite config factory and build dispatcher"
```

---

## Task 4: Webpack config + dispatcher

**Files:**
- Create: `configs/webpack.config.ts`
- Modify: `scripts/build.ts`

- [ ] **Step 1: Create `configs/webpack.config.ts`** as a factory

```ts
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
```

- [ ] **Step 2: Extend `scripts/build.ts` to handle Webpack**

Replace the file with:

```ts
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
```

- [ ] **Step 3: Run the Webpack build**

Run: `pnpm build:webpack menu-app`
Expected: exits 0. `dist/webpack/menu-app/index.html` exists. Stats output lists at least two chunks (main + lazy).

- [ ] **Step 4: Verify output shape**

Run: `ls dist/webpack/menu-app`
Expected: `index.html`, two or more `*.js` files, each with a `*.js.map` sibling.

- [ ] **Step 5: Commit**

```bash
git add configs/webpack.config.ts scripts/build.ts
git commit -m "feat(build): add Webpack config with swc-loader"
```

---

## Task 5: Rspack config + dispatcher

**Files:**
- Create: `configs/rspack.config.ts`
- Modify: `scripts/build.ts`

- [ ] **Step 1: Create `configs/rspack.config.ts`** as a factory

```ts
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
```

- [ ] **Step 2: Extend `scripts/build.ts` to handle Rspack and the `all` target**

Replace the file with:

```ts
import webpack from 'webpack';
import { rspack } from '@rspack/core';
import { build as viteBuild } from 'vite';
import { createViteConfig } from '../configs/vite.config';
import { createWebpackConfig } from '../configs/webpack.config';
import { createRspackConfig } from '../configs/rspack.config';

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

function buildRspack(app: string): Promise<void> {
  console.log(`[rspack] building ${app}`);
  return new Promise((resolvePromise, reject) => {
    rspack(createRspackConfig(app), (err, stats) => {
      if (err) return reject(err);
      if (!stats) return reject(new Error('rspack: no stats'));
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
      await buildRspack(app);
      break;
    case 'all':
      await buildVite(app);
      await buildWebpack(app);
      await buildRspack(app);
      break;
    default:
      throw new Error(`unknown bundler: ${bundler}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 3: Run the Rspack build**

Run: `pnpm build:rspack menu-app`
Expected: exits 0. `dist/rspack/menu-app/index.html` exists with `*.js` + `*.js.map` siblings, at least two chunks.

- [ ] **Step 4: Run the `all` target to sanity-check sequencing**

Run: `pnpm build menu-app`
Expected: all three builds complete in sequence, each producing its own `dist/<bundler>/menu-app/` tree.

- [ ] **Step 5: Commit**

```bash
git add configs/rspack.config.ts scripts/build.ts
git commit -m "feat(build): add Rspack config and 'all' target"
```

---

## Task 6: Reporter — scaffolding, chunk discovery, and size measurement

**Files:**
- Create: `scripts/report.ts`

The reporter will be built up incrementally across Tasks 6–9. Each helper is a pure function with an inline test at the bottom of the file guarded by `if (process.env.REPORT_TEST)`. This avoids pulling in a test runner for what is essentially a single script.

- [ ] **Step 1: Create `scripts/report.ts` skeleton with chunk discovery**

```ts
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const BUNDLERS = ['vite', 'webpack', 'rspack'] as const;
type Bundler = (typeof BUNDLERS)[number];

interface ChunkFile {
  absPath: string;
  relPath: string;
  role: 'main' | 'lazy';
}

function listJsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...listJsFiles(p));
    else if (/\.m?js$/.test(entry)) out.push(p);
  }
  return out;
}

function findEntryScript(htmlPath: string): string | null {
  const html = readFileSync(htmlPath, 'utf8');
  const match = html.match(/<script[^>]*\bsrc=["']([^"']+\.m?js)["']/i);
  return match ? match[1] : null;
}

export function classifyChunks(distDir: string): ChunkFile[] {
  const htmlPath = join(distDir, 'index.html');
  const entryHref = findEntryScript(htmlPath);
  const entryBase = entryHref ? entryHref.replace(/^\.?\/?/, '') : null;

  return listJsFiles(distDir).map((absPath) => {
    const relPath = relative(distDir, absPath).replace(/\\/g, '/');
    const isEntry = entryBase !== null && relPath === entryBase;
    return { absPath, relPath, role: isEntry ? 'main' : 'lazy' };
  });
}

async function main(): Promise<void> {
  const [app] = process.argv.slice(2);
  if (!app) {
    console.error('usage: tsx scripts/report.ts <app>');
    process.exit(2);
  }
  for (const bundler of BUNDLERS) {
    const distDir = resolve(ROOT, 'dist', bundler, app);
    const chunks = classifyChunks(distDir);
    console.log(`[${bundler}] ${chunks.length} chunks:`);
    for (const c of chunks) console.log(`  ${c.role.padEnd(5)} ${c.relPath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 2: Run the reporter end-to-end on the discovery step**

Run: `pnpm report menu-app`
Expected: prints three sections (`[vite] N chunks:`, `[webpack] N chunks:`, `[rspack] N chunks:`), and each section contains exactly one `main` row and one or more `lazy` rows.

- [ ] **Step 3: Add size measurement helpers**

Append to `scripts/report.ts` (above `async function main`):

```ts
import { gzipSync, brotliCompressSync } from 'node:zlib';

interface SizeRow {
  raw: number;
  gzip: number;
  brotli: number;
}

export function measure(buf: Buffer): SizeRow {
  return {
    raw: buf.length,
    gzip: gzipSync(buf, { level: 9 }).length,
    brotli: brotliCompressSync(buf).length,
  };
}
```

- [ ] **Step 4: Wire size measurement into `main`**

Replace the `main` function body with:

```ts
async function main(): Promise<void> {
  const [app] = process.argv.slice(2);
  if (!app) {
    console.error('usage: tsx scripts/report.ts <app>');
    process.exit(2);
  }
  for (const bundler of BUNDLERS) {
    const distDir = resolve(ROOT, 'dist', bundler, app);
    const chunks = classifyChunks(distDir);
    console.log(`[${bundler}]`);
    for (const c of chunks) {
      const buf = readFileSync(c.absPath);
      const s = measure(buf);
      console.log(
        `  ${c.role.padEnd(5)} ${c.relPath.padEnd(40)} raw=${s.raw} gzip=${s.gzip} br=${s.brotli}`,
      );
    }
  }
}
```

- [ ] **Step 5: Run the reporter again**

Run: `pnpm report menu-app`
Expected: same per-bundler grouping, now with `raw=`, `gzip=`, `br=` figures after each chunk name. Raw sizes should be > 0; gzip < raw; brotli ≤ gzip.

- [ ] **Step 6: Commit**

```bash
git add scripts/report.ts
git commit -m "feat(report): discover chunks and measure raw/gzip/brotli sizes"
```

---

## Task 7: Reporter — source-map-explorer attribution

**Files:**
- Modify: `scripts/report.ts`

- [ ] **Step 1: Add a package-name normalizer with a self-test**

Add to `scripts/report.ts` (above `main`):

```ts
export function sourcePathToPackage(path: string): string {
  const nmIdx = path.lastIndexOf('node_modules/');
  if (nmIdx !== -1) {
    const rest = path.slice(nmIdx + 'node_modules/'.length);
    const parts = rest.split('/');
    if (parts[0]?.startsWith('@') && parts.length >= 2) {
      return `${parts[0]}/${parts[1]}`;
    }
    return parts[0] ?? '<unknown>';
  }
  if (path.startsWith('[') || path === 'source' || path === 'no source') return '<runtime>';
  return '<app>';
}

if (process.env.REPORT_TEST) {
  const cases: Array<[string, string]> = [
    ['node_modules/tabster/dist/index.js', 'tabster'],
    ['node_modules/@fluentui/react-components/dist/button.js', '@fluentui/react-components'],
    ['webpack:///./apps/menu-app/App.tsx', '<app>'],
    ['[sourceMappingURL]', '<runtime>'],
  ];
  for (const [input, expected] of cases) {
    const got = sourcePathToPackage(input);
    if (got !== expected) {
      console.error(`FAIL: sourcePathToPackage(${input}) => ${got}, expected ${expected}`);
      process.exit(1);
    }
  }
  console.log('sourcePathToPackage OK');
  process.exit(0);
}
```

- [ ] **Step 2: Run the self-test**

Run: `REPORT_TEST=1 pnpm report dummy`
Expected: prints `sourcePathToPackage OK` and exits 0.

- [ ] **Step 3: Add a `source-map-explorer` wrapper**

Add to `scripts/report.ts` (above `main`, below the normalizer):

```ts
import { explore } from 'source-map-explorer';

interface PackageBytes {
  [pkg: string]: number;
}

export async function attributeChunk(jsPath: string): Promise<PackageBytes> {
  const result = await explore(jsPath, {
    output: { format: 'json' },
    noBorderChecks: true,
  });
  if (!('bundles' in result) || result.bundles.length === 0) return {};
  const files = result.bundles[0].files;
  const totals: PackageBytes = {};
  for (const [filePath, meta] of Object.entries(files)) {
    const pkg = sourcePathToPackage(filePath);
    const size = typeof meta === 'number' ? meta : meta.size;
    totals[pkg] = (totals[pkg] ?? 0) + size;
  }
  return totals;
}
```

Notes:
- `source-map-explorer`'s JSON output shape is `{ bundles: [{ files: { [path]: { size } } }] }`. The `typeof meta === 'number'` branch is defensive for older versions that returned raw numbers.
- `noBorderChecks: true` disables `source-map-explorer` 2.5.3's strict `InvalidMappingColumn` validation. Minified bundles from all three bundlers regularly emit source-map mapping columns that exceed line length (a common quirk, not a real bug). Without this option, `explore()` throws on every chunk. The option is real but undocumented in the TypeScript types — cast to `Parameters<typeof explore>[1]` or use `as any` on the options object if TypeScript complains.

- [ ] **Step 4: Wire attribution into `main`**

Replace the inner loop of `main` with:

```ts
    for (const c of chunks) {
      const buf = readFileSync(c.absPath);
      const s = measure(buf);
      const pkgs = await attributeChunk(c.absPath);
      const top = Object.entries(pkgs)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([p, b]) => `${p}=${b}`)
        .join(' ');
      console.log(
        `  ${c.role.padEnd(5)} ${c.relPath.padEnd(40)} raw=${s.raw} gzip=${s.gzip} br=${s.brotli} top:[${top}]`,
      );
    }
```

- [ ] **Step 5: Run**

Run: `pnpm report menu-app`
Expected: each row now has a `top:[...]` suffix listing the three largest package contributions. `tabster` should appear on the lazy row, `@fluentui/react-components` on both main and lazy, `react-dom` on main.

- [ ] **Step 6: Commit**

```bash
git add scripts/report.ts
git commit -m "feat(report): attribute chunk bytes to packages via source-map-explorer"
```

---

## Task 8: Reporter — `tabster` assertion and unified output

**Files:**
- Modify: `scripts/report.ts`

- [ ] **Step 1: Aggregate per-bundler data into a structured report**

Replace the entire `main` function in `scripts/report.ts` with:

```ts
interface ChunkReport {
  bundler: Bundler;
  chunk: string;
  role: 'main' | 'lazy';
  raw: number;
  gzip: number;
  brotli: number;
  packages: PackageBytes;
}

interface AppReport {
  app: string;
  rows: ChunkReport[];
  tabsterInMain: Array<{ bundler: Bundler; chunk: string; bytes: number }>;
  pass: boolean;
}

async function buildReport(app: string): Promise<AppReport> {
  const rows: ChunkReport[] = [];
  for (const bundler of BUNDLERS) {
    const distDir = resolve(ROOT, 'dist', bundler, app);
    for (const c of classifyChunks(distDir)) {
      const buf = readFileSync(c.absPath);
      const s = measure(buf);
      const packages = await attributeChunk(c.absPath);
      rows.push({ bundler, chunk: c.relPath, role: c.role, ...s, packages });
    }
  }
  const tabsterInMain = rows
    .filter((r) => r.role === 'main' && (r.packages['tabster'] ?? 0) > 0)
    .map((r) => ({ bundler: r.bundler, chunk: r.chunk, bytes: r.packages['tabster'] }));
  return { app, rows, tabsterInMain, pass: tabsterInMain.length === 0 };
}
```

- [ ] **Step 2: Add a plain-text table formatter**

Add above `main`:

```ts
function formatBytes(n: number): string {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`;
  return `${(n / 1024 / 1024).toFixed(2)}MB`;
}

function tabsterCell(packages: PackageBytes): string {
  const b = packages['tabster'] ?? 0;
  return b === 0 ? 'no' : `yes(${formatBytes(b)})`;
}

function renderTable(report: AppReport): string {
  const header = ['bundler', 'chunk', 'role', 'raw', 'gzip', 'brotli', 'tabster'];
  const rows = report.rows.map((r) => [
    r.bundler,
    r.chunk,
    r.role,
    formatBytes(r.raw),
    formatBytes(r.gzip),
    formatBytes(r.brotli),
    tabsterCell(r.packages),
  ]);
  const widths = header.map((h, i) =>
    Math.max(h.length, ...rows.map((row) => row[i].length)),
  );
  const pad = (cells: string[]) =>
    cells.map((c, i) => c.padEnd(widths[i])).join('  ');
  const lines = [pad(header), pad(widths.map((w) => '-'.repeat(w)))];
  for (const row of rows) lines.push(pad(row));

  const totals = new Map<Bundler, number>();
  for (const r of report.rows) totals.set(r.bundler, (totals.get(r.bundler) ?? 0) + r.raw);
  lines.push('');
  lines.push(
    `Totals (raw): ${[...totals.entries()]
      .map(([b, n]) => `${b} ${formatBytes(n)}`)
      .join(' | ')}`,
  );
  lines.push('');
  if (report.pass) {
    lines.push('tabster check: PASS — no main chunk contains tabster');
  } else {
    lines.push('tabster check: FAIL');
    for (const hit of report.tabsterInMain) {
      lines.push(`  ${hit.bundler} ${hit.chunk} contains ${formatBytes(hit.bytes)} of tabster`);
    }
  }
  return lines.join('\n');
}
```

- [ ] **Step 3: Rewrite `main` to emit the table, write JSON, and exit non-zero on failure**

Add `import { writeFileSync } from 'node:fs';` to the top of the file if not already present. Replace `main` with:

```ts
async function main(): Promise<void> {
  const [app] = process.argv.slice(2);
  if (!app) {
    console.error('usage: tsx scripts/report.ts <app>');
    process.exit(2);
  }
  const report = await buildReport(app);
  console.log(renderTable(report));
  const jsonPath = resolve(ROOT, 'dist', `report-${app}.json`);
  writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  console.log(`\nwrote ${relative(ROOT, jsonPath)}`);
  if (!report.pass) process.exit(1);
}
```

- [ ] **Step 4: Run the reporter**

Run: `pnpm report menu-app`
Expected: prints a formatted table, a `Totals (raw):` line, and `tabster check: PASS — no main chunk contains tabster`. Writes `dist/report-menu-app.json`. Exits 0.

- [ ] **Step 5: Inspect the JSON**

Run: `cat dist/report-menu-app.json | head -40`
Expected: valid JSON with `app`, `rows`, `tabsterInMain: []`, `pass: true`.

- [ ] **Step 6: Commit**

```bash
git add scripts/report.ts
git commit -m "feat(report): unified table output, JSON dump, tabster assertion"
```

---

## Task 9: End-to-end wiring

**Files:**
- Modify: `scripts/build.ts`

- [ ] **Step 1: Make the `all` target also run the report**

In `scripts/build.ts`, replace the `'all'` case with:

```ts
    case 'all': {
      await buildVite(app);
      await buildWebpack(app);
      await buildRspack(app);
      const { spawnSync } = await import('node:child_process');
      const r = spawnSync('pnpm', ['report', app], { stdio: 'inherit' });
      if (r.status !== 0) process.exit(r.status ?? 1);
      break;
    }
```

- [ ] **Step 2: Run the full pipeline**

Run: `pnpm build menu-app`
Expected: three builds run in sequence (Vite, Webpack, Rspack), then the reporter runs, prints the unified table, writes `dist/report-menu-app.json`, and exits 0 with `tabster check: PASS`.

- [ ] **Step 3: Verify acceptance criteria**

Check each acceptance criterion from the spec:
- `pnpm install` succeeded in Task 1.
- Each `build:*` command produces a runnable `dist/<bundler>/menu-app/index.html` + JS + source maps — verified in Tasks 3–5.
- Each build emits ≥ 2 JS chunks — verified in Task 6 Step 2 discovery output.
- `pnpm report menu-app` prints a unified table — verified in Task 8 Step 4.
- `tabster` check passes — verified in Task 8 Step 4.
- Adding a new app is one folder under `apps/` plus `pnpm build <name>` — verify by creating `apps/smoke-app/` with a copy of `main.tsx` + a trivial `App.tsx` that renders `<div>hi</div>` (no Fluent), running `pnpm build smoke-app`, and confirming the three builds succeed. Delete `apps/smoke-app/` afterward.

If any criterion fails, fix and re-verify before the final commit.

- [ ] **Step 4: Commit**

```bash
git add scripts/build.ts
git commit -m "feat(build): run report automatically after 'all' builds"
```

---

## Notes for the implementer

- **Path imports in configs:** `import.meta.dirname` requires Node ≥ 20.11. `tsx` + recent Node on the user's machine should support it. If it doesn't, fall back to `import { fileURLToPath } from 'node:url'; const __dirname = fileURLToPath(new URL('.', import.meta.url));`.
- **Vite output layout:** Vite nests chunks under `assets/`. Webpack/Rspack write directly into the output root by default. `classifyChunks` recurses, so both layouts are handled.
- **`source-map-explorer` output shape:** the `explore()` function returns `ExploreResult`, which contains a `bundles` array (one entry per analyzed file). Each bundle has a `files` map of `{ [source]: { size: number } }`. Older versions returned raw numbers; `attributeChunk` handles both.
- **`html-webpack-plugin` vs `HtmlRspackPlugin`:** both accept `templateContent` as a string. Using an inline string avoids creating a separate template file while keeping the Vite-only `apps/<app>/index.html` authoritative for Vite's convention-based entry discovery.
- **No minifier-swapping:** each bundler uses its default (esbuild for Vite, Terser for Webpack, Rspack's built-in SWC minifier for Rspack). Differences in output size across bundlers are partially attributable to minifier choice — that's expected and is the point of the comparison.
