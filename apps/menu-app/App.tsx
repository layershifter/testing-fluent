import { lazy, Suspense } from 'react';
import { FluentProvider, webLightTheme, Button, Input } from '@fluentui/react-components';

const LazyMenu = lazy(() =>
  import(/* webpackChunkName: "LazyMenu" */ './LazyMenu').then((m) => ({ default: m.LazyMenu })),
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
