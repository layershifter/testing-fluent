import {
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Button,
} from '@fluentui/react-components';

export const LazyPopover = () => (
  <Popover>
    <PopoverTrigger disableButtonEnhancement>
      <Button>Open popover</Button>
    </PopoverTrigger>
    <PopoverSurface>
      <div>Popover content</div>
    </PopoverSurface>
  </Popover>
);
