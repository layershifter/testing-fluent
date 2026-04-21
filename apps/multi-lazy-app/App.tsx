import { lazy, Suspense } from 'react';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';

const LazyAppA = lazy(() =>
  import(/* webpackChunkName: "LazyAppA" */ './LazyAppA').then((m) => ({ default: m.LazyAppA })),
);
const LazyAppB = lazy(() =>
  import(/* webpackChunkName: "LazyAppB" */ './LazyAppB').then((m) => ({ default: m.LazyAppB })),
);
const LazyAppC = lazy(() =>
  import(/* webpackChunkName: "LazyAppC" */ './LazyAppC').then((m) => ({ default: m.LazyAppC })),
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
