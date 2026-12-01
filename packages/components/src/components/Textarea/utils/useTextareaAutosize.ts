import { type RefObject, useEffect } from 'react';

export function useTextareaAutosize(
  ref: RefObject<HTMLTextAreaElement | null>,
  value: string | readonly string[] | number | undefined,
  isActive?: boolean,
  rows?: number
) {
  useEffect(() => {
    if (!isActive) return;

    const textareaEl = ref.current;
    if (!textareaEl) return;

    const borderHeight = textareaEl.offsetHeight - textareaEl.clientHeight;
    textareaEl.style.blockSize = '0px';
    const contentHeight = textareaEl.scrollHeight + borderHeight;

    let rowsHeight = 0;

    if (rows !== undefined) {
      textareaEl.style.blockSize = 'auto';
      rowsHeight = textareaEl.offsetHeight;
    }

    textareaEl.style.blockSize = `${Math.max(contentHeight, rowsHeight)}px`;
  }, [isActive, ref, rows, value]);
}
