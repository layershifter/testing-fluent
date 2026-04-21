# CLAUDE.md

Bundle-size testbed comparing Vite, Webpack (swc-loader), and Rspack (builtin:swc-loader) against React 19 + `@fluentui/react-components` v9. See `README.md` for user-facing docs.

## What this repo is

- **Single pnpm project.** One `package.json`, one dependency tree.
- **Multiple test apps** under `apps/<name>/`, each with its own `package.json` (metadata only — `name` and `description`, not installed).
- **Three bundler configs** under `configs/*.config.ts` as factory functions `create<Bundler>Config(app)`.
- **Two Node scripts:**
  - `scripts/build.ts` — dispatcher; calls each bundler's programmatic API.
  - `scripts/report.ts` — per-chunk sizing with `source-map-explorer` attribution; asserts `tabster` is not in any main chunk.

## Commands

```bash
pnpm build:vite <app>       # single bundler
pnpm build:webpack <app>
pnpm build:rspack <app>
pnpm build <app>            # all three + report
pnpm report <app>           # just report (assumes dist exists)
REPORT_TEST=1 pnpm report x # runs reporter's inline self-test and exits
```

## Conventions

- **Pinned discipline on default code splitting.** Do NOT add `splitChunks`, `manualChunks`, or similar — the whole point is to measure what each bundler does by default.
- **Source maps are required.** The reporter reads them. Do not disable `sourcemap`/`devtool: 'source-map'` in any config.
- **No CSS loaders / handlers.** Fluent v9 uses Griffel (runtime CSS-in-JS); static CSS emission is not expected.
- **No CLI packages.** `webpack-cli`/`@rspack/cli` are deliberately omitted — all builds go through programmatic APIs in `scripts/build.ts`.
- **SWC everywhere for TS/JSX.** Vite via `@vitejs/plugin-react-swc`; Webpack via `swc-loader` + `@swc/core`; Rspack via `builtin:swc-loader`. Never add `ts-loader`/`tsc` to the pipeline.
- **No test runner.** Reporter helpers use an inline self-test block gated on `REPORT_TEST=1`. Don't add Jest/Vitest.
- **Plain-text output only.** Reporter writes to stdout; no JSON artifacts, no HTML dashboards.
- **`source-map-explorer` needs `noBorderChecks: true`** — minified bundles emit mapping columns that exceed line length. Don't remove this option.

## Adding a new test app

1. Create `apps/<name>/`:
   - `package.json` — `{ "name": "<name>", "description": "..." }`
   - `index.html` — `<div id="root">` + `<script type="module" src="./main.tsx">`
   - `main.tsx` — `createRoot(#root).render(<App />)`
   - `App.tsx` — top-level component
   - any lazy modules as needed
2. Run `pnpm build <name>`. No config changes required.

## Editing the reporter

`scripts/report.ts` is intentionally one file. Key exports used by future tasks:
- `classifyChunks(distDir)` — parse HTML, return `{ absPath, relPath, role }[]`; throws if no `<script src>` found (loud failure prevents false-passing `tabster` check)
- `measure(buf)` — `{ raw, gzip }`
- `sourcePathToPackage(path)` — `node_modules/@scope/pkg/...` → `@scope/pkg`; `[sourceMappingURL]` → `<runtime>`; app-local → `<app>`
- `attributeChunk(jsPath)` — `source-map-explorer` wrapper; does NOT swallow errors

## Design & plan

- Full spec: `docs/superpowers/specs/2026-04-21-bundle-size-testbed-design.md`
- Implementation plan: `docs/superpowers/plans/2026-04-21-bundle-size-testbed.md`
