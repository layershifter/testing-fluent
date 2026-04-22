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
│   ├── menu-app/
│   │   ├── package.json            # metadata only (name, description)
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   └── LazyMenu.tsx
│   ├── button-app/
│   │   ├── package.json
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   └── LazyButton.tsx
│   ├── multi-lazy-app/
│   │   ├── package.json
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── LazyMenu.tsx
│   │   ├── LazyPopover.tsx
│   │   ├── LazyDialog.tsx
│   │   ├── LazyTab.tsx
│   │   └── LazyCombobox.tsx
│   └── tabster-split-app/
│       ├── package.json
│       ├── index.html
│       ├── main.tsx
│       ├── App.tsx
│       ├── LazyModalizer.tsx
│       └── LazyMover.tsx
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
    └── rspack/<app>/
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

**`apps/menu-app/package.json`** — metadata only (not installed; not referenced by the build). Used by the reporter for human-readable labelling:

```json
{
  "name": "menu-app",
  "description": "Fluent Button + Input eagerly; Menu tree (MenuTrigger/MenuPopover/MenuList/MenuItem) lazy."
}
```

## The second app: `button-app`

Mirrors `menu-app` in structure but the lazy component uses only `Button`, no `Menu`. Purpose: a comparison data point where `tabster` should not land anywhere (Menu is the only component that pulls it in).

**`apps/button-app/main.tsx`** — identical to `menu-app/main.tsx`.

**`apps/button-app/App.tsx`** — same structure as `menu-app/App.tsx` but imports `LazyButton` instead of `LazyMenu`.

**`apps/button-app/LazyButton.tsx`** — renders a single `<Button>Lazy button</Button>`. No `Menu`, no `tabster` surface at all.

**`apps/button-app/index.html`** — same as `menu-app/index.html`.

**`apps/button-app/package.json`** — metadata:

```json
{
  "name": "button-app",
  "description": "Fluent Button + Input eagerly; Button-only lazy chunk (no Menu, no tabster)."
}
```

Because `Button` is also eagerly imported in `App.tsx`, bundlers will typically resolve `Button` into the main chunk and the lazy chunk will contain only the wrapper module plus a pointer back to the shared Button implementation — much smaller than `menu-app`'s lazy chunk. This is expected and is the point of the comparison.

## The third app: `multi-lazy-app`

Five sibling lazy chunks, each exercising a different Fluent surface. Purpose: observe how each bundler's default chunk-sharing logic distributes transitive deps (notably `tabster`, used by `Menu`, `Popover`, and `Dialog`) when multiple async entry points share them.

**`apps/multi-lazy-app/main.tsx`** — identical to `menu-app/main.tsx`.

**`apps/multi-lazy-app/App.tsx`** — wraps the app in `FluentProvider theme={webLightTheme}` and renders five `React.lazy`-imported components, each inside its own `<Suspense fallback={null}>`. No eager Fluent components beyond `FluentProvider` — the app's main chunk intentionally contains only provider + bootstrap, so the five lazy chunks are the primary shape of interest.

**Lazy components (one file each):**
- `LazyMenu.tsx` — `Menu` + `MenuTrigger` + `MenuPopover` + `MenuList` + `MenuItem` (pulls in `tabster`).
- `LazyPopover.tsx` — `Popover` + `PopoverTrigger` + `PopoverSurface` (pulls in `tabster`).
- `LazyDialog.tsx` — `Dialog` + `DialogTrigger` + `DialogSurface` + `DialogBody` + `DialogTitle` + `DialogContent` + `DialogActions` (pulls in `tabster`).
- `LazyTab.tsx` — `TabList` + `Tab` (no `tabster`).
- `LazyCombobox.tsx` — `Combobox` + `Option` (no `tabster`).

**Chunk naming.** Each `lazy(() => import(…))` call uses a `/* webpackChunkName: "<name>" */` magic comment so Webpack and Rspack emit named chunks (e.g. `LazyMenu.<hash>.js`) rather than numeric IDs. Vite/Rollup derives chunk names from source file names automatically, so the same name shows up in Vite's output too. This convention applies to all apps in the testbed.

**`apps/multi-lazy-app/package.json`** — metadata:

```json
{
  "name": "multi-lazy-app",
  "description": "Five sibling lazy chunks: Menu, Popover, Dialog, Tab, Combobox — each a different Fluent surface."
}
```

