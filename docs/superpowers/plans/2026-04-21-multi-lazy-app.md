# Multi-Lazy App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third test app `multi-lazy-app` with five sibling lazy chunks (Menu, Popover, Dialog, Tab, Combobox) to observe how each bundler handles shared Fluent internals across multiple async boundaries.

**Architecture:** Single app under `apps/multi-lazy-app/` following the existing convention. Top-level `App.tsx` renders five `React.lazy`-imported components side-by-side, each inside its own `<Suspense fallback={null}>`. The lazy components share transitive deps (e.g., `tabster` is used by Menu, Popover, and Dialog but not Tab or Combobox) which forces each bundler's chunk-sharing heuristics into view. Each dynamic `import()` carries a `/* webpackChunkName: "<name>" */` magic comment so Webpack and Rspack emit named chunk files. No changes to bundler configs, reporter, or build dispatcher — the existing pipeline picks up the new app automatically.

**Tech Stack:** React 19 · `@fluentui/react-components` v9 (`Menu`, `Popover`, `Dialog`, `TabList`/`Tab`, `Combobox`/`Option`) · existing Vite/Webpack/Rspack pipelines.

---

## Why this app

The testbed already covers two endpoints:
- `menu-app`: one lazy chunk, one Fluent component tree, tabster expected in lazy.
- `button-app`: one lazy chunk, no tabster-using component, tabster absent everywhere.

This adds a middle data point: three lazy entry points that all depend on `tabster`. The question it answers is how each bundler's default chunking behavior distributes a shared transitive dep across multiple async chunks:
- Does it duplicate tabster into each lazy chunk?
- Does it extract tabster into a separate shared chunk?
- Does it move tabster into the main chunk? (Would fail the acceptance check.)

The reporter's existing per-chunk package attribution will answer this directly.

---

## File Structure

```
apps/
└── multi-lazy-app/
    ├── package.json         # name + description metadata
    ├── index.html           # Vite entry (Webpack/Rspack use inline template)
    ├── main.tsx             # createRoot bootstrap
    ├── App.tsx              # FluentProvider with five Suspense-wrapped lazy imports
    ├── LazyMenu.tsx         # Menu (MenuTrigger + Button + MenuPopover + MenuList + MenuItem)
    ├── LazyPopover.tsx      # Popover (PopoverTrigger + Button + PopoverSurface)
    ├── LazyDialog.tsx       # Dialog (DialogTrigger + Button + DialogSurface + body/title/content)
    ├── LazyTab.tsx          # TabList + Tab × 3
    └── LazyCombobox.tsx     # Combobox + Option × 3
```

No other files change. The existing bundler configs read `apps/<APP>/` by convention, and the reporter walks `dist/<bundler>/<app>/` regardless of how many lazy chunks exist.

---

## Task 1: Scaffold `multi-lazy-app` (metadata + entry + top-level App)

**Files:**
- Create: `apps/multi-lazy-app/package.json`
- Create: `apps/multi-lazy-app/index.html`
- Create: `apps/multi-lazy-app/main.tsx`
- Create: `apps/multi-lazy-app/App.tsx`

- [ ] **Step 1: Create `apps/multi-lazy-app/package.json`**

```json
{
  "name": "multi-lazy-app",
  "description": "Three sibling lazy chunks: Menu, Popover, Dialog — each pulling tabster via a different Fluent surface."
}
```

- [ ] **Step 2: Create `apps/multi-lazy-app/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>multi-lazy-app</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 3: Create `apps/multi-lazy-app/main.tsx`**

```tsx
import { createRoot } from 'react-dom/client';
import { App } from './App';

const container = document.getElementById('root');
if (!container) throw new Error('#root not found');
createRoot(container).render(<App />);
```

- [ ] **Step 4: Create `apps/multi-lazy-app/App.tsx`**

```tsx
import { lazy, Suspense } from 'react';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';

const LazyAppA = lazy(() =>
  import('./LazyAppA').then((m) => ({ default: m.LazyAppA })),
);
const LazyAppB = lazy(() =>
  import('./LazyAppB').then((m) => ({ default: m.LazyAppB })),
);
const LazyAppC = lazy(() =>
  import('./LazyAppC').then((m) => ({ default: m.LazyAppC })),
);

export const App = () => (
  <FluentProvider theme={webLightTheme}>
    <Suspense fallback={null}>
      <LazyAppA />
    </Suspense>
    <Suspense fallback={null}>
      <LazyAppB />
    </Suspense>
    <Suspense fallback={null}>
      <LazyAppC />
    </Suspense>
  </FluentProvider>
);
```

Note: `App.tsx` intentionally does NOT import `Button` or `Input` eagerly. The two other test apps do so to keep a stable main-chunk baseline, but for this app we want the three lazy chunks to be the primary shape of interest. Each lazy component will own its own `Button` trigger.

At this point `App.tsx` references three files that don't exist yet — that's expected. TypeScript will fail until Task 2 creates them. Don't run `tsc --noEmit` yet.

- [ ] **Step 5: Commit**

```bash
git add apps/multi-lazy-app/package.json apps/multi-lazy-app/index.html apps/multi-lazy-app/main.tsx apps/multi-lazy-app/App.tsx
git commit -m "feat(multi-lazy-app): scaffold app metadata and top-level entry"
```

---

## Task 2: Add the three lazy components

**Files:**
- Create: `apps/multi-lazy-app/LazyAppA.tsx`
- Create: `apps/multi-lazy-app/LazyAppB.tsx`
- Create: `apps/multi-lazy-app/LazyAppC.tsx`

- [ ] **Step 1: Create `apps/multi-lazy-app/LazyAppA.tsx`** (Menu)

```tsx
import {
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  Button,
} from '@fluentui/react-components';

