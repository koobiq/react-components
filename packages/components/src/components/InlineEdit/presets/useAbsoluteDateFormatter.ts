'use client';

import { useMemo } from 'react';

import { DateFormatter } from '@koobiq/date-formatter';
import { InternationalizedDateAdapter } from '@koobiq/internationalized-date-adapter';
import { useLocale } from '@koobiq/react-core';

export function useAbsoluteDateFormatter() {
  const { locale } = useLocale();

  return useMemo(() => {
    const adapter = new InternationalizedDateAdapter(locale);

    return {
      adapter,
      formatter: new DateFormatter(adapter, locale),
    };
  }, [locale]);
}
