'use client';

import type { ReactElement } from 'react';

import { safeAppSwitcherUrl, sanitizeAppSwitcherSvg } from './icons';
import type { AppSwitcherApp } from './types';

/** Decorative 24×24 app icon: sanitized inline SVG, fallback image, or nothing. */
export const AppSwitcherIcon = ({
  icon,
  iconSrc,
}: Pick<AppSwitcherApp, 'icon' | 'iconSrc'>): ReactElement | null => {
  const doc = typeof document === 'undefined' ? undefined : document;
  const sanitized = sanitizeAppSwitcherSvg(icon, doc);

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
