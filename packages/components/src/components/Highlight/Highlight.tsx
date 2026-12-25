'use client';

import { useMemo } from 'react';
import type { ComponentPropsWithRef, ElementType } from 'react';

import { clsx, polymorphicForwardRef, useCollator } from '@koobiq/react-core';

import s from './Highlight.module.css';
import { useHighlightQuery } from './HighlightQueryContext';
import type { HighlightBaseProps } from './types';
import { splitByQuery } from './utils';

/** Highlight marks every occurrence of a search query inside a text. */
export const Highlight = polymorphicForwardRef<'span', HighlightBaseProps>(
  (props, ref) => {
    const {
      as: Tag = 'span',
      variant = 'background',
      text,
      query: queryProp,
      className,
      ...other
    } = props;

    const contextQuery = useHighlightQuery();
    const query = 'query' in props ? queryProp : contextQuery;

    const collator = useCollator({ usage: 'search', sensitivity: 'base' });

    const parts = useMemo(
      () => splitByQuery(text, query, collator),
      [text, query, collator]
    );

    return (
      <Tag
        data-variant={variant}
        className={clsx(s.base, s[variant], className)}
        {...other}
        ref={ref}
      >
        {parts.map((part, index) =>
          part.isMatch ? (
            // Explicit `display: inline` preserves seamless accessible names in
            // environments without a UA `mark { display: inline }` rule (e.g. jsdom),
            // where AccName otherwise inserts spaces around `<mark>`.
            <mark key={index} className={s.mark} style={{ display: 'inline' }}>
              {part.text}
            </mark>
          ) : (
            part.text
          )
        )}
      </Tag>
    );
  }
);

Highlight.displayName = 'Highlight';

export type HighlightProps<As extends ElementType = 'span'> =
  ComponentPropsWithRef<typeof Highlight<As>>;
