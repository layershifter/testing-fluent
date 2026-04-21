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
