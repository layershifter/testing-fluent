import { lazy, Suspense } from 'react';
import { FluentProvider, webLightTheme, Button, Input } from '@fluentui/react-components';

const LazyButton = lazy(() =>
  import(/* webpackChunkName: "LazyButton" */ './LazyButton').then((m) => ({ default: m.LazyButton })),
);

export const App = () => (
  <FluentProvider theme={webLightTheme}>
    <Button>Click me</Button>
    <Input placeholder="Type..." />
    <Suspense fallback={null}>
      <LazyButton />
    </Suspense>
  </FluentProvider>
);
