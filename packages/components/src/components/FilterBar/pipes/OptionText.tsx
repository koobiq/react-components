'use client';

import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { ListItemText } from '../../List/components/ListItemText';
import { ListItemContext } from '../../List/components/ListItemText/ListItemContext';
import { Tooltip } from '../../Tooltip';

export type OptionTextProps = {
  caption?: ReactNode;
  children: ReactNode;
  multiline?: boolean;
  tooltipText: string;
};

const isOverflowing = (node: HTMLElement | null): boolean =>
  Boolean(node && node.scrollWidth > node.clientWidth);

/** Option label and caption; the overflow hint shows the label alone when either line clips. */
export const OptionText = ({
  caption,
  children,
  multiline = false,
  tooltipText,
}: OptionTextProps) => {
  const item = useContext(ListItemContext);
  const nameRef = useRef<HTMLElement | null>(null);
  const captionRef = useRef<HTMLElement | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isClipped, setIsClipped] = useState(false);

  useEffect(() => {
    const element = item.ref?.current;

    if (!element) return;

    const handleFocusIn = () => setIsFocused(true);
    const handleFocusOut = () => setIsFocused(false);

    element.addEventListener('focusin', handleFocusIn);
    element.addEventListener('focusout', handleFocusOut);

    return () => {
      element.removeEventListener('focusin', handleFocusIn);
      element.removeEventListener('focusout', handleFocusOut);
    };
  }, [item.ref]);

  useLayoutEffect(() => {
    setIsClipped(
      !multiline &&
        (isOverflowing(nameRef.current) || isOverflowing(captionRef.current))
    );
  });

  return (
    <ListItemText
      slotProps={{
        text: {
          ellipsis: !multiline,
          ref: (node) => {
            nameRef.current = node as HTMLElement | null;
          },
        },
        caption: {
          ellipsis: !multiline,
          ref: (node) => {
            captionRef.current = node as HTMLElement | null;
          },
        },
      }}
      caption={caption}
    >
      {children}
      {(item.isHovered || isFocused) && isClipped && (
        <Tooltip
          isOpen
          anchorRef={item.ref}
          placement="end"
          style={{ pointerEvents: 'none' }}
        >
          {tooltipText}
        </Tooltip>
      )}
    </ListItemText>
  );
};
