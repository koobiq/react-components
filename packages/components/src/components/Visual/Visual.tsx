'use client';

import { forwardRef, type ForwardedRef, type ReactElement } from 'react';

import { once } from '@koobiq/logger';
import { clsx } from '@koobiq/react-core';
import { isVisualPair } from '@koobiq/visuals/types';
import type { VisualName, VisualSize } from '@koobiq/visuals/types';

import type { VisualProps } from './types';
import { useColorScheme } from './useColorScheme';
import s from './Visual.module.css';
import { useVisualBasePath } from './VisualProvider';

const DEFAULT_SIZE = 192;

const visualFile = (
  name: VisualName,
  size: VisualSize,
  colorScheme: 'light' | 'dark',
  basePath: string
): { src: string; srcset: string } => {
  const prefix = `${basePath.replace(/\/+$/, '')}/${colorScheme}/${name}_${size}`;
  const src = `${prefix}.webp`;

  return { src, srcset: `${src} 1x, ${prefix}@2x.webp 2x` };
};

type VisualComponent = <Name extends VisualName>(
  props: VisualProps<Name>
) => ReactElement | null;

const VisualRender = <Name extends VisualName>(
  {
    name,
    size,
    alt,
    colorScheme,
    basePath,
    className,
    ...other
  }: VisualProps<Name>,
  ref: ForwardedRef<HTMLImageElement>
) => {
  const scheme = useColorScheme(colorScheme);
  const configuredBasePath = useVisualBasePath();
  const resolvedSize = (size ?? DEFAULT_SIZE) as number;

  if (!isVisualPair(name, resolvedSize)) {
    once.warn(`Visual: "${name}" has no file at size ${resolvedSize}.`);

    return null;
  }

  const picture = visualFile(
    name,
    resolvedSize as VisualSize,
    scheme,
    basePath ?? configuredBasePath
  );

  return (
    <img
      {...other}
      ref={ref}
      alt={alt}
      className={clsx(s.base, className)}
      height={resolvedSize}
      src={picture.src}
      srcSet={picture.srcset}
      width={resolvedSize}
    />
  );
};

/**
 * A library picture from `@koobiq/visuals` for the current color scheme.
 *
 * `name` and `size` select a file from `@koobiq/visuals/types`. A pair the
 * catalog does not list renders nothing.
 */
export const Visual = forwardRef(VisualRender) as VisualComponent & {
  displayName?: string;
};

Visual.displayName = 'Visual';
