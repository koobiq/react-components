import type { Ref } from 'react';

import type { DataAttributeProps } from '@koobiq/react-core';
import type { VisualName, VisualSizeOf } from '@koobiq/visuals/types';

export type VisualProps<Name extends VisualName = VisualName> = {
  /**
   * Visual name from `@koobiq/visuals/types`.
   */
  name: Name;
  /**
   * Visual size from `@koobiq/visuals/types`. The file exists only when
   * `visualCatalog` lists this size for `name`.
   * @default 192
   */
  size?: VisualSizeOf<Name>;
  /** Text alternative of the picture. */
  alt: string;
  /**
   * Color scheme of the file. Without it, the picture follows the `kbq-light`
   * / `kbq-dark` class on `body`.
   */
  colorScheme?: 'light' | 'dark';
  /**
   * URL prefix of the served visual files. Without it, `VisualProvider` is
   * used, which defaults to `assets/images`.
   */
  basePath?: string;
  /** Additional CSS classes. */
  className?: string;
  /** Ref of the image element. */
  ref?: Ref<HTMLImageElement>;
} & DataAttributeProps;
