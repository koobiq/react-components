import { StrictMode, createRef, useState } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes } from './pipeRegistry';
import type { FilterBarFilter, FilterBarPipe, FilterBarRef } from './types';

const DEBOUNCE = 200;

const createFilter = (
  pipes: FilterBarPipe[],
  overrides: Partial<FilterBarFilter> = {}
): FilterBarFilter => ({
  name: 'My filter',
  pipes,
  saved: false,
  changed: false,
  readonly: false,
  disabled: false,
  ...overrides,
});

const createPipe = (overrides: Partial<FilterBarPipe> = {}): FilterBarPipe =>
  ({
    id: 'search',
    type: 'input',
    name: 'Search',
    value: null,
    cleanable: false,
    removable: false,
    disabled: false,
    ...overrides,
  }) as FilterBarPipe;

const renderBar = (ui: React.ReactElement, strict = false) => {
  const tree = <Provider locale="en-US">{ui}</Provider>;

  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
};

const rerenderBar = (
  rerender: ReturnType<typeof render>['rerender'],
  ui: React.ReactElement,
  strict = false
) => {
  const tree = <Provider locale="en-US">{ui}</Provider>;

  rerender(strict ? <StrictMode>{tree}</StrictMode> : tree);
};

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const setupFakeTimerUser = () =>
  userEvent.setup({
    advanceTimers: vi.advanceTimersByTime,
    delay: null,
  });

type GlobalWithJest = typeof globalThis & {
  jest?: { advanceTimersByTime: typeof vi.advanceTimersByTime };
};

