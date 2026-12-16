'use client';

import { forwardRef, type ForwardedRef } from 'react';

import { once } from '@koobiq/logger';
import { clsx } from '@koobiq/react-core';
import { kbqVisualSizeByName, type KbqVisualName } from '@koobiq/visuals/types';

import type { VisualProps } from './types';
import { useColorScheme } from './useColorScheme';
import s from './Visual.module.css';
import { useVisualBasePath } from './VisualProvider';

const isCatalogName = (name: string): name is KbqVisualName =>
  Object.hasOwn(kbqVisualSizeByName, name);

const visualFile = (
  name: KbqVisualName,
  colorScheme: 'light' | 'dark',
  basePath: string
): { src: string; srcset: string; size: number } => {
  const prefix = `${basePath.replace(/\/+$/, '')}/${colorScheme}/${name}`;
  const src = `${prefix}.webp`;

  return {
    src,
    srcset: `${src} 1x, ${prefix}@2x.webp 2x`,
    size: kbqVisualSizeByName[name],
  };
};

const VisualRender = (
  { name, alt, colorScheme, basePath, className, ...other }: VisualProps,
  ref: ForwardedRef<HTMLImageElement>
) => {
  const scheme = useColorScheme(colorScheme);
  const configuredBasePath = useVisualBasePath();

  const resolvedBasePath =
    basePath?.trim() || configuredBasePath?.trim() || undefined;

  if (!resolvedBasePath) {
    once.warn('Visual: provide VisualProvider or set basePath.');

    return null;
  }

  if (!isCatalogName(name)) {
    once.warn(`Visual: "${name}" is not in the catalog.`);

    return null;
  }

  const picture = visualFile(name, scheme, resolvedBasePath);

  return (
    <img
      decoding="async"
      loading="lazy"
      {...other}
      ref={ref}
      alt={alt}
      className={clsx(s.base, className)}
      height={picture.size}
      src={picture.src}
      srcSet={picture.srcset}
      width={picture.size}
    />
  );
};

/**
 * A library picture from `@koobiq/visuals` for the current color scheme.
 *
 * `name` is a Visual Name from `@koobiq/visuals/types`, such as `empty_192`.
 * A name the catalog does not list renders nothing.
 *
 * There is no default base path. Set `VisualProvider` or the `basePath` prop.
 * `basePath` is a trusted URL prefix of the served `light/` and `dark/` `.webp`
 * files, including the retina `@2x` pair.
 */
export const Visual = forwardRef(VisualRender);

Visual.displayName = 'Visual';
