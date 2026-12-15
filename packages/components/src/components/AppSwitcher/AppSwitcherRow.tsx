'use client';

import type { MouseEventHandler, ReactNode } from 'react';

import { clsx, useFocusRing, useLocale } from '@koobiq/react-core';
import { IconChevronDownS16, IconChevronRightS16 } from '@koobiq/react-icons';

import { Badge } from '../Badge';

import { AppSwitcherIcon } from './AppSwitcherIcon';
import s from './AppSwitcherRow.module.css';
import { safeAppSwitcherUrl } from './icons';
import { splitAppSwitcherMatch } from './model';
import type { AppSwitcherApp, AppSwitcherSite } from './types';

type AppSwitcherRowBaseProps = {
  /** Stable key identifying the row within its menu. */
  rowKey: string;
  /** Handler for link activation, inline expansion or flyout opening. */
  onActivate?: MouseEventHandler<HTMLElement>;
};

export type AppSwitcherRowProps = AppSwitcherRowBaseProps &
  (
    | {
        kind: 'app';
        app: AppSwitcherApp;
        site?: never;
        selected?: boolean;
        expanded?: never;
        query?: string;
      }
    | {
        kind: 'inline-group' | 'flyout-group';
        app: AppSwitcherApp;
        site?: never;
        selected?: never;
        expanded?: boolean;
        query?: never;
      }
    | {
        kind: 'site';
        app?: never;
        site: AppSwitcherSite;
        selected?: never;
        expanded?: boolean;
        query?: never;
      }
  );

const renderName = (name: string, query?: string): ReactNode => {
  if (!query) return name;

  const parts = splitAppSwitcherMatch(name, query);

  if (parts.length === 1 && !parts[0]?.isMatch) return name;

  return parts.map((part, index) =>
    part.isMatch ? <mark key={index}>{part.text}</mark> : part.text
  );
};

/** Single menu row: an application link, an inline group toggle, or a flyout trigger. */
export const AppSwitcherRow = (props: AppSwitcherRowProps) => {
  const { kind, rowKey, onActivate } = props;
  const { direction } = useLocale();
  const { focusProps, isFocusVisible } = useFocusRing();

  const commonProps = {
    ...focusProps,
    'data-app-switcher-row': rowKey,
    'data-kind': kind,
    'data-focus-visible': isFocusVisible || undefined,
    role: 'menuitem',
    tabIndex: 0,
    className: clsx(s.base, s[kind]),
    onClick: onActivate,
  };

  if (props.kind === 'app') {
    const { app, selected = false, query } = props;

    return (
      <a
        {...commonProps}
        href={safeAppSwitcherUrl(app.link, 'link')}
        rel="noopener noreferrer"
        aria-label={
          query
            ? `${app.name}${app.caption ? ` ${app.caption}` : ''}`
            : undefined
        }
        data-selected={selected || undefined}
        aria-current={selected ? 'true' : undefined}
      >
        <AppSwitcherIcon icon={app.icon} iconSrc={app.iconSrc} />
        <span data-slot="content" className={s.content}>
          <span data-slot="name" className={s.name}>
            {renderName(app.name, query)}
          </span>
          {app.caption ? (
            <span data-slot="caption" className={s.caption}>
              {app.caption}
            </span>
          ) : null}
        </span>
      </a>
    );
  }

  if (props.kind === 'site') {
    const { site, expanded = false } = props;

    return (
      <button
        {...commonProps}
        type="button"
        aria-haspopup="menu"
        aria-expanded={expanded}
      >
        <span data-slot="name" className={s.name}>
          {site.name}
        </span>
        {site.status ? (
          <Badge size="compact" data-slot="status" className={s.status}>
            {site.status}
          </Badge>
        ) : null}
        <IconChevronRightS16
          data-slot="chevron"
          data-direction={direction}
          aria-hidden="true"
          className={s.chevron}
        />
      </button>
    );
  }

  const { app, expanded = false } = props;
  const isInlineGroup = props.kind === 'inline-group';

  return (
    <button
      {...commonProps}
      type="button"
      aria-haspopup={isInlineGroup ? undefined : 'menu'}
      aria-expanded={expanded}
    >
      <AppSwitcherIcon icon={app.icon} iconSrc={app.iconSrc} />
      <span data-slot="content" className={s.content}>
        <span data-slot="name" className={s.name}>
          {app.name}
        </span>
        {app.caption ? (
          <span data-slot="caption" className={s.caption}>
            {app.caption}
          </span>
        ) : null}
      </span>
      {isInlineGroup ? (
        <IconChevronDownS16
          data-slot="chevron"
          aria-hidden="true"
          className={s.chevron}
        />
      ) : (
        <IconChevronRightS16
          data-slot="chevron"
          data-direction={direction}
          aria-hidden="true"
          className={s.chevron}
        />
      )}
    </button>
  );
};