describe('Text and input pipes', () => {
  let originalJest: GlobalWithJest['jest'];

  beforeEach(() => {
    window.localStorage.clear();

    // Testing Library's asyncWrapper drains its zero-timeout only when the Jest
    // fake-timer global is present; point it at Vitest's timer controller.
    const globalWithJest = globalThis as GlobalWithJest;

    originalJest = globalWithJest.jest;

    globalWithJest.jest = {
      ...originalJest,
      advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
    };
  });

  afterEach(() => {
    (globalThis as GlobalWithJest).jest = originalJest;
    vi.useRealTimers();
  });

  it('registers the built-in text and input renderers', () => {
    expect(defaultFilterBarPipes.get('text')).toBeDefined();
    expect(defaultFilterBarPipes.get('input')).toBeDefined();
  });

  it('renders a bare input without a popover trigger or remove button', () => {
    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ value: 'abc', removable: true }),
        ])}
      />
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    expect(input).toHaveValue('abc');
    expect(input).toHaveAttribute('placeholder', 'Search');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('marks the text pipe trigger as a dialog popup', () => {
    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ type: 'text', name: 'Note' }),
        ])}
      />
    );

    expect(screen.getByRole('button', { name: 'Note' })).toHaveAttribute(
      'aria-haspopup',
      'dialog'
    );
  });

  it('commits only when the debounce elapses, ignoring Enter and blur at 199ms', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe();
    const onChangePipe = vi.fn();

    renderBar(
      <>
        <FilterBar
          defaultFilter={createFilter([pipe])}
          onChangePipe={onChangePipe}
        />
        <Button>Outside</Button>
      </>
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.click(input);
    await user.keyboard(' abc ');
    advance(150);

    await user.keyboard('{Enter}');
    advance(49);
    expect(onChangePipe).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Outside' }));
    advance(1);

    expect(pipe.value).toBe('abc');
    expect(onChangePipe).toHaveBeenCalledTimes(1);
  });

  it('restarts the debounce on every keystroke', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe();
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
      />
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.click(input);
    await user.keyboard('ab');
    advance(150);
    await user.keyboard('c');
    advance(150);

    expect(onChangePipe).not.toHaveBeenCalled();

    advance(50);

    expect(pipe.value).toBe('abc');
    expect(onChangePipe).toHaveBeenCalledTimes(1);
  });

  it('clearing pending input cannot resurrect typed text', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe({ value: 'old', cleanable: true });
    const events: string[] = [];

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onClearPipe={() => events.push('clear')}
        onChangePipe={() => events.push('change')}
      />
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.click(input);
    await user.keyboard('new');
    advance(100);

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    advance(DEBOUNCE + 50);

    expect(events).toEqual(['clear', 'change']);
    expect(pipe.value).toBeNull();
    expect(input).toHaveValue('');
  });

  it('replacement at 199ms cannot receive a stale edit', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const first = createPipe({ value: 'first' });
    const onChangePipe = vi.fn();

    const { rerender } = renderBar(
      <FilterBar filter={createFilter([first])} onChangePipe={onChangePipe} />
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.clear(input);
    await user.type(input, 'stale');
    advance(199);

    const replacement = createPipe({ value: 'fresh' });

    rerenderBar(
      rerender,
      <FilterBar
        filter={createFilter([replacement])}
        onChangePipe={onChangePipe}
      />
    );

    advance(300);

    expect(onChangePipe).not.toHaveBeenCalled();
    expect(first.value).toBe('first');

    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveValue(
      'fresh'
    );
  });

  it('cancels a pending timer on unmount', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const onChangePipe = vi.fn();

    const { unmount } = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        onChangePipe={onChangePipe}
      />
    );

    await user.click(screen.getByRole('textbox', { name: 'Search' }));
    await user.keyboard('abc');
    unmount();
    advance(300);

    expect(onChangePipe).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancels a pending commit when the filter is disabled and re-enabled mid-debounce', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe();
    const onChangePipe = vi.fn();

    const Controlled = () => {
      const [disabled, setDisabled] = useState(false);

      return (
        <>
          <FilterBar
            filter={createFilter([pipe], { disabled })}
            onChangePipe={onChangePipe}
          />
          <Button onPress={() => setDisabled((value) => !value)}>
            Toggle disabled
          </Button>
        </>
      );
    };

    renderBar(<Controlled />);

    await user.click(screen.getByRole('textbox', { name: 'Search' }));
    await user.keyboard('abc');

    await user.click(screen.getByRole('button', { name: 'Toggle disabled' }));

    // Stop short of the original deadline while disabled.
    advance(DEBOUNCE - 50);

    expect(onChangePipe).not.toHaveBeenCalled();

    // Re-enabling before the original deadline must not flush the stale edit.
    await user.click(screen.getByRole('button', { name: 'Toggle disabled' }));
    advance(100);

    expect(onChangePipe).not.toHaveBeenCalled();

    // A fresh edit after re-enabling still commits normally.
    await user.click(screen.getByRole('textbox', { name: 'Search' }));
    await user.keyboard('d');
    advance(DEBOUNCE);

    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(pipe.value).toBe('abcd');
  });

  it('normalizes blank text to null and skips unchanged values', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe({ value: 'abc' });
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
      />
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.clear(input);
    await user.type(input, '   ');
    advance(DEBOUNCE);

    expect(pipe.value).toBeNull();
    expect(onChangePipe).toHaveBeenCalledTimes(1);

    onChangePipe.mockClear();
    await user.clear(input);
    await user.type(input, 'xyz');
    advance(DEBOUNCE);

    expect(pipe.value).toBe('xyz');
    expect(onChangePipe).toHaveBeenCalledTimes(1);

    onChangePipe.mockClear();
    await user.type(input, ' ');
    advance(DEBOUNCE);

    expect(pipe.value).toBe('xyz');
    expect(onChangePipe).not.toHaveBeenCalled();
  });

  it('keeps a short seed on mount and clears an applied value below minLength', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe({ value: 'abcd', minLength: 3 });
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
      />
    );

    advance(DEBOUNCE * 2);
    expect(pipe.value).toBe('abcd');
    expect(onChangePipe).not.toHaveBeenCalled();

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.clear(input);
    await user.type(input, 'xy');
    advance(DEBOUNCE);

    expect(pipe.value).toBeNull();
    expect(onChangePipe).toHaveBeenCalledTimes(1);
  });

  it('honours a custom debounceTime', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe({ debounceTime: 50 });
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
      />
    );

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'abc');
    advance(49);
    expect(onChangePipe).not.toHaveBeenCalled();

    advance(1);
    expect(pipe.value).toBe('abc');
    expect(onChangePipe).toHaveBeenCalledTimes(1);
  });

  it('disables the field, hides the cleaner and ignores requestOpen when disabled', async () => {
    const user = userEvent.setup();
    const ref = createRef<FilterBarRef>();

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={createFilter([
          createPipe({ value: 'abc', cleanable: true, disabled: true }),
        ])}
      />
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    expect(input).toBeDisabled();

    expect(
      screen.queryByRole('button', { name: 'Clear' })
    ).not.toBeInTheDocument();

    await user.type(input, 'x');
    expect(input).toHaveValue('abc');

    act(() => {
      ref.current?.requestOpen('search');
    });

    expect(input).not.toHaveFocus();
  });

  it('focuses the bare input on openOnAdd and requestOpen without an overlay or close events', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const ref = createRef<FilterBarRef>();
    const onClosePipe = vi.fn();
    const added = createPipe({ id: 'added', name: 'Added', openOnAdd: true });

    const { rerender } = renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={createFilter([added, createPipe({ id: 'other' })])}
        onClosePipe={onClosePipe}
      />,
      true
    );

    expect(added.openOnAdd).toBeUndefined();
    expect(screen.getByRole('textbox', { name: 'Added' })).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const other = screen.getByRole('textbox', { name: 'Search' });

    await user.click(other);
    expect(other).toHaveFocus();

    act(() => {
      ref.current?.requestOpen(0);
    });

    expect(other).toHaveFocus();

    act(() => {
      ref.current?.requestOpen('search');
    });

    expect(other).toHaveFocus();

    rerenderBar(
      rerender,
      <FilterBar
        ref={ref}
        defaultFilter={createFilter([added, createPipe({ id: 'other' })])}
        onClosePipe={onClosePipe}
      />,
      true
    );

    advance(300);

    expect(other).toHaveFocus();
    expect(onClosePipe).not.toHaveBeenCalled();
  });

  it('preserves the raw draft when the same pipe object acknowledges a local edit', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe();

    const Controlled = () => {
      const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
        createFilter([pipe])
      );

      return <FilterBar filter={filter} onFilterChange={setFilter} />;
    };

    renderBar(<Controlled />);

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.click(input);
    await user.keyboard(' abc ');
    advance(DEBOUNCE);

    expect(pipe.value).toBe('abc');
    expect(input).toHaveValue(' abc ');
  });

  it('does not commit mid-composition', async () => {
    vi.useFakeTimers();
    const user = setupFakeTimerUser();
    const pipe = createPipe();
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
      />
    );

    const input = screen.getByRole('textbox', { name: 'Search' });

    await user.click(input);
    fireEvent.compositionStart(input);
    fireEvent.input(input, { target: { value: 'あ' } });
    advance(DEBOUNCE * 2);

    expect(onChangePipe).not.toHaveBeenCalled();

    fireEvent.compositionEnd(input);
    advance(DEBOUNCE);

    expect(pipe.value).toBe('あ');
    expect(onChangePipe).toHaveBeenCalledTimes(1);
  });

  it('applies text with Control+Enter, disables empty Apply and restores keyboard focus', async () => {
    const user = userEvent.setup();
    const pipe = createPipe({ id: 'note', type: 'text', name: 'Note' });
    const onChangePipe = vi.fn();
    const onClosePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
        onClosePipe={onClosePipe}
      />
    );

    const trigger = screen.getByRole('button', { name: /Note/ });

    await user.click(trigger);

    const textarea = screen.getByRole('textbox', { name: 'Note' });
    const apply = screen.getByRole('button', { name: /^Apply/ });

    expect(textarea).toHaveValue('');
    expect(apply).toBeDisabled();
    expect(apply).toHaveTextContent('Ctrl + Enter');

    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(pipe.value).toBeNull();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(textarea, 'abc');
    expect(apply).toBeEnabled();

    await user.keyboard('{Control>}{Enter}{/Control}');

    expect(pipe.value).toBe('abc');
    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(onClosePipe).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });

    expect(screen.getByRole('button', { name: /Note/ })).toHaveTextContent(
      'abc'
    );
  });

  it('applies text with the Apply button and Meta+Enter', async () => {
    const user = userEvent.setup();
    const pipe = createPipe({ id: 'note', type: 'text', name: 'Note' });
    const onChangePipe = vi.fn();
    const onClosePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
        onClosePipe={onClosePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: /Note/ }));
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'clicked');
    await user.click(screen.getByRole('button', { name: /^Apply/ }));

    expect(pipe.value).toBe('clicked');
    expect(onClosePipe).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Note/ }));
    const textarea = screen.getByRole('textbox', { name: 'Note' });

    await user.type(textarea, ' meta');
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    expect(pipe.value).toBe('clicked meta');
    expect(onChangePipe).toHaveBeenCalledTimes(2);
    expect(onClosePipe).toHaveBeenCalledTimes(2);
  });

  it('keeps focus on an outside button that dismissed the overlay', async () => {
    const user = userEvent.setup();
    const onClosePipe = vi.fn();

    renderBar(
      <>
        <FilterBar
          defaultFilter={createFilter([
            createPipe({ id: 'note', type: 'text', name: 'Note' }),
          ])}
          onClosePipe={onClosePipe}
        />
        <Button>Outside</Button>
      </>
    );

    await user.click(screen.getByRole('button', { name: /Note/ }));
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'draft');

    const outside = screen.getByRole('button', { name: 'Outside' });

    await user.click(outside);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Once an outside control takes focus as the overlay dismisses, the
    // popover's deferred focus restoration must not pull it back to the pipe.
    act(() => {
      outside.focus();
    });

    await act(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        })
    );

    expect(onClosePipe).toHaveBeenCalledTimes(1);
    expect(outside).toHaveFocus();
  });

  it('discards a draft when Escape closes the popover', async () => {
    const user = userEvent.setup();

    const pipe = createPipe({
      id: 'note',
      type: 'text',
      name: 'Note',
      value: 'saved',
    });

    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: /Note/ }));
    const textarea = screen.getByRole('textbox', { name: 'Note' });

    await user.clear(textarea);
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(onChangePipe).not.toHaveBeenCalled();
    expect(pipe.value).toBe('saved');
  });

  it('resets the textarea draft when the text pipe is cleared', async () => {
    const user = userEvent.setup();

    const pipe = createPipe({
      id: 'note',
      type: 'text',
      name: 'Note',
      value: 'abc',
      cleanable: true,
    });

    renderBar(<FilterBar defaultFilter={createFilter([pipe])} />);

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(pipe.value).toBeNull();

    await user.click(screen.getByRole('button', { name: /Note/ }));

    const textarea = screen.getByRole('textbox', { name: 'Note' });

    expect(textarea).toHaveValue('');
    expect(textarea).toHaveAttribute('rows', '1');
    expect(screen.getByRole('button', { name: /^Apply/ })).toBeDisabled();
  });

  it('opens once in Strict Mode when added with openOnAdd and closes once', async () => {
    const user = userEvent.setup();

    const pipe = createPipe({
      id: 'note',
      type: 'text',
      name: 'Note',
      openOnAdd: true,
    });

    const onClosePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onClosePipe={onClosePipe}
      />,
      true
    );

    expect(pipe.openOnAdd).toBeUndefined();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onClosePipe).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(onClosePipe).toHaveBeenCalledTimes(1);
  });

  it('does not apply text mid-composition', async () => {
    const user = userEvent.setup();
    const pipe = createPipe({ id: 'note', type: 'text', name: 'Note' });
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onChangePipe={onChangePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: /Note/ }));
    const textarea = screen.getByRole('textbox', { name: 'Note' });

    await user.type(textarea, 'abc');
    fireEvent.compositionStart(textarea);
    await user.keyboard('{Control>}{Enter}{/Control}');

    expect(onChangePipe).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.compositionEnd(textarea);
    await user.keyboard('{Control>}{Enter}{/Control}');

    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(pipe.value).toBe('abc');
  });
});