Expected behavior: all three bundlers extract `tabster` into a single shared lazy chunk (vendored across `LazyMenu`/`LazyPopover`/`LazyDialog`) rather than duplicating it per chunk, via each bundler's default async-chunk-sharing heuristics. The `tabster` acceptance check (no bytes in any main chunk) still holds.

## The fourth app: `tabster-split-app`

Two lazy chunks targeting different tabster subsystems. Purpose: test whether bundlers can isolate tabster's *internal subsystems* (Modalizer vs Mover) across separate async entry points, or whether tabster is structurally monolithic enough that any usage pulls in the whole runtime.

**`apps/tabster-split-app/main.tsx`** — identical to the other apps.

**`apps/tabster-split-app/App.tsx`** — `FluentProvider` + two `<Suspense>`-wrapped lazy imports. No eager Fluent components beyond the provider.

**Lazy components:**
- `LazyModalizer.tsx` — `Dialog` (the minimal Modalizer consumer: `Dialog` + `DialogTrigger` + `DialogSurface` + `DialogBody` + `DialogTitle` + `DialogContent` + `DialogActions`).
- `LazyMover.tsx` — `TabList` + `Tab` × 3 (the cleanest Mover consumer; `TabList` uses `useArrowNavigationGroup`).

**`apps/tabster-split-app/package.json`** — metadata:

```json
{
  "name": "tabster-split-app",
  "description": "Two lazy chunks: one Modalizer consumer (Dialog), one Mover consumer (TabList). Tests whether bundlers isolate tabster subsystems per chunk."
}
```

Observed behavior (April 2026, Webpack 5.x / Rspack 1.x / Vite 5.x with default splitChunks): **all three bundlers extract tabster into a single shared lazy chunk that both `LazyModalizer` and `LazyMover` load from.** Tabster is not split by subsystem. This confirms that tabster's `createTabster()` bootstrap statically references Modalizer, Mover, and Groupper subsystems from the same module graph, so bundler-level tree-shaking cannot separate them. Any per-subsystem split would require changes inside tabster itself (per-subsystem entry points), not bundler configuration.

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

1. **Read app metadata.** Load `apps/<app>/package.json` (if present) and extract the `description` field. The reporter prints it as a one-line header above the table.
2. **Discover chunks.** Parse the emitted `index.html` to find the entry script; mark that file as `main`. Mark all other `*.js`/`*.mjs` files in the output tree as `lazy`.
3. **Measure.** For each chunk, compute raw bytes and gzipped bytes (zlib level 9). Sum for totals.
4. **Attribute bytes to packages.** Invoke `source-map-explorer` programmatically on each chunk with JSON output. Normalize each attributed source path to a package name: `node_modules/<pkg>` → `pkg`, `node_modules/@scope/pkg` → `@scope/pkg`, and local app source → `<app>`.
5. **Check `tabster`.** If any chunk tagged `main` has non-zero bytes attributed to `tabster`, fail with exit code 1. Otherwise pass.
6. **Emit a plain-text table to stdout** with columns `bundler`, `chunk`, `role`, `raw`, `gzip`, `tabster`, preceded by the app name and description header. After the table, print two total lines: `Totals main (raw)` (initial-load size per bundler — main chunks only) and `Totals lazy (raw)` (worst-case lazy-chunk sum per bundler). Lumping main and lazy into one total conflates initial-load cost with worst-case download, so they are reported separately. Finally, print the `tabster` check result. No file artifacts are written.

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
4. `pnpm report menu-app` prints a unified table with raw and gzip numbers for every chunk and reports `tabster` placement.
5. The `tabster` check passes for `menu-app` — zero bytes of `tabster` attributed to any main chunk across all three bundlers.
6. `tabster` does not appear in any chunk of `button-app` (main or lazy) — since no component that needs it is imported.
7. `tabster` does not appear in any main chunk of `multi-lazy-app`; bundlers must route it into one or more lazy chunks.
8. The reporter prints the app `description` from `apps/<app>/package.json` above the table.
9. Adding a new app is one new folder under `apps/<name>/` (with `package.json`, `index.html`, `main.tsx`, `App.tsx`, and any lazy modules) plus running `pnpm build <name>`; no config edits required.

## Out of scope

- Dev-server / HMR comparison.
- Custom chunking strategies.
- Minifier comparison (each bundler uses its default).
- CSS measurement.
- Linting / formatting.
- CI integration.