export const LazyAppA = () => (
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

- [ ] **Step 2: Create `apps/multi-lazy-app/LazyAppB.tsx`** (Popover)

```tsx
import {
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Button,
} from '@fluentui/react-components';

export const LazyAppB = () => (
  <Popover>
    <PopoverTrigger disableButtonEnhancement>
      <Button>Open popover</Button>
    </PopoverTrigger>
    <PopoverSurface>
      <div>Popover content</div>
    </PopoverSurface>
  </Popover>
);
```

- [ ] **Step 3: Create `apps/multi-lazy-app/LazyAppC.tsx`** (Dialog)

```tsx
import {
  Dialog,
  DialogTrigger,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@fluentui/react-components';

export const LazyAppC = () => (
  <Dialog>
    <DialogTrigger disableButtonEnhancement>
      <Button>Open dialog</Button>
    </DialogTrigger>
    <DialogSurface>
      <DialogBody>
        <DialogTitle>Dialog title</DialogTitle>
        <DialogContent>Dialog content</DialogContent>
        <DialogActions>
          <DialogTrigger disableButtonEnhancement>
            <Button appearance="secondary">Close</Button>
          </DialogTrigger>
        </DialogActions>
      </DialogBody>
    </DialogSurface>
  </Dialog>
);
```

- [ ] **Step 4: Verify types**

Run: `pnpm exec tsc --noEmit`
Expected: exits 0.

If any of the named Fluent v9 exports (`PopoverTrigger`, `DialogBody`, `DialogActions`, etc.) don't exist or moved, report BLOCKED with the exact TypeScript error — don't silently rename or work around it. (They should exist in `@fluentui/react-components` ≥ 9.x.)

- [ ] **Step 5: Commit**

```bash
git add apps/multi-lazy-app/LazyAppA.tsx apps/multi-lazy-app/LazyAppB.tsx apps/multi-lazy-app/LazyAppC.tsx
git commit -m "feat(multi-lazy-app): add LazyAppA (Menu), LazyAppB (Popover), LazyAppC (Dialog)"
```

---

## Task 3: Build and verify

**Files:**
- No file changes. Run and observe only.

- [ ] **Step 1: Build all three bundlers and run the reporter**

Run: `pnpm build multi-lazy-app`
Expected:
- All three bundlers complete successfully.
- Reporter prints the app header (`App: multi-lazy-app` + `Description: …`).
- Reporter shows multiple lazy rows per bundler (at least 3 — one for each lazy import; bundlers may additionally emit tiny runtime/helper chunks or a shared vendor chunk).
- `tabster check: PASS — no main chunk contains tabster`.
- Process exits 0.

- [ ] **Step 2: Inspect tabster placement across the lazy chunks**

Re-read the `tabster` column in the printed table. There are three plausible outcomes, all of which are acceptable as long as the PASS assertion holds:

1. **Duplicated:** tabster bytes appear in each of the three lazy chunks (a/b/c). This means the bundler inlines the shared dep per async chunk with no sharing.
2. **Shared:** tabster bytes appear in exactly one lazy chunk (typically a vendor-style split chunk), and the three "component" chunks are slim. This means the bundler extracted the shared dep.
3. **Mixed:** tabster appears in two of the three (e.g., extracted only when the size crosses a threshold).

Record which outcome each bundler produced. Since the reporter already prints `yes(<bytes>)` per chunk, no additional tooling is needed.

If tabster appears in a `main` chunk, the assertion fails and the process exits 1. Stop and escalate — this would be a regression from the testbed's invariant.

- [ ] **Step 3: Verify the app still lands as expected in the existing apps**

Run: `pnpm build menu-app` then `pnpm build button-app` (or once: `pnpm build menu-app && pnpm build button-app`). Confirm neither regressed. Expected: both still PASS with their existing totals.

- [ ] **Step 4: Commit (only if any of the prior steps uncovered a fix)**

If Steps 1–3 all passed without changes, skip this step — Task 3 is pure verification. If a fix was required (e.g., a Fluent component rename), commit the fix with an appropriate message.

---

## Notes for the implementer

- **No config or reporter changes.** If you find yourself editing `configs/*.config.ts`, `scripts/build.ts`, or `scripts/report.ts`, stop and escalate. This feature should be pure app addition.
- **App naming.** `multi-lazy-app` matches the convention of `menu-app`, `button-app`. Don't shorten or re-case (pnpm's script path discovery is literal).
- **No README entry needed yet.** The README lists `menu-app` and `button-app` as examples; a multi-lazy app is worth adding there but only after Task 3 confirms what the output actually looks like — do that as a separate docs commit once the data is in.
- **Each lazy component uses `disableButtonEnhancement`** on its trigger. This is mandatory when the trigger child is already a Fluent `Button` (prevents double-wrapping and the associated console warning / a11y violation).
