# LEARNINGS

What we learned trying to make Fluent UI v9's tabster footprint smaller through bundler-level and source-level changes, and which interventions actually moved the needle.

## The problem

Every lazy chunk that uses a Fluent v9 surface (Menu, Dialog, Popover, Combobox, etc.) pulls in ~60KB of `tabster` code. Swapping the Fluent surface doesn't change that number much — Menu costs the same as Dialog costs the same as Popover. Tree-shaking does not help. Different Fluent packages use different tabster subsystems (the `Mover`, `Modalizer`, `Groupper`, `Deloser`, `Restorer`, `CrossOrigin`, `Outline`, `ObservedElement` primitives), so in principle a bundler should be able to give `Dialog`-only consumers a smaller chunk than `Menu`-only consumers. In practice it couldn't.

## What didn't work

### Rollup `preserveModules: true` on tabster

Hypothesis: if tabster ships per-module ESM output instead of a single bundle, webpack/rspack tree-shaking will see module boundaries and drop unused subsystems.

Result: ~1–2KB savings per app. Effectively zero.

Why: tabster's `Tabster.ts` (the "hub" module that exports `createTabster`, `getMover`, `getModalizer`, etc.) had a static `import` of every subsystem class at the top of the file:

```ts
import { GroupperAPI } from "./Groupper";
import { MoverAPI }    from "./Mover";
import { ModalizerAPI } from "./Modalizer";
import { DeloserAPI }   from "./Deloser";
// ...
```

Each `get*` function in this file instantiates its corresponding class (`new MoverAPI(...)`, `new ModalizerAPI(...)`, etc.). Because all of those class imports are at the top of a single module, once any function from `Tabster.ts` is reachable from a consumer, the entire static import graph is reachable, and every subsystem ships. `preserveModules` at the output layer can't undo what's already entangled in the source.

### Hoping webpack's splitChunks would save us

Default `splitChunks: { chunks: 'async' }` extracts shared async deps into a single vendor chunk. That's the observed behavior in `tabster-split-app`: both `LazyModalizer` and `LazyMover` end up pointing at the same ~68KB tabster chunk. `splitChunks` can only work with the module graph it's given; it can't split *within* a module that statically imports everything.

## What worked

Two source-level changes, both non-breaking.

### 1. Refactor tabster: split `get*` into subpath modules

Each of the eight `get<Subsystem>` functions was moved from `Tabster.ts` into its own file under `src/get/`:

```
src/get/getGroupper.ts       // imports GroupperAPI only
src/get/getMover.ts          // imports MoverAPI only
src/get/getModalizer.ts      // imports ModalizerAPI only
src/get/getDeloser.ts        // imports DeloserAPI only
src/get/getOutline.ts        // imports OutlineAPI only
src/get/getObservedElement.ts // imports ObservedElementAPI only
src/get/getRestorer.ts       // imports RestorerAPI only
src/get/getCrossOrigin.ts    // imports CrossOriginAPI + sibling get*
```

