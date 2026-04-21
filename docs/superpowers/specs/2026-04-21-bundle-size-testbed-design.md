# Bundle-size testbed for Fluent UI v9 across Vite, Webpack, and Rspack

## Purpose

Measure and compare production bundle sizes of the same React 19 + `@fluentui/react-components` application built with three bundlers:

- **Vite** (Rollup under the hood, SWC React transform)
- **Webpack** with `swc-loader`
- **Rspack** with `builtin:swc-loader`

The testbed must support multiple apps over time (the first is `menu-app`; more will be added), build each app independently per bundler, and produce a unified report that shows per-chunk sizes and attributes bytes to npm packages via source maps. A specific acceptance check: **`tabster` bytes must appear only in lazy chunks, never in main chunks**.

## Layout

Single pnpm project, one dependency tree, three bundler configs, N apps.

```
testing-fluent/
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── apps/
│   └── menu-app/
│       ├── index.html
│       ├── main.tsx
│       ├── App.tsx
│       └── LazyMenu.tsx
├── configs/
│   ├── vite.config.ts
│   ├── webpack.config.ts
│   └── rspack.config.ts
├── scripts/
│   ├── build.ts      # dispatcher: pnpm build:<bundler> <app>
│   └── report.ts     # unified reporter
└── dist/
    ├── vite/<app>/
    ├── webpack/<app>/
    ├── rspack/<app>/
    └── report-<app>.json
```

Each bundler config reads `APP` from an env var set by `scripts/build.ts`, resolves entry `apps/<APP>/main.tsx`, and writes output to `dist/<bundler>/<APP>/`.

## The first app: `menu-app`

**`apps/menu-app/main.tsx`** — standard `react-dom/client` bootstrap that mounts `<App />` into `#root`.

**`apps/menu-app/App.tsx`** — wraps the app in `FluentProvider theme={webLightTheme}`, renders a `Button` and an `Input`, and a `React.lazy`-imported `LazyMenu` inside `<Suspense fallback={null}>`.

**`apps/menu-app/LazyMenu.tsx`** — a `Menu` with `MenuTrigger` + `Button` trigger and a `MenuPopover` containing a `MenuList` of three `MenuItem`s.

**`apps/menu-app/index.html`** — minimal HTML with `<div id="root">` and a `<script type="module" src="./main.tsx">`. Each bundler's HTML plugin rewrites the script tag during build.

Deviations from the initial spec, confirmed with the user:
- Theme export is `webLightTheme` (not `lightWebTheme`).
- Menu surface is `MenuPopover`, not `MenuPopoverSurface`.
- Menu requires a `MenuTrigger`; added a trigger `Button`.

## Bundler configs

All three:
- produce **production** builds,
- emit **source maps** (required by the reporter),
- use **default** code splitting (no custom `splitChunks`/`manualChunks`) — we want to measure what each bundler does out of the box,
- use **automatic JSX runtime** and **ES2020** target,
- rely on **SWC** to strip TypeScript and transform JSX — no `tsc`/`ts-loader` in any pipeline,
- emit HTML via each ecosystem's standard plugin.

**Vite** — `@vitejs/plugin-react-swc`; `build.sourcemap: true`; Vite's default `esbuild` minifier; Rollup's default chunking (one chunk per dynamic import).

**Webpack** — `mode: 'production'`, `devtool: 'source-map'`, `swc-loader` for `.tsx?` with `@swc/core`; `html-webpack-plugin` for HTML; default `optimization.splitChunks` (`chunks: 'async'`).

**Rspack** — `@rspack/core` + `@rspack/cli`, `builtin:swc-loader`, `rspack.HtmlRspackPlugin`; default splitChunks (mirrors Webpack's).

## Build commands

- `pnpm build:vite <app>` / `build:webpack <app>` / `build:rspack <app>` — builds one app with one bundler.
- `pnpm build <app>` — runs all three, then `report`.
- `pnpm report <app>` — runs the reporter against `dist/*/<app>/`.

Builds are independent: nothing shares state between bundlers beyond the source in `apps/<app>/`.

## Unified reporter

`scripts/report.ts` does the following per bundler:

1. **Discover chunks.** Parse the emitted `index.html` to find the entry script; mark that file as `main`. Mark all other `*.js`/`*.mjs` files in the output tree as `lazy`.
2. **Measure.** For each chunk, compute raw bytes, gzipped bytes (zlib level 9), and brotli bytes (default quality). Sum for totals.
3. **Attribute bytes to packages.** Invoke `source-map-explorer` programmatically on each chunk with JSON output. Normalize each attributed source path to a package name: `node_modules/<pkg>` → `pkg`, `node_modules/@scope/pkg` → `@scope/pkg`, and local app source → `<app>`.
4. **Check `tabster`.** If any chunk tagged `main` has non-zero bytes attributed to `tabster`, fail with exit code 1. Otherwise pass.
5. **Emit a plain-text table to stdout and a JSON file** (`dist/report-<app>.json`) containing per-chunk rows (`bundler`, `chunk`, `role`, `raw`, `gzip`, `brotli`, `packages` map) and top-level totals plus the `tabster` check result.

The reporter works identically for all three bundlers because `source-map-explorer` consumes source maps, not bundler-specific stats.

CSS measurement is out of scope for `menu-app` — Fluent v9 uses Griffel (runtime CSS-in-JS), so no static CSS is emitted. Reporter can be extended later when an app produces CSS.

## Dependencies

**Runtime:**
- `react@^19`, `react-dom@^19`
- `@fluentui/react-components` (latest 9.x)

**Build:**
- Vite: `vite`, `@vitejs/plugin-react-swc`
- Webpack: `webpack`, `webpack-cli`, `swc-loader`, `@swc/core`, `html-webpack-plugin`
- Rspack: `@rspack/core`, `@rspack/cli` (Rspack bundles its own SWC)

**Reporter & tooling:**
- `source-map-explorer`
- `tsx` (runs `scripts/*.ts` and loads `*.config.ts` files directly)
- `typescript`, `@types/react`, `@types/react-dom`, `@types/node`

**Shared `tsconfig.json`:** `target: ES2020`, `module: ESNext`, `moduleResolution: Bundler`, `jsx: react-jsx`, `strict: true`, `isolatedModules: true`.

No ESLint / Prettier — this is a measurement harness.

## Acceptance criteria

1. `pnpm install` completes cleanly on pnpm (no peer-dep errors).
2. `pnpm build:vite menu-app`, `pnpm build:webpack menu-app`, `pnpm build:rspack menu-app` each produce a runnable `dist/<bundler>/menu-app/index.html` + JS chunks + source maps.
3. Each build emits at least two JS chunks: one main, one lazy (the `LazyMenu` dynamic import).
4. `pnpm report menu-app` prints a unified table with raw / gzip / brotli numbers for every chunk and reports `tabster` placement.
5. The `tabster` check passes — zero bytes of `tabster` attributed to any main chunk across all three bundlers.
6. Adding a new app is one new folder under `apps/<name>/` plus running `pnpm build <name>`; no config edits required.

## Out of scope

- Dev-server / HMR comparison.
- Custom chunking strategies.
- Minifier comparison (each bundler uses its default).
- CSS measurement.
- Linting / formatting.
- CI integration.
