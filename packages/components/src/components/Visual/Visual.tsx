'use client';

import { forwardRef, useState, type ForwardedRef } from 'react';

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
  basePath: string,
  sizesHint: string | undefined
): { src: string; srcset: string; size: number; sizes: string } => {
  const size = kbqVisualSizeByName[name];
  const prefix = `${basePath.replace(/\/+$/, '')}/${colorScheme}/${name}`;
  const src = `${prefix}.webp`;
  const sizes = sizesHint?.trim() || `${size}px`;

  return {
    src,
    srcset: `${src} ${size}w, ${prefix}@2x.webp ${size * 2}w`,
    size,
    sizes,
  };
};

const VisualRender = (
  {
    name,
    alt,
    colorScheme,
    basePath,
    sizes,
    className,
    fallback,
    ...other
  }: VisualProps,
  ref: ForwardedRef<HTMLImageElement>
) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const scheme = useColorScheme(colorScheme);
  const configuredBasePath = useVisualBasePath();

  const resolvedBasePath =
    basePath?.trim() || configuredBasePath?.trim() || undefined;

  if (!resolvedBasePath) {
    once.warn('Visual: provide VisualProvider or set basePath.');

    return fallback ?? null;
  }

  if (!isCatalogName(name)) {
    once.warn(`Visual: "${name}" is not in the catalog.`);

    return fallback ?? null;
  }

  const picture = visualFile(name, scheme, resolvedBasePath, sizes);

  if (failedSrc === picture.src) {
    return fallback ?? null;
  }

  return (
    <img
      decoding="async"
      loading="lazy"
      {...other}
      ref={ref}
      alt={alt}
      className={clsx(s.base, className)}
      height={picture.size}
      sizes={picture.sizes}
      src={picture.src}
      srcSet={picture.srcset}
      width={picture.size}
      onError={() => setFailedSrc(picture.src)}
    />
  );
};

/**
 * A library picture from `@koobiq/visuals` for the current color scheme.
 *
 * `name` is a Visual Name from `@koobiq/visuals/types`, such as `empty_192`.
 * A name the catalog does not list, a missing base path, or a file that fails
 * to load shows `fallback` when the consumer provides one.
 *
 * There is no default base path. Set `VisualProvider` or the `basePath` prop.
 * `basePath` is a trusted URL prefix of the served `light/` and `dark/` `.webp`
 * files, including the retina `@2x` pair.
 */
export const Visual = forwardRef(VisualRender);

Visual.displayName = 'Visual';