`Tabster.ts` lost its subsystem imports. It still contains the `TabsterCore` class (which holds optional typed slots for each subsystem but doesn't import their runtime classes — the constructor instantiates only always-loaded parts: `KeyboardNavigationState`, `FocusedElementState`, `FocusableAPI`, `UncontrolledAPI`), plus `createTabster`, `disposeTabster`, `getTabster`, `forceCleanup`, etc.

`src/index.ts` re-exports each `get*` from its new location so existing consumers that `import { getMover } from 'tabster'` keep working.

`package.json` gained an `exports` map with subpath entries:

```json
"exports": {
  ".":               { "types": "./dist/index.d.ts", "import": "./dist/esm/index.js", "require": "./dist/index.js" },
  "./mover":         { "import": "./dist/esm/get/getMover.js" },
  "./modalizer":     { "import": "./dist/esm/get/getModalizer.js" },
  "./groupper":      { "import": "./dist/esm/get/getGroupper.js" },
  "./deloser":       { "import": "./dist/esm/get/getDeloser.js" },
  "./restorer":      { "import": "./dist/esm/get/getRestorer.js" },
  "./observed-element": { "import": "./dist/esm/get/getObservedElement.js" },
  "./outline":       { "import": "./dist/esm/get/getOutline.js" },
  "./cross-origin":  { "import": "./dist/esm/get/getCrossOrigin.js" }
}
```

The Rollup config was also switched to `preserveModules: true` for ESM output so the per-module files exist at predictable paths.

### 2. Patch `@fluentui/react-tabster` hooks to use the subpaths

Every `react-tabster` hook that imports a `get*` function now imports from the subpath instead of the main entry. The patch (via `pnpm patch`, stored at `patches/@fluentui__react-tabster.patch`) rewrites these imports in the compiled ESM output:

```diff
- import { getModalizer } from 'tabster';
+ import { getModalizer } from 'tabster/modalizer';

- import { getMover, MoverDirections } from 'tabster';
+ import { getMover } from 'tabster/mover';
+ import { MoverDirections } from 'tabster';

- import { getGroupper, GroupperTabbabilities } from 'tabster';
+ import { getGroupper } from 'tabster/groupper';
+ import { GroupperTabbabilities } from 'tabster';

- import { getModalizer, getRestorer, RestorerTypes } from 'tabster';
+ import { getModalizer } from 'tabster/modalizer';
+ import { getRestorer } from 'tabster/restorer';
+ import { RestorerTypes } from 'tabster';

- import { getRestorer, getTabsterAttribute, RestorerTypes } from 'tabster';
+ import { getRestorer } from 'tabster/restorer';
+ import { getTabsterAttribute, RestorerTypes } from 'tabster';

- import { getObservedElement } from 'tabster';
+ import { getObservedElement } from 'tabster/observed-element';
```

Constants (`RestorerTypes`, `MoverDirections`, `GroupperTabbabilities`, `TABSTER_ATTRIBUTE_NAME`) and core helpers (`createTabster`, `disposeTabster`, `getTabsterAttribute`) still come from main `tabster`. They live in leaf modules (`Consts.ts`, `Events.ts`, `AttributeHelpers.ts`) that don't pull in any subsystem.

Hooks patched: `useActivateModal`, `useArrowNavigationGroup`, `useFocusableGroup`, `useFocusObserved`, `useModalAttributes`, `useObservedElement`, `useRestoreFocus`.

## Results

`tabster-split-app` (lazy `Dialog` + lazy `TabList`):

**Before:** one shared tabster chunk, ~68KB, containing every subsystem.

**After:** tabster is now distributed across three chunks:

| Chunk | Size (raw) | Contents |
|---|---|---|
| Shared core | ~43KB | `Utils`, `FocusedElement`, `Focusable`, `Root`, `Tabster`, `Instance`, `DOMAPI`, `MutationEvent`, `Events`, `Consts`, `Keys`, `KeyboardNavigation`, `Uncontrolled` |
| Modalizer consumer | ~12KB | `Modalizer.js` + `Restorer.js` + two `get*` shims |
| Mover consumer | ~14KB | `Mover.js` + `getMover.js` shim |

**Absent from every chunk** (truly dead-code-eliminated): `Groupper.js`, `Deloser.js`, `CrossOrigin.js` (33KB!), `Outline.js`, `State/ObservedElement.js`.

**Per-interaction tabster cost:**
- Modalizer-only path: 43 + 12 = **55KB** (was 68KB — saves ~20%)
- Mover-only path: 43 + 14 = **57KB** (was 68KB — saves ~16%)
- An imaginary Groupper-only app would save even more, since the old monolithic 68KB included Groupper + CrossOrigin + Deloser + Outline + ObservedElement drag-along.

`menu-app` (single lazy chunk using `Menu`): total stays at ~60KB because Menu genuinely uses Mover + Restorer + core. But the chunk no longer contains Modalizer, Groupper, Deloser, CrossOrigin, Outline, or ObservedElement — files that the old build shipped for nothing.

## Takeaways

1. **Tree-shaking can't overcome architectural coupling.** If a hub module statically imports every subsystem, nothing downstream can separate them. The fix has to be in the hub.

2. **Subpath exports + import-site changes are the effective lever, not build-flags.** `preserveModules` looks like a tree-shaking knob but does nothing against entangled source. Explicit `from 'tabster/modalizer'` imports bypass tree-shaking entirely by scoping reachability at the import statement.

3. **The published `@fluentui/react-tabster` compiled output is a second module boundary.** Because Fluent packages ship precompiled `.js`, patching at the consumer side (via `pnpm patch`) is the only way to verify the hypothesis without waiting on an upstream release.

4. **`CrossOrigin.js` was the quiet villain.** At 33KB it was the single largest subsystem, and no Fluent package calls `getCrossOrigin`. Before our refactor it rode along in every Fluent app's lazy tabster chunk purely because `Tabster.ts` statically imported `CrossOriginAPI`. After the refactor it's gone from every app we measured.

5. **Savings scale inversely with subsystem coverage.** A surgical app (`Dialog` only, or `Combobox` only) saves the most. A full-Fluent dashboard that touches Menu, Dialog, Tree, Table, etc. will approach the old footprint because it legitimately exercises most subsystems.

## Production plan

Both changes are non-breaking and can land upstream:

- **`microsoft/tabster`**: apply the `src/get/` split + `preserveModules` + `exports` map. The main entry still re-exports everything, so existing consumers keep working unchanged.
- **`microsoft/fluentui` (`@fluentui/react-tabster`)**: rewrite hook imports to use the subpaths. The hook API is unchanged — only the import source moves.

End users do nothing. Apps that already use Fluent automatically get smaller lazy chunks proportional to the subsystems they don't touch.
