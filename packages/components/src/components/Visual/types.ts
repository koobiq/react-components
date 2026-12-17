import type { ReactNode, Ref } from 'react';

import type { DataAttributeProps } from '@koobiq/react-core';
import type { KbqVisualName } from '@koobiq/visuals/types';

export type VisualProps = {
  /**
   * Visual Name from `@koobiq/visuals/types`, such as `empty_192`.
   */
  name: KbqVisualName;
  /** Text alternative of the picture. */
  alt: string;
  /**
   * Color scheme of the file. Without it, the picture follows the `kbq-light`
   * / `kbq-dark` class on `body`.
   */
  colorScheme?: 'light' | 'dark';
  /**
   * Native `sizes` hint for which `srcset` file to download. Defaults to the
   * catalog size in pixels. Set a CSS length when the picture is shown
   * smaller, for example `80px`.
   */
  sizes?: string;
  /**
   * URL prefix of the served visual files. Without it, `VisualProvider` is
   * used. There is no default path. An empty or whitespace value falls back
   * to the provider. `basePath` is a trusted URL prefix.
   */
  basePath?: string;
  /**
   * Content shown when the Visual file is missing or fails to load.
   * There is no library picture for that state.
   */
  fallback?: ReactNode;
  /** Additional CSS classes. */
  className?: string;
  /** Ref of the image element. */
  ref?: Ref<HTMLImageElement>;
} & DataAttributeProps;
