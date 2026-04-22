import { lazy, Suspense } from 'react';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';

const LazyModalizer = lazy(() =>
  import(/* webpackChunkName: "LazyModalizer" */ './LazyModalizer').then((m) => ({ default: m.LazyModalizer })),
);
const LazyMover = lazy(() =>
  import(/* webpackChunkName: "LazyMover" */ './LazyMover').then((m) => ({ default: m.LazyMover })),
);

export const App = () => (
  <FluentProvider theme={webLightTheme}>
    <Suspense fallback={null}>
      <LazyModalizer />
    </Suspense>
    <Suspense fallback={null}>
      <LazyMover />
    </Suspense>
  </FluentProvider>
);
