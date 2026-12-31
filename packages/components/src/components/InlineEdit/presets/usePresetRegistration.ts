'use client';

import { useLayoutEffect } from 'react';

import {
  type InlineEditPresetRegistration,
  useInlineEditPresetContext,
} from '../InlineEditPresetContext';

export function usePresetRegistration<T>(
  registration: InlineEditPresetRegistration<T>
) {
  const { registerPreset } = useInlineEditPresetContext();

  useLayoutEffect(() => {
    return registerPreset(registration);
  }, [registerPreset, registration]);
}
