import { useState, type ReactNode } from 'react';

import { CalendarDate, CalendarDateTime, Time } from '@internationalized/date';
import { InternationalizedDateAdapter } from '@koobiq/internationalized-date-adapter';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DatePicker } from '../../DatePicker';
import { Provider } from '../../Provider';
import { SelectNext } from '../../SelectNext';
import { TimePicker } from '../../TimePicker';
import { InlineEdit } from '../index';

const renderWithProvider = (ui: ReactNode, locale = 'en-US') =>
  render(<Provider locale={locale}>{ui}</Provider>);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('InlineEdit presets', () => {
  describe('Text', () => {
    it('shows the locale empty label and formatted view', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('Spain');

        return (
          <InlineEdit label="Name" data-testid="root">
            <InlineEdit.Text
              aria-label="Name"
              value={value}
              onChange={setValue}
            />
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText('Spain')).toBeInTheDocument();

      renderWithProvider(
        <InlineEdit label="Empty">
          <InlineEdit.Text
            aria-label="Empty"
            value=""
            onChange={() => undefined}
          />
        </InlineEdit>,
        'en-US'
      );

      expect(screen.getByText('Not filled')).toBeInTheDocument();

      renderWithProvider(
        <InlineEdit label="Empty ru">
          <InlineEdit.Text
            aria-label="Empty ru"
            value=""
            onChange={() => undefined}
          />
        </InlineEdit>,
        'ru-RU'
      );

      expect(screen.getByText('Не заполнено')).toBeInTheDocument();
    });

    it('keeps the view on the opened value until save', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('Spain');

        return (
          <InlineEdit label="Name" data-testid="root">
            <InlineEdit.Text
              aria-label="Name"
              value={value}
              onChange={setValue}
            />
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const input = await screen.findByRole('textbox', { name: 'Name' });

      fireEvent.change(input, { target: { value: 'Portugal' } });

      expect(screen.getByText('Spain')).toBeInTheDocument();
      expect(screen.queryByText('Portugal')).not.toBeInTheDocument();

      await userEvent.type(input, '{Enter}');

      await waitFor(() => {
        expect(screen.getByText('Portugal')).toBeInTheDocument();
      });
    });

    it('uses renderView from InlineEdit instead of the preset view', () => {
      renderWithProvider(
        <InlineEdit
          label="Custom"
          renderView={(value) => <span>Custom {String(value)}</span>}
        >
          <InlineEdit.Text
            aria-label="Name"
            value="Hidden"
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      expect(screen.getByText('Custom Hidden')).toBeInTheDocument();
      expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
    });

    it('saves uncontrolled text edits', async () => {
      const onSaved = vi.fn();

      renderWithProvider(
        <InlineEdit label="Name" data-testid="root" onSaved={onSaved}>
          <InlineEdit.Text aria-label="Name" defaultValue="Spain" />
        </InlineEdit>
      );

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const input = await screen.findByRole('textbox', { name: 'Name' });

      fireEvent.change(input, { target: { value: 'Portugal' } });
      await userEvent.type(input, '{Enter}');

      await waitFor(() => {
        expect(screen.getByText('Portugal')).toBeInTheDocument();
      });

      expect(onSaved).toHaveBeenCalledWith('Portugal');
    });

    it('keeps the opened view on cancel when the controlled prop stays on the draft', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('A');

        return (
          <InlineEdit label="Name" data-testid="root">
            <InlineEdit.Text
              aria-label="Name"
              value={value}
              onChange={(next) => {
                if (next !== 'A') setValue(next);
              }}
            />
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const input = await screen.findByRole('textbox', { name: 'Name' });

      fireEvent.change(input, { target: { value: 'B' } });
      await userEvent.keyboard('{Escape}');

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'view');
      expect(screen.getByText('A')).toBeInTheDocument();
      expect(screen.queryByText('B')).not.toBeInTheDocument();
    });

    it('releases the error hold when cancelling a reopened failed save', async () => {
      const onSave = vi.fn(() => Promise.reject(new Error('Rejected')));

      const Controlled = () => {
        const [value, setValue] = useState('Draft');

        return (
          <>
            <button type="button" onClick={() => setValue('External')}>
              Set external
            </button>
            <InlineEdit label="Name" data-testid="root" onSave={onSave}>
              <InlineEdit.Text
                aria-label="Name"
                value={value}
                onChange={setValue}
              />
            </InlineEdit>
          </>
        );
      };

      renderWithProvider(<Controlled />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const input = await screen.findByRole('textbox', { name: 'Name' });

      fireEvent.change(input, { target: { value: 'Next' } });
      await userEvent.type(input, '{Enter}');

      await waitFor(() => {
        expect(screen.getByTestId('root')).toHaveAttribute(
          'data-save-status',
          'error'
        );
      });

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await userEvent.keyboard('{Escape}');

      expect(screen.getByTestId('root')).toHaveAttribute(
        'data-save-status',
        'error'
      );

      await userEvent.click(
        screen.getByRole('button', { name: 'Set external' })
      );

      await waitFor(() => {
        expect(
          within(screen.getByTestId('root')).getByText('External')
        ).toBeInTheDocument();
      });
    });

    it('uses a renderEdit override without select keyboard behavior', async () => {
      const onSave = vi.fn();

      renderWithProvider(
        <InlineEdit
          label="Role"
          data-testid="root"
          onSave={onSave}
          renderEdit={({ value, onChange }) => (
            <input
              aria-label="Custom"
              value={String(value)}
              onChange={(event) => onChange(event.target.value)}
            />
          )}
        >
          <InlineEdit.Select
            aria-label="Role"
            value="alpha"
            onChange={() => undefined}
          >
            <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
          </InlineEdit.Select>
        </InlineEdit>
      );

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const input = await screen.findByRole('textbox', { name: 'Custom' });

      expect(input).toHaveFocus();

      await userEvent.keyboard('{Escape}');

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'view');

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const reopened = await screen.findByRole('textbox', { name: 'Custom' });

      fireEvent.change(reopened, { target: { value: 'beta' } });
      await userEvent.tab();

      expect(onSave).not.toHaveBeenCalled();
    });

    it('seeds the draft when mounted in edit mode', async () => {
      renderWithProvider(
        <InlineEdit label="Name" data-testid="root" defaultMode="edit">
          <InlineEdit.Text
            aria-label="Name"
            value="Spain"
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      const input = await screen.findByRole('textbox', { name: 'Name' });

      expect(input).toHaveValue('Spain');

      await userEvent.keyboard('{Escape}');

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'view');
      expect(screen.getByText('Spain')).toBeInTheDocument();
    });
  });

  describe('Textarea', () => {
    it('defaults showActions and keeps line breaks in View Mode', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('Line one\nLine two');

        return (
          <InlineEdit label="Notes" data-testid="root">
            <InlineEdit.Textarea
              aria-label="Notes"
              value={value}
              onChange={setValue}
            />
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText(/Line one/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();

      const textarea = screen.getByRole('textbox', { name: 'Notes' });

      await userEvent.type(textarea, '{Enter}Extra');

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'edit');
    });

    it('saves uncontrolled textarea edits with the Save button', async () => {
      const onSaved = vi.fn();

      renderWithProvider(
        <InlineEdit label="Notes" data-testid="root" onSaved={onSaved}>
          <InlineEdit.Textarea aria-label="Notes" defaultValue="First" />
        </InlineEdit>
      );

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const textarea = await screen.findByRole('textbox', { name: 'Notes' });

      fireEvent.change(textarea, { target: { value: 'Second' } });
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => {
        expect(screen.getByText('Second')).toBeInTheDocument();
      });

      expect(onSaved).toHaveBeenCalledWith('Second');
    });
  });

  describe('Select', () => {
    it('shows the option label and commits on single selection', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('alpha');

        return (
          <InlineEdit label="Role" data-testid="root">
            <InlineEdit.Select
              aria-label="Role"
              value={value}
              onChange={(next) => setValue(next as string)}
            >
              <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
              <SelectNext.Item id="beta">Beta</SelectNext.Item>
            </InlineEdit.Select>
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText('Alpha')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      const option = await screen.findByRole('option', { name: 'Beta' });

      await userEvent.click(option);

      await waitFor(() => {
        expect(screen.getByText('Beta')).toBeInTheDocument();
      });

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'view');
    });

    it('shows badges for multiple selection without closing', async () => {
      const Controlled = () => {
        const [value, setValue] = useState(['alpha']);

        return (
          <InlineEdit label="Roles" data-testid="root">
            <InlineEdit.Select
              aria-label="Roles"
              selectionMode="multiple"
              value={value}
              onChange={(next) => setValue(next as string[])}
            >
              <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
              <SelectNext.Item id="beta">Beta</SelectNext.Item>
            </InlineEdit.Select>
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText('Alpha')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      const beta = await screen.findByRole('option', { name: 'Beta' });

      await userEvent.click(beta);

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'edit');
      expect(screen.getAllByText('Alpha').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Beta').length).toBeGreaterThan(0);
    });

    it('saves uncontrolled multiple selection on outside click', async () => {
      const onSaved = vi.fn();

      renderWithProvider(
        <>
          <button type="button">Outside</button>
          <InlineEdit label="Roles" data-testid="root" onSaved={onSaved}>
            <InlineEdit.Select
              aria-label="Roles"
              selectionMode="multiple"
              defaultValue={['alpha']}
            >
              <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
              <SelectNext.Item id="beta">Beta</SelectNext.Item>
            </InlineEdit.Select>
          </InlineEdit>
        </>
      );

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      await userEvent.click(
        await screen.findByRole('option', { name: 'Beta' })
      );

      await userEvent.click(screen.getByText('Outside'));

      await waitFor(() => {
        expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'view');
      });

      expect(onSaved).toHaveBeenCalledWith(['alpha', 'beta']);
    });

    it('matches numeric option ids and keeps an explicit null empty', () => {
      renderWithProvider(
        <InlineEdit label="Number">
          <InlineEdit.Select
            aria-label="Number"
            value={1}
            onChange={() => undefined}
          >
            <SelectNext.Item id={1}>One</SelectNext.Item>
          </InlineEdit.Select>
        </InlineEdit>
      );

      expect(screen.getByText('One')).toBeInTheDocument();

      renderWithProvider(
        <InlineEdit label="Cleared">
          <InlineEdit.Select
            aria-label="Cleared"
            value={null}
            defaultValue="alpha"
            onChange={() => undefined}
          >
            <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
          </InlineEdit.Select>
        </InlineEdit>
      );

      expect(screen.getByText('Not filled')).toBeInTheDocument();
      expect(screen.queryByText('Alpha')).not.toBeInTheDocument();
    });

    it('collects labels from fragments', () => {
      renderWithProvider(
        <InlineEdit label="Role">
          <InlineEdit.Select
            aria-label="Role"
            value="alpha"
            onChange={() => undefined}
          >
            <>
              <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
              <SelectNext.Item id="beta">Beta</SelectNext.Item>
            </>
          </InlineEdit.Select>
        </InlineEdit>
      );

      expect(screen.getByText('Alpha')).toBeInTheDocument();
    });

    it('does not select an empty-id option without a value', () => {
      renderWithProvider(
        <InlineEdit label="Role">
          <InlineEdit.Select aria-label="Role">
            <SelectNext.Item id="">Not assigned</SelectNext.Item>
            <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
          </InlineEdit.Select>
        </InlineEdit>
      );

      expect(screen.getByText('Not filled')).toBeInTheDocument();
      expect(screen.queryByText('Not assigned')).not.toBeInTheDocument();
    });

    it('uses textValue and keeps unmatched multiple values visible', () => {
      renderWithProvider(
        <InlineEdit label="Role">
          <InlineEdit.Select
            aria-label="Role"
            value="alpha"
            onChange={() => undefined}
          >
            <SelectNext.Item id="alpha" textValue="Alpha text">
              <span>Raw markup</span>
            </SelectNext.Item>
          </InlineEdit.Select>
        </InlineEdit>
      );

      expect(screen.getByText('Alpha text')).toBeInTheDocument();
      expect(screen.queryByText('Raw markup')).not.toBeInTheDocument();

      renderWithProvider(
        <InlineEdit label="Roles">
          <InlineEdit.Select
            aria-label="Roles"
            selectionMode="multiple"
            value={['alpha', 'missing']}
            onChange={() => undefined}
          >
            <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
          </InlineEdit.Select>
        </InlineEdit>
      );

      expect(screen.getByText('Alpha')).toBeInTheDocument();
      expect(screen.getByText('missing')).toBeInTheDocument();
    });
  });

  describe('Date', () => {
    it('formats with absoluteLongDate', () => {
      const value = new CalendarDate(2015, 3, 7);

      renderWithProvider(
        <InlineEdit label="Day">
          <InlineEdit.Date
            aria-label="Day"
            label="Day"
            value={value}
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      expect(screen.getByText(/March\s+7,\s+2015/)).toBeInTheDocument();
    });

    it('omits the year for the current year', () => {
      const value = new CalendarDate(2026, 6, 15);

      vi.spyOn(InternationalizedDateAdapter.prototype, 'today').mockReturnValue(
        new CalendarDateTime(2026, 6, 15, 0, 0)
      );

      renderWithProvider(
        <InlineEdit label="Day">
          <InlineEdit.Date
            aria-label="Day"
            label="Day"
            value={value}
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      expect(screen.getByText(/June\s+15/)).toBeInTheDocument();
      expect(screen.queryByText(/2026/)).not.toBeInTheDocument();
    });

    it('formats CalendarDateTime values', () => {
      const value = new CalendarDateTime(2015, 3, 7, 9, 5);

      renderWithProvider(
        <InlineEdit label="Day">
          <InlineEdit.Date
            aria-label="Day"
            value={value}
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      expect(screen.getByText(/March\s+7,\s+2015/)).toBeInTheDocument();
    });

    it('renders an uncontrolled defaultValue', () => {
      renderWithProvider(
        <InlineEdit label="Day">
          <InlineEdit.Date
            aria-label="Day"
            defaultValue={new CalendarDate(2015, 3, 7)}
          />
        </InlineEdit>
      );

      expect(screen.getByText(/March\s+7,\s+2015/)).toBeInTheDocument();
    });
  });

  describe('Date-time', () => {
    it('formats combined date-time and keeps Displayed Value while a part is empty', async () => {
      const when = new CalendarDateTime(2015, 3, 7, 9, 5, 3);

      const Filled = () => {
        const [day, setDay] = useState<CalendarDate | null>(
          new CalendarDate(when.year, when.month, when.day)
        );

        const [time, setTime] = useState<Time | null>(
          new Time(when.hour, when.minute, when.second, when.millisecond)
        );

        return (
          <InlineEdit label="When" data-testid="root-filled">
            <InlineEdit.DateTime>
              <DatePicker
                aria-label="Date"
                label="Date"
                value={day}
                onChange={setDay}
              />
              <TimePicker
                aria-label="Time"
                label="Time"
                value={time}
                onChange={setTime}
              />
            </InlineEdit.DateTime>
          </InlineEdit>
        );
      };

      renderWithProvider(<Filled />);

      expect(
        screen.getByText(/March\s+7,\s+2015,\s+09:05/)
      ).toBeInTheDocument();

      const MissingTime = () => {
        const [day, setDay] = useState<CalendarDate | null>(
          new CalendarDate(when.year, when.month, when.day)
        );

        const [time, setTime] = useState<Time | null>(null);

        return (
          <InlineEdit label="When" data-testid="root-missing">
            <InlineEdit.DateTime>
              <DatePicker
                aria-label="Date"
                label="Date"
                value={day}
                onChange={setDay}
              />
              <TimePicker
                aria-label="Time"
                label="Time"
                value={time}
                onChange={setTime}
              />
            </InlineEdit.DateTime>
          </InlineEdit>
        );
      };

      const view = renderWithProvider(<MissingTime />);

      expect(screen.getByText('Not filled')).toBeInTheDocument();

      await userEvent.click(
        within(view.getByTestId('root-missing')).getByRole('button', {
          name: 'Edit',
        })
      );

      await act(async () => {
        fireEvent.pointerDown(document.body, { button: 0 });
        fireEvent.click(document.body);
      });

      expect(view.getByTestId('root-missing')).toHaveAttribute(
        'data-mode',
        'edit'
      );
    });

    it('runs validateDraft when validate returns false', async () => {
      const onSave = vi.fn().mockResolvedValue(undefined);

      renderWithProvider(
        <InlineEdit
          label="When"
          data-testid="root"
          validate={() => false}
          onSave={onSave}
        >
          <InlineEdit.DateTime>
            <DatePicker
              aria-label="Date"
              value={new CalendarDate(2026, 3, 7)}
              onChange={() => undefined}
            />
            <TimePicker
              aria-label="Time"
              value={null}
              onChange={() => undefined}
            />
          </InlineEdit.DateTime>
        </InlineEdit>
      );

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await screen.findByLabelText('Date');

      await userEvent.keyboard('{Enter}');

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'edit');
      expect(onSave).not.toHaveBeenCalled();
    });

    it('skips onSave for an unchanged DateTime', async () => {
      const onSave = vi.fn().mockResolvedValue(undefined);

      renderWithProvider(
        <InlineEdit label="When" data-testid="root" onSave={onSave}>
          <InlineEdit.DateTime>
            <DatePicker
              aria-label="Date"
              value={new CalendarDate(2026, 3, 7)}
              onChange={() => undefined}
            />
            <TimePicker
              aria-label="Time"
              value={new Time(9, 30)}
              onChange={() => undefined}
            />
          </InlineEdit.DateTime>
        </InlineEdit>
      );

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await screen.findByLabelText('Date');

      await userEvent.keyboard('{Enter}');

      await waitFor(() => {
        expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'view');
      });

      expect(onSave).not.toHaveBeenCalled();
    });

    it('keeps the filled part after cancelling a partial DateTime', async () => {
      renderWithProvider(
        <InlineEdit label="When" data-testid="root">
          <InlineEdit.DateTime>
            <DatePicker
              aria-label="Date"
              value={new CalendarDate(2026, 3, 7)}
              onChange={() => undefined}
            />
            <TimePicker
              aria-label="Time"
              value={null}
              onChange={() => undefined}
            />
          </InlineEdit.DateTime>
        </InlineEdit>
      );

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      await screen.findByLabelText('Date');
      await userEvent.keyboard('{Escape}');

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      const month = await screen.findByRole('spinbutton', {
        name: /month, Date/,
      });

      expect(month).not.toHaveAttribute('data-placeholder', 'true');
    });
  });
});
