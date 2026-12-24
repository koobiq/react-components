import type { ReactElement } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes } from './pipeRegistry';
import type {
  FilterBarBuiltInPipe,
  FilterBarBuiltInPipeTemplate,
  FilterBarDateLimits,
  FilterBarDatePreset,
  FilterBarFilter,
} from './types';

type DatePipeType = 'date' | 'datetime';
type DatePipe = FilterBarBuiltInPipe<DatePipeType>;
type DateTemplate = FilterBarBuiltInPipeTemplate<DatePipeType>;

const PRESETS: FilterBarDatePreset[] = [
  { name: 'Last 7 days', start: { days: -7 } },
  {
    name: 'Q1',
    start: '2026-01-01',
    end: '2026-03-31',
  },
];

const createPipe = (overrides: Partial<DatePipe> = {}): DatePipe =>
  ({
    id: 'date',
    type: 'date',
    name: 'Date',
    value: null,
    cleanable: false,
    removable: false,
    disabled: false,
    ...overrides,
  }) as DatePipe;

const createTemplate = (overrides: Partial<DateTemplate> = {}): DateTemplate =>
  ({
    id: 'date',
    type: 'date',
    name: 'Date',
    cleanable: false,
    removable: false,
    disabled: false,
    values: PRESETS,
    ...overrides,
  }) as DateTemplate;

