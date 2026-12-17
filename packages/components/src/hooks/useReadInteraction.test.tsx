import { useState } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useReadInteraction } from './useReadInteraction';

function TestHost({ onRead }: { onRead?: () => void }) {
  const readProps = useReadInteraction(onRead);

  return (
    <div data-testid="host" {...readProps}>
      <button data-testid="first">First</button>
      <button data-testid="second">Second</button>
    </div>
  );
}

class PointerEventMock extends MouseEvent {
  pointerType: string;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerType = init.pointerType ?? 'mouse';
  }
}

describe('useReadInteraction', () => {
  beforeEach(() => {
    vi.stubGlobal('PointerEvent', PointerEventMock);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('marks as read on click', () => {
    const onRead = vi.fn();

    render(<TestHost onRead={onRead} />);
    fireEvent.click(screen.getByTestId('host'));

    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('requires a pointer dwell strictly longer than 500 ms', () => {
    const onRead = vi.fn();

    render(<TestHost onRead={onRead} />);
    const host = screen.getByTestId('host');

    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(500);
    });

    fireEvent.pointerLeave(host, { pointerType: 'mouse' });
    expect(onRead).not.toHaveBeenCalled();

    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(501);
    });

    fireEvent.pointerLeave(host, { pointerType: 'mouse' });
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('does not combine pointer and focus durations across a handoff', () => {
    const onRead = vi.fn();

    render(<TestHost onRead={onRead} />);
    const host = screen.getByTestId('host');
    const first = screen.getByTestId('first');

    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(400);
    });

    fireEvent.focus(first);
    fireEvent.pointerLeave(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(200);
    });

    fireEvent.blur(first, { relatedTarget: document.body });
    expect(onRead).not.toHaveBeenCalled();

    // The other channel leaving last measures from its own start.
    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    fireEvent.focus(first);

    act(() => {
      vi.advanceTimersByTime(100);
    });

    fireEvent.pointerLeave(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(501);
    });

    fireEvent.blur(first, { relatedTarget: document.body });
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('keeps the focus dwell running when focus moves between descendants', () => {
    const onRead = vi.fn();

    render(<TestHost onRead={onRead} />);
    const first = screen.getByTestId('first');
    const second = screen.getByTestId('second');

    fireEvent.focus(first);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    fireEvent.blur(first, { relatedTarget: second });
    fireEvent.focus(second);

    act(() => {
      vi.advanceTimersByTime(100);
    });

    fireEvent.blur(second, { relatedTarget: document.body });
    expect(onRead).not.toHaveBeenCalled();

    fireEvent.focus(first);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    fireEvent.blur(first, { relatedTarget: second });
    fireEvent.focus(second);

    act(() => {
      vi.advanceTimersByTime(501);
    });

    fireEvent.blur(second, { relatedTarget: document.body });
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('ignores touch hover', () => {
    const onRead = vi.fn();

    render(<TestHost onRead={onRead} />);
    const host = screen.getByTestId('host');

    fireEvent.pointerEnter(host, { pointerType: 'touch' });

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    fireEvent.pointerLeave(host, { pointerType: 'touch' });
    expect(onRead).not.toHaveBeenCalled();
  });

  it('resets keyboard state when the read observer is disabled and re-enabled', () => {
    const onRead = vi.fn();
    const view = render(<TestHost onRead={onRead} />);
    const first = screen.getByTestId('first');

    fireEvent.click(first, { detail: 0 });
    expect(onRead).toHaveBeenCalledTimes(1);
    onRead.mockClear();

    view.rerender(<TestHost />);
    view.rerender(<TestHost onRead={onRead} />);

    fireEvent.keyUp(first, { key: 'Enter' });

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('defers a keyboard read until after an unread-only action runs', () => {
    const events: string[] = [];

    function ConditionalHost() {
      const [read, setRead] = useState(false);

      const readProps = useReadInteraction(
        read
          ? undefined
          : () => {
              setRead(true);
              events.push('read');
            }
      );

      return (
        <div data-testid="host" {...readProps}>
          {!read && (
            <button
              data-testid="action"
              type="button"
              onClick={() => events.push('action')}
            >
              Review
            </button>
          )}
        </div>
      );
    }

    render(<ConditionalHost />);

    const action = screen.getByTestId('action');

    fireEvent.keyDown(action, { key: ' ' });
    expect(events).toEqual([]);
    expect(action).toBeInTheDocument();

    fireEvent.keyUp(action, { key: ' ' });
    fireEvent.click(action, { detail: 0 });
    expect(events).toEqual(['action']);

    act(() => {
      vi.runAllTimers();
    });

    expect(events).toEqual(['action', 'read']);
    expect(screen.queryByTestId('action')).not.toBeInTheDocument();
  });

  it('marks as read after keyup when the activation produces no click', () => {
    const onRead = vi.fn();

    render(<TestHost onRead={onRead} />);
    const first = screen.getByTestId('first');

    fireEvent.keyDown(first, { key: ' ' });
    fireEvent.keyUp(first, { key: ' ' });
    expect(onRead).not.toHaveBeenCalled();

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('does not read again on keyup after an Enter click consumed the activation', () => {
    const onRead = vi.fn();

    render(<TestHost onRead={onRead} />);
    const first = screen.getByTestId('first');

    fireEvent.keyDown(first, { key: 'Enter' });
    fireEvent.click(first, { detail: 0 });

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).toHaveBeenCalledTimes(1);

    fireEvent.keyUp(first, { key: 'Enter' });

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('runs a deferred keyboard read after the host unmounts so callers can validate lifetime', () => {
    const onRead = vi.fn();
    const view = render(<TestHost onRead={onRead} />);
    const first = screen.getByTestId('first');

    fireEvent.keyDown(first, { key: ' ' });
    view.unmount();

    fireEvent.keyUp(document.body, { key: ' ' });

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('skips a deferred keyboard read when isReadValid is false at keyup', () => {
    const onRead = vi.fn();
    let valid = true;

    function ValidHost() {
      const readProps = useReadInteraction(onRead, {
        isReadValid: () => valid,
      });

      return (
        <div data-testid="host" {...readProps}>
          <button data-testid="first">First</button>
        </div>
      );
    }

    render(<ValidHost />);
    const first = screen.getByTestId('first');

    fireEvent.keyDown(first, { key: ' ' });
    valid = false;
    fireEvent.keyUp(first, { key: ' ' });

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).not.toHaveBeenCalled();

    valid = true;
    fireEvent.keyDown(first, { key: ' ' });
    fireEvent.keyUp(first, { key: ' ' });

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('resets dwell timestamps when the read callback changes', () => {
    const firstRead = vi.fn();
    const secondRead = vi.fn();
    const view = render(<TestHost onRead={firstRead} />);
    const host = screen.getByTestId('host');

    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(600);
    });

    view.rerender(<TestHost onRead={secondRead} />);

    fireEvent.pointerLeave(host, { pointerType: 'mouse' });
    expect(firstRead).not.toHaveBeenCalled();
    expect(secondRead).not.toHaveBeenCalled();
  });

  it('resets dwell timestamps when the read observer is disabled and re-enabled', () => {
    const onRead = vi.fn();
    const view = render(<TestHost onRead={onRead} />);
    const host = screen.getByTestId('host');

    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(600);
    });

    view.rerender(<TestHost />);
    view.rerender(<TestHost onRead={onRead} />);

    fireEvent.pointerLeave(host, { pointerType: 'mouse' });
    expect(onRead).not.toHaveBeenCalled();

    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(501);
    });

    fireEvent.pointerLeave(host, { pointerType: 'mouse' });
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('is a safe no-op without an onRead callback', () => {
    render(<TestHost />);
    const host = screen.getByTestId('host');

    fireEvent.click(host);
    fireEvent.pointerEnter(host, { pointerType: 'mouse' });

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    fireEvent.pointerLeave(host, { pointerType: 'mouse' });
    expect(host).toBeInTheDocument();
  });
});
