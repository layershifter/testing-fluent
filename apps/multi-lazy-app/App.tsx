import { lazy, Suspense } from 'react';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';

const LazyMenu = lazy(() =>
  import(/* webpackChunkName: "LazyMenu" */ './LazyMenu').then((m) => ({ default: m.LazyMenu })),
);
const LazyPopover = lazy(() =>
  import(/* webpackChunkName: "LazyPopover" */ './LazyPopover').then((m) => ({ default: m.LazyPopover })),
);
const LazyDialog = lazy(() =>
  import(/* webpackChunkName: "LazyDialog" */ './LazyDialog').then((m) => ({ default: m.LazyDialog })),
);
const LazyTab = lazy(() =>
  import(/* webpackChunkName: "LazyTab" */ './LazyTab').then((m) => ({ default: m.LazyTab })),
);
const LazyCombobox = lazy(() =>
  import(/* webpackChunkName: "LazyCombobox" */ './LazyCombobox').then((m) => ({ default: m.LazyCombobox })),
);

export const App = () => (
  <FluentProvider theme={webLightTheme}>
    <Suspense fallback={null}>
      <LazyMenu />
    </Suspense>
    <Suspense fallback={null}>
      <LazyPopover />
    </Suspense>
    <Suspense fallback={null}>
      <LazyDialog />
    </Suspense>
    <Suspense fallback={null}>
      <LazyTab />
    </Suspense>
    <Suspense fallback={null}>
      <LazyCombobox />
    </Suspense>
  </FluentProvider>
);
