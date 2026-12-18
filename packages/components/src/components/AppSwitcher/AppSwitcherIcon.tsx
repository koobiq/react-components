'use client';

import type { ReactElement } from 'react';

import { useId } from '@koobiq/react-core';

import { safeAppSwitcherUrl, sanitizeAppSwitcherSvg } from './icons';
import type { AppSwitcherApp } from './types';

/** Decorative 24×24 app icon: sanitized inline SVG, fallback image, or nothing. */
export const AppSwitcherIcon = ({
  icon,
  iconSrc,
}: Pick<AppSwitcherApp, 'icon' | 'iconSrc'>): ReactElement | null => {
  const rawId = useId();
  const idPrefix = `app-switcher-${rawId.replace(/[^A-Za-z0-9_-]/g, '')}-`;
  const doc = typeof document === 'undefined' ? undefined : document;
  const sanitized = sanitizeAppSwitcherSvg(icon, doc, idPrefix);

  if (sanitized) {
    return (
      <span
        data-slot="icon"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: sanitized }}
      />
    );
  }

  const src = safeAppSwitcherUrl(iconSrc, 'image');

  if (!src) return null;

  return (
    <span data-slot="icon" aria-hidden="true">
      <img alt="" width={24} height={24} src={src} />
    </span>
  );
};
