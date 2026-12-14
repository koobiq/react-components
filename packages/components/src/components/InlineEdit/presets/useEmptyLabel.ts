'use client';

import { useLocalizedStringFormatter } from '@koobiq/react-core';

import intlMessages from '../intl.json';

export function useEmptyLabel() {
  const formatter = useLocalizedStringFormatter(intlMessages);

  return formatter.format('empty');
}