const createFilter = (
  pipes: DatePipe[],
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

const renderBar = (
  ui: ReactElement,
  locale = 'en-US'
): ReturnType<typeof render> =>
  render(<Provider locale={locale}>{ui}</Provider>);

const getPopover = (): HTMLElement =>
  screen.getByRole('dialog', { name: 'Date' });

const getCustomPeriodOption = (): HTMLElement =>
  within(screen.getByRole('listbox', { name: 'Date' })).getByRole('option', {
    name: /Custom period/,
  });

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

const originalJest = (globalThis as GlobalWithJest).jest;

describe('DatePipe and DateTimePipe', () => {
  const originalTimeZone = process.env.TZ;

  beforeAll(() => {
    process.env.TZ = 'UTC';
  });

  afterAll(() => {
    process.env.TZ = originalTimeZone;
  });

  beforeEach(() => {
    window.localStorage.clear();

    (globalThis as GlobalWithJest).jest = {
      ...originalJest,
      advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
    };

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-08T12:00:00.000Z'));
  });

  afterEach(() => {
    (globalThis as GlobalWithJest).jest = originalJest;
    vi.useRealTimers();
  });

  it('registers the built-in date and datetime renderers', () => {
    expect(defaultFilterBarPipes.get('date')).toBeDefined();
    expect(defaultFilterBarPipes.get('datetime')).toBeDefined();
  });

  it('marks the date trigger as a dialog popup', () => {
    renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[createTemplate()]}
      />
    );

    expect(screen.getByRole('button', { name: 'Date' })).toHaveAttribute(
      'aria-haspopup',
      'dialog'
    );
  });

  it('opens the preset list first and seeds custom dates with Back focused', async () => {
    const user = setupFakeTimerUser();
    const pipe = createPipe();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate()]}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Date' }));

    const listbox = screen.getByRole('listbox', { name: 'Date' });

    expect(listbox).toContainElement(document.activeElement as HTMLElement);
    expect(getCustomPeriodOption()).toBeInTheDocument();

    expect(
      within(listbox).getByRole('option', { name: 'Last 7 days' })
    ).toBeInTheDocument();

    await user.click(getCustomPeriodOption());

    const backButton = screen.getByRole('button', { name: 'Back' });

    expect(backButton).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    const fromField = screen.getByTestId('date-from');
    const toField = screen.getByTestId('date-to');

    expect(fromField).toHaveTextContent('2026-03-08');
    expect(toField).toHaveTextContent('2026-03-09');

    // Back returns to the preset list and moves focus back into it.
    await user.click(backButton);

    expect(screen.getByRole('listbox', { name: 'Date' })).toContainElement(
      document.activeElement as HTMLElement
    );

    // Reopening after closing on the editor also resets to the preset list.
    await user.click(getCustomPeriodOption());
    await user.keyboard('{Escape}');
    advance(150);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Date' })
      ).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Date' }));
    expect(screen.getByRole('listbox', { name: 'Date' })).toBeInTheDocument();
    expect(pipe.value).toBeNull();
  });

  it('selecting a preset stores the preset object and closes the popover', async () => {
    const user = setupFakeTimerUser();
    const pipe = createPipe();
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate()]}
        onChangePipe={onChangePipe}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Date' });

    await user.click(trigger);
    await user.click(screen.getByRole('option', { name: 'Last 7 days' }));

    expect(pipe.value).toBe(PRESETS[0]);
    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveTextContent('Last 7 days');

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Date' })
      ).not.toBeInTheDocument();

      expect(trigger).toHaveFocus();
    });
  });

  it('preset with ISO bounds shows formatted range', () => {
    const pipe = createPipe({ value: PRESETS[1] });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate()]}
      />
    );

    const trigger = screen.getByRole('button', { name: /Date/ });

    expect(trigger).not.toHaveTextContent('Q1');
    expect(trigger).toHaveTextContent(/Jan 1.*Mar 31/);
    expect(trigger).not.toHaveClass(/empty/);
  });

  it('formats a ru-RU date range like Angular rangeShortDate', async () => {
    const pipe = createPipe({
      value: {
        start: '2025-12-12T10:10:00',
        end: '2025-12-09T10:10:00',
      },
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate()]}
      />,
      'ru-RU'
    );

    const trigger = screen.getByRole('button', { name: /Date/ });

    await waitFor(() =>
      expect(
        trigger.querySelectorAll('span')[
          trigger.querySelectorAll('span').length - 1
        ]?.textContent
      ).toBe('12\u20139\u00A0\u0434\u0435\u043A 2025')
    );
  });

  it('formats ru-RU March range with abbreviated genitive month like Angular', async () => {
    const pipe = createPipe({
      value: {
        start: '2025-03-10T00:00:00',
        end: '2025-03-14T00:00:00',
      },
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate()]}
      />,
      'ru-RU'
    );

    const trigger = screen.getByRole('button', { name: /Date/ });

    await waitFor(() =>
      expect(
        trigger.querySelectorAll('span')[
          trigger.querySelectorAll('span').length - 1
        ]?.textContent
      ).toBe('10\u201314\u00A0\u043C\u0430\u0440 2025')
    );
  });

  it('exposes hover state on date preset options', async () => {
    const user = setupFakeTimerUser();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[createTemplate()]}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Date' }));

    const presetOption = screen.getByRole('option', { name: 'Last 7 days' });

    await user.hover(presetOption);
    expect(presetOption).toHaveAttribute('data-hovered', 'true');
  });

  it('formats a ru-RU datetime range like Angular rangeShortDateTime', async () => {
    const pipe = createPipe({
      type: 'datetime',
      value: {
        start: '2025-12-12T10:10:00',
        end: '2025-12-09T10:10:00',
      },
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ type: 'datetime' })]}
      />,
      'ru-RU'
    );

    const trigger = screen.getByRole('button', { name: /Date/ });

    await waitFor(() =>
      expect(
        trigger.querySelectorAll('span')[
          trigger.querySelectorAll('span').length - 1
        ]?.textContent
      ).toBe(
        '12\u00A0\u0434\u0435\u043A 2025, 10:10\u202F\u2014\u20099\u00A0\u0434\u0435\u043A 2025, 10:10'
      )
    );
  });

  it('no presets opens the editor with from focused except after touch', async () => {
    const user = setupFakeTimerUser();

    const { unmount } = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[createTemplate({ values: undefined })]}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Date' });

    await user.click(trigger);

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Back' })
    ).not.toBeInTheDocument();

    const fromField = screen.getByRole('group', { name: 'from' });

    expect(fromField).toContainElement(document.activeElement as HTMLElement);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    unmount();

    const touchPipe = createPipe({ id: 'touch-date' });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([touchPipe])}
        pipeTemplates={[createTemplate({ id: 'touch-date', values: [] })]}
      />
    );

    const touchTrigger = screen.getByRole('button', { name: 'Date' });

    act(() => {
      fireEvent.touchStart(touchTrigger);
      touchTrigger.click();
    });

    expect(screen.getByRole('group', { name: 'from' })).not.toContainElement(
      document.activeElement as HTMLElement
    );
  });

  it('invalid period shows inversion hint not a generic bounds hint', async () => {
    const user = setupFakeTimerUser();

    const limits: FilterBarDateLimits = {
      maxDateTime: '2026-03-10T10:00:00',
    };

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ value: { start: '2026-03-08', end: '2026-03-12' } }),
        ])}
        pipeTemplates={[createTemplate({ values: undefined, ...limits })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Date/ }));

    const applyButton = screen.getByRole('button', { name: /Apply/ });

    // The stored end (March 12) is past maxDateTime: Apply is disabled without
    // the inversion hint.
    expect(applyButton).toBeDisabled();

    expect(
      screen.queryByText('The period cannot start later than it ends')
    ).not.toBeInTheDocument();

    // Move "from" to March 10 (within bounds), then move "to" back to March 9:
    // both dates are in bounds, but the period now runs backwards.
    await user.click(screen.getByRole('group', { name: 'from' }));

    await user.click(
      within(screen.getByRole('grid')).getByRole('button', { name: /March 10/ })
    );

    expect(
      screen.queryByText('The period cannot start later than it ends')
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('group', { name: 'to' }));

    await user.click(
      within(screen.getByRole('grid')).getByRole('button', { name: /March 9/ })
    );

    expect(
      screen.getByText('The period cannot start later than it ends')
    ).toBeInTheDocument();

    expect(applyButton).toBeDisabled();
  });

  it('shows locale-formatted interval limit hints and disables Apply', async () => {
    const user = setupFakeTimerUser();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ value: { start: '2026-03-08', end: '2026-03-09' } }),
        ])}
        pipeTemplates={[
          createTemplate({
            values: undefined,
            minInterval: { days: 3 },
          }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Date/ }));

    expect(
      screen.getByText('The period cannot be shorter than 3 days')
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Apply/ })).toBeDisabled();
  });

  it('Ctrl/Cmd+Enter applies once, Enter alone does not', async () => {
    const user = setupFakeTimerUser();
    const pipe = createPipe();
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate()]}
        onChangePipe={onChangePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Date' }));
    await user.click(getCustomPeriodOption());

    // Enter while editing a date segment does not submit the period.
    await user.click(screen.getByRole('group', { name: 'from' }));
    await user.keyboard('{Enter}');
    expect(onChangePipe).not.toHaveBeenCalled();

    const applyButton = screen.getByRole('button', { name: /Apply/ });
    await user.click(applyButton);
    advance(150);
    expect(onChangePipe).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Date' })
      ).not.toBeInTheDocument();
    });

    // Reopen on the editor, change the end date to March 10 and apply via Ctrl+Enter.
    await user.click(screen.getByRole('button', { name: /Date/ }));
    await user.click(getCustomPeriodOption());
    await user.click(screen.getByRole('group', { name: 'to' }));

    await user.click(
      within(screen.getByRole('grid')).getByRole('button', { name: /March 10/ })
    );

    await user.keyboard('{Enter}');
    expect(onChangePipe).toHaveBeenCalledTimes(1);

    // Return focus to the "to" field segment and apply with Ctrl+Enter.
    await user.click(screen.getByRole('group', { name: 'to' }));
    await user.keyboard('{Control>}{Enter}{/Control}');

    expect(onChangePipe).toHaveBeenCalledTimes(2);

    expect(pipe.value).toEqual({
      start: '2026-03-08T00:00:00+00:00',
      end: '2026-03-10T00:00:00+00:00',
    });

    advance(150);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Date' })
      ).not.toBeInTheDocument();
    });
  });

  it('datetime editor edits time and serializes exact instants', async () => {
    const user = setupFakeTimerUser();
    const pipe = createPipe({ type: 'datetime', name: 'Window' });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({
            type: 'datetime',
            name: 'Window',
            values: undefined,
          }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Window' }));

    expect(screen.getByTestId('date-from')).toHaveTextContent('2026-03-08');
    expect(screen.getByTestId('date-from')).not.toHaveTextContent('12:00');
    expect(screen.getByTestId('time-from')).toHaveTextContent(/12:00/);
    expect(screen.getByTestId('date-to')).toHaveTextContent('2026-03-08');
    expect(screen.getByTestId('date-to')).not.toHaveTextContent('11:59');
    expect(screen.getByTestId('time-to')).toHaveTextContent(/11:59/);

    const timeFrom = screen.getByTestId('time-from');

    await user.click(within(timeFrom).getAllByRole('spinbutton')[0]!);

    await waitFor(() => {
      expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Apply/ }));

    expect(pipe.value).toEqual({
      start: '2026-03-08T00:00:00+00:00',
      end: '2026-03-08T23:59:59.999+00:00',
    });
  });

  it('outlines incomplete unnamed values and fills named presets', () => {
    const incomplete = createPipe({
      id: 'incomplete',
      name: 'Incomplete',
      value: { start: '2026-03-01' },
    });

    const named = createPipe({
      id: 'named',
      name: 'Named',
      value: { name: 'Last 7 days', start: { days: -7 } },
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([incomplete, named])}
        pipeTemplates={[
          createTemplate({ id: 'incomplete', name: 'Incomplete' }),
          createTemplate({ id: 'named', name: 'Named' }),
        ]}
      />
    );

    const incompletePipe = screen
      .getByRole('button', { name: 'Incomplete' })
      .closest('[data-slot="filter-bar-pipe"]');

    expect(incompletePipe).toHaveAttribute('data-empty', 'true');

    expect(screen.getByRole('button', { name: 'Incomplete' })).toHaveClass(
      /fade-contrast-outline/
    );

    const namedTrigger = screen.getByRole('button', { name: /^Named/ });

    expect(namedTrigger).toHaveTextContent('Last 7 days');

    expect(
      namedTrigger.closest('[data-slot="filter-bar-pipe"]')
    ).not.toHaveAttribute('data-empty', 'true');

    expect(namedTrigger).not.toHaveClass(/fade-contrast-outline/);
  });

  it('hides the calendar on Shift+Tab before focus leaves the date field', async () => {
    const user = setupFakeTimerUser();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[createTemplate()]}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Date' }));
    await user.click(getCustomPeriodOption());

    const fromField = screen.getByRole('group', { name: 'from' });

    // Back has focus after opening the editor; Tab moves into the "from" field.
    await user.tab();
    expect(fromField).toContainElement(document.activeElement as HTMLElement);
    expect(screen.getByRole('grid')).toBeInTheDocument();

    // Shift+Tab leaves the first segment immediately for the Back button,
    // hiding the calendar while keeping the popover open.
    await user.keyboard('{Shift>}{Tab}{/Shift}');

    await waitFor(() => {
      expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus();
    expect(getPopover()).toBeInTheDocument();
  });

  it('renders localized labels in ru-RU', async () => {
    const user = setupFakeTimerUser();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe({ name: 'Дата' })])}
        pipeTemplates={[createTemplate({ name: 'Дата' })]}
      />,
      'ru-RU'
    );

    await user.click(screen.getByRole('button', { name: 'Дата' }));

    await user.click(
      within(screen.getByRole('listbox', { name: 'Дата' })).getByRole(
        'option',
        { name: 'Произвольный период' }
      )
    );

    expect(screen.getByRole('button', { name: 'Назад' })).toHaveFocus();
    expect(screen.getByRole('group', { name: 'с' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'по' })).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: /Применить/ })
    ).toBeInTheDocument();
  });

  it('closes the preset popover when clicking the already-selected preset', async () => {
    const user = setupFakeTimerUser();
    const pipe = createPipe({ value: PRESETS[0] });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate()]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Date/ }));
    await user.click(screen.getByRole('option', { name: 'Last 7 days' }));
    advance(150);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Date' })
      ).not.toBeInTheDocument();
    });
  });

  it('does not invalidate from-time on an earlier day when end-time is earlier', async () => {
    const user = setupFakeTimerUser();

    const pipe = createPipe({
      type: 'datetime',
      name: 'Window',
      value: {
        start: '2026-03-01T14:00:00+00:00',
        end: '2026-03-05T08:00:00+00:00',
      },
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({
            type: 'datetime',
            name: 'Window',
            values: undefined,
          }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Window/ }));

    expect(screen.getByTestId('time-from')).not.toHaveAttribute(
      'data-invalid',
      'true'
    );

    expect(screen.getByRole('button', { name: /Apply/ })).toBeEnabled();
  });
});
